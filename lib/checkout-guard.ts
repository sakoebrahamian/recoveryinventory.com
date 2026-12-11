import { env } from "cloudflare:workers";
import type { Account } from "./auth";
import { checkoutNotices } from "./checkout-notices";
import type { Language } from "./languages";
import { sha256 } from "./server-crypto";
import { stripeRequest } from "./stripe";

export const checkoutLifetime = 32 * 60;
const leaseSeconds = 45;

type Attempt = { id: string; startedAt: number; lockedUntil: number; consentLanguage?: Language };
type Current = {
  attempt_id: string;
  choice_hash: string;
  started_at: number;
  locked_until: number;
  checkout_session_id: string | null;
  language: Language | null;
};
type ExistingSession = {
  id: string;
  status: string;
  payment_status: string;
  client_reference_id: string;
  subscription?: string | { id: string } | null;
  url?: string | null;
};

export function checkoutRedirect(url: string) {
  return Response.json({ url }, { headers: { "cache-control": "no-store" } });
}

// Keep the first attempt ID after an ambiguous failure. A manual retry uses
// the same consent, expiry, and idempotency key, even in another Worker.
export async function releaseCheckoutLease(userId: string, attempt: Attempt) {
  await env.DB.prepare(
    "UPDATE subscription_checkout_attempts SET locked_until = 0 WHERE user_id = ? AND attempt_id = ? AND locked_until = ?",
  ).bind(userId, attempt.id, attempt.lockedUntil).run();
}

export async function forgetCheckout(userId: string, id: string) {
  await env.DB.prepare("DELETE FROM subscription_checkout_attempts WHERE user_id = ? AND attempt_id = ?")
    .bind(userId, id).run();
}

export async function reserveCheckout(
  account: Account, language: Language, choice: readonly (string | null)[],
): Promise<Attempt | Response> {
  const copy = checkoutNotices[language];
  const blocked = (error: string) => Response.json({ error }, { status: 409, headers: { "cache-control": "no-store" } });
  const choiceHash = await sha256(JSON.stringify([account.id, ...choice]));
  const now = Math.floor(Date.now() / 1000);
  const lockedUntil = now + leaseSeconds;
  const id = crypto.randomUUID();

  // The unique account key, not a read followed by an unconditional write,
  // decides which request can create the checkout. Recheck account eligibility
  // in this same statement in case a webhook arrived during price validation.
  const insert = async () => {
    const result = await env.DB.prepare(
      `INSERT INTO subscription_checkout_attempts (user_id, attempt_id, choice_hash, started_at, locked_until)
       SELECT id, ?, ?, ?, ? FROM users
       WHERE id = ? AND subscription_status NOT IN ('active', 'trialing')
         AND NOT EXISTS (SELECT 1 FROM account_deletion_requests WHERE user_id = users.id)
       ON CONFLICT(user_id) DO NOTHING`,
    ).bind(id, choiceHash, now, lockedUntil, account.id).run();
    return result.meta.changes === 1;
  };
  if (await insert()) return { id, startedAt: now, lockedUntil };

  const previous = await env.DB.prepare(
    `SELECT a.*, c.checkout_session_id, c.language FROM subscription_checkout_attempts a
     LEFT JOIN subscription_renewal_consents c ON c.id = a.attempt_id AND c.user_id = a.user_id
     WHERE a.user_id = ?`,
  ).bind(account.id).first<Current>();
  if (!previous) return blocked(copy.busy);

  if (previous.checkout_session_id) {
    // A cancel link, timeout, or browser close does not prove a session expired.
    // Verify its ownership and state before returning any hosted checkout URL.
    const session = await stripeRequest<ExistingSession>("/checkout/sessions/" + encodeURIComponent(previous.checkout_session_id));
    if (session.id !== previous.checkout_session_id || session.client_reference_id !== account.id) return blocked(copy.busy);
    const subscription = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
    const ended = subscription && subscription === account.stripeSubscriptionId
      && ["canceled", "incomplete_expired"].includes(account.subscriptionStatus);
    if (session.status === "open" && session.payment_status === "unpaid" && session.url) {
      if (previous.choice_hash !== choiceHash) return blocked(copy.different);
      return checkoutRedirect(session.url);
    }
    if (session.status !== "expired" && !(session.status === "complete" && ended)) return blocked(copy.submitted);
  } else {
    if (previous.locked_until > now) return blocked(copy.busy);
    if (previous.started_at + checkoutLifetime > now) {
      if (previous.choice_hash !== choiceHash) return blocked(copy.different);
      const retry = await env.DB.prepare(
        `UPDATE subscription_checkout_attempts SET locked_until = ?
         WHERE user_id = ? AND attempt_id = ? AND locked_until <= ?
           AND NOT EXISTS (SELECT 1 FROM subscription_renewal_consents WHERE id = ? AND checkout_session_id IS NOT NULL)
           AND NOT EXISTS (SELECT 1 FROM account_deletion_requests WHERE user_id = ?)
           AND EXISTS (SELECT 1 FROM users WHERE id = ? AND subscription_status NOT IN ('active', 'trialing'))`,
      ).bind(lockedUntil, account.id, previous.attempt_id, now, previous.attempt_id, account.id, account.id).run();
      if (retry.meta.changes !== 1) return blocked(copy.busy);
      return { id: previous.attempt_id, startedAt: previous.started_at, lockedUntil, consentLanguage: previous.language ?? undefined };
    }
  }

  // Compare the old attempt ID so competing replacements cannot erase a winner.
  await forgetCheckout(account.id, previous.attempt_id);
  return await insert() ? { id, startedAt: now, lockedUntil } : blocked(copy.busy);
}
