import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { Miniflare } = createRequire(require.resolve("wrangler/package.json"))("miniflare");
const { build } = createRequire(require.resolve("vite/package.json"))("esbuild");
const bundle = await build({
  stdin: {
    resolveDir: process.cwd(), loader: "ts",
    contents: 'import { POST } from "./app/api/billing/checkout/route"; export default { fetch: POST };',
  },
  bundle: true, write: false, format: "esm", external: ["cloudflare:workers"],
});

// Real Worker handler, local D1, two independent browser logins. All external
// requests terminate here. No real payment credentials or network are used.
const origin = "https://checkout-test.invalid";
const requests = [], byKey = new Map(), sessions = new Map();
const now = Math.floor(Date.now() / 1000);
let loseResponse = false, failLookup = false, freeActivations = 0;
const worker = new Miniflare({
  cf: false, modules: true, script: bundle.outputFiles[0].text,
  d1Databases: { DB: "checkout-guard-test" },
  bindings: { APP_ORIGIN: origin, STRIPE_SECRET_KEY: "sk_test_fixture", STRIPE_PRICE_ID: "p_year", STRIPE_MONTHLY_PRICE_ID: "p_month" },
  outboundService: async request => {
    const url = new URL(request.url);
    assert.equal(url.origin, "https://api.stripe.com");
    const path = url.pathname.slice(3);
    if (path.startsWith("/prices/")) {
      const monthly = path.endsWith("p_month");
      return Response.json({ id: path.split("/").at(-1), product: "prod", active: true, currency: "usd",
        unit_amount: monthly ? 499 : 2500, recurring: { interval: monthly ? "month" : "year", interval_count: 1, usage_type: "licensed" } });
    }
    if (path === "/promotion_codes") {
      const code = url.searchParams.get("code").toUpperCase();
      return Response.json({ data: ["HALF", "FREE"].includes(code) ? [{ id: "promo_" + code, code, active: true,
        coupon: { id: "coupon_" + code, valid: true, duration: "forever", percent_off: code === "FREE" ? 100 : 50 } }] : [] });
    }
    if (path === "/customers") return Response.json({ id: "cus_free" });
    if (path === "/subscriptions") {
      freeActivations++;
      return Response.json({ id: "sub_free", status: "active", customer: "cus_free" });
    }
    if (path.startsWith("/checkout/sessions/")) {
      assert.equal(request.method, "GET");
      if (failLookup) return Response.json({ error: { message: "Mock lookup unavailable" } }, { status: 503 });
      return Response.json(sessions.get(path.split("/").at(-1)));
    }
    assert.equal(path, "/checkout/sessions");
    assert.equal(request.method, "POST");
    const key = request.headers.get("Idempotency-Key");
    const body = await request.text();
    requests.push({ key, body });
    if (key && byKey.has(key)) {
      const saved = byKey.get(key);
      assert.equal(saved.body, body, "A retry must reproduce the same parameters");
      return Response.json(saved.session);
    }
    const fields = new URLSearchParams(body);
    const id = "cs_" + (sessions.size + 1);
    const session = { id, status: "open", payment_status: "unpaid", url: origin + "/" + id,
      client_reference_id: fields.get("client_reference_id"), metadata: { renewal_consent_id: fields.get("metadata[renewal_consent_id]") } };
    sessions.set(id, session);
    if (key) byKey.set(key, { session, body });
    await new Promise(resolve => setTimeout(resolve, 35));
    if (loseResponse) {
      loseResponse = false;
      return Response.json({ error: { message: "Mock response lost" } }, { status: 502 });
    }
    return Response.json(session);
  },
});

