import { env } from "cloudflare:workers";
import { getAccount, jsonError, sessionHash } from "@/lib/auth";
import { contactRecipients } from "@/lib/contact";

type DeletionRequest = { id: string; requested_at: number; completed_at: number | null };
const recentSignInSeconds = 15 * 60;
const receiptPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;

function reply(value: object, status = 200) {
  return Response.json(value, { status, headers: { "cache-control": "no-store" } });
}

function pending(userId: string) {
  return env.DB.prepare(
    "SELECT id, requested_at, completed_at FROM account_deletion_requests WHERE user_id = ?",
  ).bind(userId).first<DeletionRequest>();
}

export async function GET(request: Request) {
  try {
    const account = await getAccount(request);
    return reply({ signedIn: Boolean(account), request: account ? await pending(account.id) : null });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    if (request.headers.get("origin") !== new URL(request.url).origin) return reply({ error: "origin" }, 403);
    const body = await request.json().catch(() => null) as { action?: unknown; receipt?: unknown; confirmed?: unknown } | null;
    if (body?.action === "check") {
      if (typeof body.receipt !== "string" || !receiptPattern.test(body.receipt)) return reply({ error: "receipt" }, 400);
      const row = await env.DB.prepare(
        "SELECT completed_at FROM account_deletion_requests WHERE id = ?",
      ).bind(body.receipt).first<Pick<DeletionRequest, "completed_at">>();
      return row ? reply({ status: row.completed_at === null ? "pending" : "completed" }) : reply({ error: "receipt" }, 404);
    }

    const account = await getAccount(request);
    if (!account) return reply({ error: "sign_in" }, 401);
    if (body?.action === "withdraw") {
      await env.DB.prepare(
        "DELETE FROM account_deletion_requests WHERE user_id = ? AND completed_at IS NULL",
      ).bind(account.id).run();
      return reply({ request: null });
    }
    if (body?.action !== "request" || body.confirmed !== true) return reply({ error: "confirm" }, 400);

    const now = Math.floor(Date.now() / 1000);
    const session = await env.DB.prepare(
      "SELECT id FROM sessions WHERE id = ? AND user_id = ? AND created_at >= ? AND expires_at > ?",
    ).bind(await sessionHash(request), account.id, now - recentSignInSeconds, now).first();
    if (!session) return reply({ error: "recent_sign_in" }, 403);

    const inserted = await env.DB.prepare(
      "INSERT INTO account_deletion_requests (id, user_id, requested_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO NOTHING",
    ).bind(crypto.randomUUID(), account.id, now).run();
    if (inserted.meta.changes === 1) {
      try {
        await env.EMAIL.send({
          to: contactRecipients.support,
          from: { name: "Recovery Inventory", email: env.EMAIL_FROM_ADDRESS?.trim() || "login@recoveryinventory.com" },
          subject: "New verified account deletion request",
          text: "A signed-in member requested account deletion. Review the account deletion queue in Cloudflare. This notification contains no member or journal details.",
        });
      } catch {
        console.error("Account deletion notification failed. The request remains in the deletion queue.");
      }
    }
    return reply({ request: await pending(account.id) });
  } catch (error) {
    return jsonError(error);
  }
}
