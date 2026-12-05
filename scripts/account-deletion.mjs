import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const receiptPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;

export const pendingRequestsSql = `
  SELECT r.id AS request_id, r.requested_at, u.id AS account_id, u.stripe_customer_id,
         u.stripe_subscription_id, u.subscription_status, u.current_period_end
  FROM account_deletion_requests r JOIN users u ON u.id = r.user_id
  WHERE r.completed_at IS NULL ORDER BY r.requested_at
`;

export function completeDeletionSql(receipt) {
  if (!receiptPattern.test(receipt)) throw new Error("Use the exact request ID from the deletion queue.");
  return `
    DELETE FROM users
    WHERE id = (SELECT user_id FROM account_deletion_requests
                WHERE id = '${receipt}' AND completed_at IS NULL)
      AND subscription_status IN ('inactive', 'canceled', 'incomplete_expired')
      AND (current_period_end IS NULL OR current_period_end <= unixepoch())
      AND NOT EXISTS (SELECT 1 FROM subscription_renewal_consents c
                      WHERE c.user_id = users.id AND c.accepted_at > unixepoch() - 1920)
    RETURNING id
  `;
}

function main() {
  const [action, receipt, ...options] = process.argv.slice(2);
  const remote = process.argv.includes("--remote");
  const allowed = new Set(["--remote", "--billing-reviewed"]);
  const database = process.env.CLOUDFLARE_D1_DATABASE_NAME?.trim() || "recovery-inventory";
  function query(sql) {
    const raw = execFileSync("pnpm", ["exec", "wrangler", "d1", "execute", database,
      remote ? "--remote" : "--local", "--config", "dist/server/wrangler.json",
      "--command", sql, "--json"], { encoding: "utf8" });
    const result = JSON.parse(raw)[0];
    if (!result?.success) throw new Error("The database operation did not complete.");
    return result.results;
  }

  if (action === "list" && (receipt === undefined || receipt === "--remote") && options.length === 0) {
    console.table(query(pendingRequestsSql));
    return;
  }
  if (action !== "complete" || !receipt || !options.includes("--billing-reviewed") || options.some((flag) => !allowed.has(flag))) {
    throw new Error("Use list [--remote] or complete REQUEST_ID --billing-reviewed [--remote]. Review the member's subscription and open checkout sessions before completing a request.");
  }
  const result = query(completeDeletionSql(receipt));
  if (result.length !== 1) throw new Error("No account was deleted. Check whether the request is still pending and the subscription has ended.");
  console.log("The account was deleted from the selected database. The receipt now shows completion.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