try {
  const db = await worker.getD1Database("DB");
  async function applySchema(name) {
    const schema = readFileSync("cloudflare-d1" + name + "-setup.sql", "utf8");
    for (const sql of schema.split(/;(?!\s*END;)/).map(s => s.trim()).filter(Boolean)) await db.prepare(sql).run();
  }
  await applySchema("");
  await applySchema("-privacy");
  const sql = (text, ...args) => db.prepare(text).bind(...args);
  const user = async id => {
    await sql("INSERT INTO users (id,alias,recovery_hash,created_at,updated_at) VALUES (?, 'Fixture', ?, ?, ?)", id, id, now, now).run();
    for (const suffix of ["-a","-b"]) {
      const hash = createHash("sha256").update(id + suffix).digest("base64url");
      await sql("INSERT INTO sessions (id,user_id,expires_at,created_at) VALUES (?, ?, ?, ?)", hash, id, now+3600, now).run();
    }
  };
  const start = (id, options = {}, suffix = "-a") => worker.dispatchFetch(origin + "/api/billing/checkout", {
    method: "POST", headers: { origin, cookie: "ri_session=" + id + suffix, "content-type": "application/json" },
    body: JSON.stringify({ acceptedRenewalVersion: "renewal-2026-12-04.1", plan: "yearly", ...options }),
  });
  const consents = async id => (await sql("SELECT * FROM subscription_renewal_consents WHERE user_id = ?", id).all()).results;
  await user("shared");
  const burst = await Promise.all(Array.from({ length: 12 }, (_, i) => start("shared", {}, i % 2 ? "-a" : "-b")));
  assert.equal(requests.length, 1, "Concurrent requests from two logins created multiple checkouts");
  assert.ok(requests[0].key);
  assert.equal(sessions.size, 1);
  assert.ok(burst.some(r => r.status === 200));
  for (const response of burst) {
    assert.ok([200,409].includes(response.status));
    if (response.ok) assert.equal((await response.json()).url, origin + "/cs_1");
  }
  assert.equal((await consents("shared")).length, 1);
  console.log("PASS 12 requests, two logins, one checkout creation and one consent");
  const resume = await start("shared", { language: "fa" }, "-b");
  assert.equal((await resume.json()).url, origin + "/cs_1");
  assert.equal(resume.headers.get("cache-control"), "no-store");
  const messages = new Set();
  for (const language of ["en", "es", "fa", "ar", "fr", "pt-BR", "de", "hy", "it", "el"]) {
    const conflict = await start("shared", { plan: "monthly", language });
    assert.equal(conflict.status, 409);
    const { error, url } = await conflict.json();
    assert.equal(url, undefined);
    messages.add(error);
  }
  assert.equal(messages.size, 10);
  for (const promotionCode of ["HALF", "FREE"]) {
    assert.equal((await start("shared", { promotionCode })).status, 409);
  }
  assert.equal(freeActivations, 0);
  assert.equal((await start("shared", { acceptedRenewalVersion: "old" })).status, 400);
  assert.equal((await consents("shared")).length, 1);
  assert.equal(requests.length, 1);
  console.log("PASS same checkout resumes across languages, other plans and promotions cannot open in parallel");

  const original = sessions.get("cs_1");
  original.client_reference_id = "somebody-else";
  const mismatch = await start("shared");
  assert.equal(mismatch.status, 409);
  assert.equal((await mismatch.json()).url, undefined);
  original.client_reference_id = "shared";
  failLookup = true;
  assert.equal((await start("shared")).status, 500);
  failLookup = false;
  original.status = "complete";
  original.subscription = "sub_new";
  for (const status of ["unpaid", "paid", "no_payment_required"]) {
    original.payment_status = status;
    assert.equal((await start("shared")).status, 409, "Block a second checkout before the payment event arrives");
  }
  assert.equal(requests.length, 1);
  await sql("UPDATE users SET subscription_status = 'active', stripe_subscription_id = 'sub_new' WHERE id = ?", "shared").run();
  assert.equal((await start("shared")).status, 409);
  await sql("UPDATE users SET subscription_status = 'canceled' WHERE id = ?", "shared").run();
  assert.equal((await start("shared")).status, 200);
  assert.equal(requests.length, 2);
  console.log("PASS mismatched ownership, unavailable lookup, delayed confirmation, active account, later resubscription");

  const old = sessions.get("cs_2");
  old.status = "expired";
  const replacements = await Promise.all([start("shared", { plan: "monthly" }), start("shared", { plan: "monthly" }, "-b")]);
  assert.equal(requests.length, 3);
  assert.ok(replacements.some(r => r.status === 200));
  assert.equal(new URLSearchParams(requests.at(-1).body).get("line_items[0][price]"), "p_month");
  assert.notEqual(requests[1].key, requests[2].key);
  assert.equal((await consents("shared")).length, 3);
  await user("other");
  assert.equal((await start("other", { promotionCode: "HALF" })).status, 200);
  assert.equal(new URLSearchParams(requests.at(-1).body).get("discounts[0][promotion_code]"), "promo_HALF");
  assert.equal((await (await start("other", { promotionCode: " half " })).json()).url, origin + "/cs_4");
  assert.equal(requests.length, 4);
  console.log("PASS one replacement after expiry, independent accounts, discounted plan, normalized promotion");

  await user("lost");
  loseResponse = true;
  assert.equal((await start("lost", { language: "es" })).status, 500);
  assert.equal(requests.length, 5, "No automatic replay");
  assert.equal((await start("lost", { plan: "monthly" })).status, 409);
  const recovered = await start("lost", { language: "fr" }, "-b");
  assert.equal(recovered.status, 200);
  assert.equal((await recovered.json()).url, origin + "/cs_5");
  assert.equal(requests.length, 6);
  assert.deepEqual(requests[4], requests[5], "Retry retains the original key, terms, locale, consent and expiry");
  assert.equal(sessions.size, 5);
  assert.equal((await consents("lost")).length, 1);
  console.log("PASS lost response recovered without another session or consent");

  await user("promo");
  assert.equal((await start("promo", { promotionCode: "UNKNOWN" })).status, 400);
  const free = await Promise.all(["-a", "-b"].map(suffix => start("promo", { promotionCode: "FREE", acceptedRenewalVersion: undefined }, suffix)));
  assert.equal(free.filter(r => r.status === 200).length, 1);
  assert.equal(freeActivations, 1);
  assert.equal((await consents("promo")).length, 0);
  assert.equal(requests.length, 6);

  await user("pending");
  await sql("INSERT INTO account_deletion_requests (id,user_id,requested_at) VALUES ('request', ?, ?)", "pending", now).run();
  assert.equal((await start("pending")).status, 409);
  assert.equal((await consents("pending")).length, 0);
  await sql("DELETE FROM users WHERE id = ?", "other").run();
  assert.equal(await sql("SELECT * FROM subscription_checkout_attempts WHERE user_id = ?", "other").first(), null);
  console.log("PASS protected free activation, pending deletion, checkout state removed on account deletion");

  await user("race");
  const race = await Promise.all([start("race", { plan: "monthly" }), start("race", { plan: "yearly" }, "-b")]);
  assert.deepEqual(race.map(response => response.status).sort(), [200, 409]);
  assert.equal((await consents("race")).length, 1);
  assert.equal(requests.length, 7);
  console.log("PASS simultaneous monthly and yearly requests share one account guard");

  await user("interrupted");
  await sql("INSERT INTO subscription_checkout_attempts VALUES (?, ?, ?, ?, ?)", "interrupted", "stale", "old", now - 2000, now - 1900).run();
  assert.equal((await start("interrupted")).status, 200, "Abandoned locks must not prevent future checkout");
  assert.equal(requests.length, 8);
  await user("legacy");
  sessions.set("legacy_session", { id: "legacy_session", status: "open", payment_status: "unpaid",
    client_reference_id: "legacy", url: origin + "/legacy" });
  await sql("INSERT INTO subscription_renewal_consents VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    "earlier", "legacy", "legacy_session", "renewal-2026-12-04.1", "yearly", 2500, "en", now - 120).run();
  await applySchema("-privacy");
  await applySchema("-privacy");
  assert.equal((await start("legacy")).status, 409, "Do not replace a session from just before deployment");
  assert.equal(requests.length, 8);
  sessions.get("legacy_session").status = "expired";
  assert.equal((await start("legacy")).status, 200);
  assert.equal(requests.length, 9);
  assert.equal((await start("interrupted")).status, 200);
  assert.equal(requests.length, 9, "Reapplying the schema preserves existing guards");
  console.log("PASS recovery after interrupted requests, repeatable setup and pre-release sessions");
} finally {
  await worker.dispose();
}
