import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { Miniflare } = createRequire(require.resolve("wrangler/package.json"))("miniflare");
const { build } = createRequire(require.resolve("vite/package.json"))("esbuild");
const bundle = await build({
  stdin: { resolveDir: process.cwd(), loader: "ts", contents: `
    import { sendAnnualRenewalReminders, getAnnualRenewalNotice } from "./lib/renewal-reminders";
    import { POST as billingEvent } from "./app/api/billing/webhook/route";
    export default { async fetch(request, env) {
      const path = new URL(request.url).pathname;
      if (path === "/billing-event") return billingEvent(request);
      if (path !== "/run") return Response.json(await getAnnualRenewalNotice(env.DB, path.slice(1)));
      try {
        await sendAnnualRenewalReminders({ ...env, EMAIL: { async send(message) {
          const result = await env.TEST_MAIL.fetch("https://mail.example.test/", { method: "POST", body: JSON.stringify(message) });
          if (!result.ok) throw new Error("Delivery failed");
        } } }, Number(new URL(request.url).searchParams.get("now")));
        return new Response(null, { status: 204 });
      } catch (error) {
        return new Response(error.message, { status: 500 });
      }
    } };
  ` },
  format: "esm",
  bundle: true,
  write: false,
  external: ["cloudflare:workers"],
});

const day = 86400;
const now = Math.floor(Date.now() / 1000);
const renewalAt = now + 29 * day;
const origin = "https://recoveryinventory.com";
const secret = "whsec_fixture";
const sent = [];
const subscriptions = new Map();
let failEmail = false;
const worker = new Miniflare({
  modules: true,
  cf: false,
  d1Databases: { DB: "renewal-test" },
  bindings: { APP_ORIGIN: origin, STRIPE_WEBHOOK_SECRET: secret, STRIPE_SECRET_KEY: "sk_test_fixture" },
  script: bundle.outputFiles[0].text,
  serviceBindings: { TEST_MAIL: async (request) => {
    const message = await request.json();
    if (failEmail && message.to === "retry@example.test") return new Response(null, { status: 502 });
    sent.push(message);
    return new Response(null, { status: 204 });
  } },
  outboundService: async (request) => {
    const url = new URL(request.url);
    assert.equal(url.origin, "https://api.stripe.com");
    assert.equal(request.method, "GET");
    assert.match(url.pathname, /^\/v1\/subscriptions\/sub_/);
    const subscription = subscriptions.get(url.pathname.split("/").at(-1));
    assert.ok(subscription);
    return Response.json(subscription);
  },
});

const db = await worker.getD1Database("DB");
async function migrate(path) {
  const sql = readFileSync(path, "utf8");
  await db.batch(sql.split(";").filter((statement) => statement.trim()).map((statement) => db.prepare(statement)));
}

async function member(id, { ends = renewalAt, updated = now, email, language = "en", verified = true } = {}) {
  await db.prepare(`INSERT INTO users
    (id, alias, recovery_hash, stripe_customer_id, stripe_subscription_id, subscription_status, current_period_end,
      preferred_language, created_at, updated_at)
    VALUES (?, 'Private alias', ?, ?, ?, 'active', ?, ?, ?, ?)`)
    .bind(id, `hash_${id}`, `cus_${id}`, `sub_${id}`, ends, language, now - 90 * day, updated).run();
  if (email) {
    await db.prepare("INSERT INTO email_accounts (user_id, email, verified_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?)")
      .bind(id, email, verified ? now : 0, now, now).run();
  }
}

