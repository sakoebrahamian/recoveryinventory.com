import { isValidEmail } from "./email-auth";
import { supportedLanguage } from "./languages";
import { annualRenewalReminderDays, annualRenewalText, subscriptionManagementPath, type AnnualRenewalNotice } from "./renewal-notice-copy";

const day = 86400;
const claimLifetime = 2 * 3600;
const currentSubscription = `
  JOIN users u ON u.id = r.user_id AND u.stripe_subscription_id = r.subscription_id
    AND u.current_period_end = r.renewal_at AND u.subscription_status = 'active'`;

type NoticeRow = {
  renewal_at: number;
  annual_usd_cents: number;
  confirmed: 0 | 1;
};

type EmailCandidate = NoticeRow & { subscription_id: string; email: string; preferred_language: string };

function toNotice(row: NoticeRow): AnnualRenewalNotice {
  return { renewalAt: row.renewal_at, usdCents: row.annual_usd_cents, confirmed: row.confirmed === 1 };
}

export async function getAnnualRenewalNotice(db: D1Database, userId: string): Promise<AnnualRenewalNotice | null> {
  const row = await db.prepare(
    `SELECT r.renewal_at, r.annual_usd_cents, r.confirmed
     FROM subscription_renewal_state r
     JOIN subscription_renewal_notices n USING (subscription_id, renewal_at)
     ${currentSubscription}
     WHERE r.annual_usd_cents IS NOT NULL AND r.user_id = ? AND r.renewal_at > unixepoch()`,
  ).bind(userId).first<NoticeRow>();
  return row ? toNotice(row) : null;
}

export async function sendAnnualRenewalReminders(env: Cloudflare.Env, now = Math.floor(Date.now() / 1000)): Promise<void> {
  const earliest = now + 15 * day;
  const latest = now + annualRenewalReminderDays * day;
  await env.DB.prepare(
    `INSERT OR IGNORE INTO subscription_renewal_notices (subscription_id, renewal_at)
     SELECT r.subscription_id, r.renewal_at FROM subscription_renewal_state r
     ${currentSubscription}
     WHERE r.annual_usd_cents IS NOT NULL AND r.renewal_at BETWEEN ? AND ?`,
  ).bind(earliest, latest).run();

  const origin = env.APP_ORIGIN?.trim();
  if (!origin) throw new Error("APP_ORIGIN is required for renewal reminder links.");
  const manageUrl = new URL(subscriptionManagementPath, origin);
  const { results: candidates } = await env.DB.prepare(
    `SELECT r.subscription_id, r.renewal_at, r.annual_usd_cents, r.confirmed, ea.email, u.preferred_language
     FROM subscription_renewal_state r
     JOIN subscription_renewal_notices n USING (subscription_id, renewal_at)
     ${currentSubscription}
     JOIN email_accounts ea ON ea.user_id = u.id AND ea.verified_at > 0
     WHERE r.annual_usd_cents IS NOT NULL AND r.renewal_at BETWEEN ? AND ? AND n.emailed_at IS NULL
     AND (n.claimed_at IS NULL OR n.claimed_at <= ?)
     ORDER BY n.claimed_at ASC NULLS FIRST, r.renewal_at LIMIT 50`,
  ).bind(earliest, latest, now - claimLifetime).all<EmailCandidate>();

  let failures = 0;
  for (const candidate of candidates) {
    if (!isValidEmail(candidate.email)) continue;
    const { subscription_id: subscriptionId, renewal_at: renewalAt } = candidate;
    // Claim a single delivery and recheck billing status and the current verified address.
    const claim = await env.DB.prepare(
      `UPDATE subscription_renewal_notices SET claimed_at = ?
       WHERE subscription_id = ? AND renewal_at = ? AND emailed_at IS NULL
         AND (claimed_at IS NULL OR claimed_at <= ?)
         AND EXISTS (
           SELECT 1 FROM subscription_renewal_state r
           ${currentSubscription}
           WHERE r.subscription_id = ? AND r.renewal_at = ?
             AND r.annual_usd_cents = ? AND r.confirmed = ?
             AND EXISTS (SELECT 1 FROM email_accounts ea WHERE ea.user_id = u.id AND ea.email = ? AND ea.verified_at > 0)
         )`,
    ).bind(now, subscriptionId, renewalAt, now - claimLifetime, subscriptionId, renewalAt,
      candidate.annual_usd_cents, candidate.confirmed, candidate.email).run();
    if (!claim.meta.changes) continue;

    const language = supportedLanguage(candidate.preferred_language) ?? "en";
    const copy = annualRenewalText(language, toNotice(candidate));
    const link = new URL(manageUrl);
    link.searchParams.set("lang", language);
    try {
      await env.EMAIL.send({
        from: { name: "Recovery Inventory", email: "login@recoveryinventory.com" },
        replyTo: "support@recoveryinventory.com",
        to: candidate.email,
        subject: copy.title,
        text: `Recovery Inventory\n\n${copy.detail}\n\n${copy.price}\n\n${copy.manage}\n${link.href}`,
      });
    } catch {
      failures++;
      continue;
    }
    await env.DB.prepare(
      `UPDATE subscription_renewal_notices SET emailed_at = ?, claimed_at = NULL
       WHERE subscription_id = ? AND renewal_at = ? AND claimed_at = ?`,
    ).bind(now, subscriptionId, renewalAt, now).run();
  }
  if (failures) throw new Error(`${failures} annual renewal email deliveries failed.`);
}