async function billingUpdate(id, { event = `evt_${id}`, ends = renewalAt, interval = "year", ...changes } = {}) {
  const subscription = {
    id: `sub_${id}`, customer: `cus_${id}`, status: "active", collection_method: "charge_automatically",
    items: { data: [{ current_period_end: ends, price: { currency: "usd", unit_amount: interval === "year" ? 2500 : 499,
      recurring: { interval, interval_count: 1 } } }] }, ...changes,
  };
  subscriptions.set(subscription.id, subscription);
  const raw = JSON.stringify({ id: event, type: "customer.subscription.updated", data: { object: { id: subscription.id } } });
  const signedAt = Math.floor(Date.now() / 1000);
  const signature = createHmac("sha256", secret).update(`${signedAt}.${raw}`).digest("hex");
  const result = await worker.dispatchFetch(origin + "/billing-event", {
    method: "POST", body: raw, headers: { "stripe-signature": `t=${signedAt},v1=${signature}` },
  });
  assert.equal(result.status, 200, await result.text());
}

const run = (time = now) => worker.dispatchFetch(`${origin}/run?now=${time}`);
const notice = async (id) => (await worker.dispatchFetch(`${origin}/${id}`)).json();

try {
  await migrate("cloudflare-d1-setup.sql");
  await member("legacy", { updated: now - 60 * day, email: "legacy@example.test" });
  await member("legacy-monthly", { ends: now + 23 * day });
  await migrate("cloudflare-d1-renewal-reminders-setup.sql");
  await migrate("cloudflare-d1-renewal-reminders-setup.sql");

  for (const [id, options] of Object.entries({
    annual: { email: "annual@example.test", language: "es" }, anonymous: {},
    monthly: { email: "monthly@example.test" }, ending: { email: "ending@example.test" },
    farther: { email: "farther@example.test" }, late: { email: "late@example.test" },
    retry: { email: "retry@example.test" }, unverified: { email: "unverified@example.test", verified: false },
  })) await member(id, options);
  for (const id of ["annual", "anonymous", "retry", "unverified"]) await billingUpdate(id);
  await billingUpdate("monthly", { interval: "month" });
  await billingUpdate("ending", { cancel_at_period_end: true });
  await billingUpdate("farther", { ends: now + 32 * day });
  await billingUpdate("late", { ends: now + 14 * day });

  failEmail = true;
  const first = await run();
  assert.equal(first.status, 500);
  assert.match(await first.text(), /1 annual renewal email/);
  assert.equal((await run()).status, 204);
  assert.deepEqual(sent.map((mail) => mail.to).sort(), ["annual@example.test", "legacy@example.test"]);
  const spanish = sent.find((mail) => mail.to === "annual@example.test");
  assert.match(spanish.subject, /renovación anual/);
  assert.match(spanish.text, /25[.,]00/);
  assert.match(spanish.text, /cancela/);
  assert.ok(spanish.text.includes(`${origin}/app/subscription?lang=es`));
  assert.match(sent.find((mail) => mail.to === "legacy@example.test").text, /If automatic renewal is on/);
  assert.equal((await notice("anonymous")).renewalAt, renewalAt);
  assert.equal((await notice("unverified")).confirmed, true);
  for (const id of ["monthly", "legacy-monthly", "ending", "late", "farther"]) assert.equal(await notice(id), null, id);

  failEmail = false;
  const concurrentRuns = await Promise.all([run(now + 3 * 3600), run(now + 3 * 3600)]);
  assert.ok(concurrentRuns.every((result) => result.status === 204));
  assert.equal(sent.filter((mail) => mail.to === "retry@example.test").length, 1);

  await billingUpdate("annual", { event: "evt_cancel", cancel_at_period_end: true });
  assert.equal(await notice("annual"), null);
  await billingUpdate("annual", { event: "evt_resume" });
  assert.equal((await run()).status, 204);
  assert.equal(sent.filter((mail) => mail.to === "annual@example.test").length, 1);

  await db.prepare("DELETE FROM users WHERE id = 'anonymous'").run();
  assert.equal(await notice("anonymous"), null);
  assert.equal(await db.prepare("SELECT COUNT(*) AS count FROM subscription_renewal_notices WHERE subscription_id = 'sub_anonymous'").first("count"), 0);
  console.log("Annual renewal checks passed for scheduling, legacy accounts, verified email, private notices, retries, cancellation, and deletion.");
} finally {
  await worker.dispose();
}
