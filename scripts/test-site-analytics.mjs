import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { Miniflare } = createRequire(require.resolve("wrangler/package.json"))("miniflare");
const { build } = createRequire(require.resolve("vite/package.json"))("esbuild");
const now = Date.parse("2026-11-22T00:37:20Z") / 1_000;
const day = "2026-11-22";
const owner = "owner@example.test";

const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    sourcefile: "site-analytics-worker-test.ts",
    loader: "ts",
    contents: `
      import { POST } from "./app/api/site-analytics/route";
      import { GET } from "./app/api/site-analytics/report/route";
      import { GET as getUsernames } from "./app/api/site-analytics/usernames/route";
      import { GET as getStripe } from "./app/api/site-analytics/stripe/route";
      const RealDate = Date;
      let now = ${now} * 1_000;
      globalThis.Date = class extends RealDate {
        constructor(value = now) { super(value); }
        static now() { return now; }
      } as DateConstructor;

      export default {
        fetch(request: Request) {
          now = (${now} + Number(request.headers.get("x-test-elapsed") ?? 0)) * 1_000;
          if (request.method === "POST") return POST(request);
          if (new URL(request.url).pathname === "/api/site-analytics/usernames") return getUsernames(request);
          if (new URL(request.url).pathname === "/api/site-analytics/stripe") return getStripe(request);
          return GET(request);
        },
      };
    `,
  },
  bundle: true,
  write: false,
  format: "esm",
  external: ["cloudflare:workers"],
});

const classifyBundle = await build({
  entryPoints: ["lib/site-analytics-classify.ts"],
  bundle: true,
  write: false,
  format: "esm",
  platform: "neutral",
});
const classify = await import(`data:text/javascript;base64,${Buffer.from(classifyBundle.outputFiles[0].text).toString("base64")}`);
const pageOf = (path) => classify.pageFromPath(path)?.page ?? null;
assert.equal(pageOf("/"), "home");
assert.equal(pageOf("/pricing/"), "pricing");
assert.equal(pageOf("/es/learn/preparing-for-amends"), "learn_amends");
assert.equal(pageOf("/hy/step-10-daily-inventory-app"), "step10_app");
assert.equal(pageOf("/vs/innerascent/"), "compare_innerascent");
assert.equal(pageOf("/de/contact"), "contact");
assert.deepEqual(classify.pageFromPath("/fa/blog/first-post"), { page: "blog_post", blogPost: true });
assert.equal(pageOf("/fr/pricing"), "other", "Translated prefixes on English-only pages are not real pages");
assert.equal(pageOf("/missing-page"), "other");
for (const privatePath of ["/app", "/app/site-analytics", "/api/contact", "/contact/reply", "/contact/updates", "/es/app"]) {
  assert.equal(classify.pageFromPath(privatePath), null, `${privatePath} must never be counted`);
}
const referred = (url) => classify.sourceFromReferrer(url, "recoveryinventory.com");
assert.equal(referred(""), "direct");
assert.equal(referred("https://www.recoveryinventory.com/blog/a-post"), "direct", "Moving between our own pages is not a new source");
assert.equal(referred("https://www.google.co.uk/"), "google");
assert.equal(referred("https://www.google.com.br/"), "google");
assert.equal(referred("https://gemini.google.com/app"), "ai_assistant");
assert.equal(referred("https://chatgpt.com/"), "ai_assistant");
assert.equal(referred("https://mail.google.com/mail/u/0/"), "email");
assert.equal(referred("android-app://com.google.android.googlequicksearchbox/"), "google");
assert.equal(referred("https://duckduckgo.com/"), "duckduckgo");
assert.equal(referred("https://search.yahoo.co.jp/"), "yahoo");
assert.equal(referred("https://search.brave.com/search"), "other_search");
assert.equal(referred("https://l.facebook.com/"), "facebook");
assert.equal(referred("https://t.co/abc"), "x");
assert.equal(referred("https://googleusercontent.com/"), "other");
assert.equal(referred("https://example.org/"), "other");
assert.equal(referred("https://checkout.stripe.com/c/pay/cs_test"), "direct", "Returning from payment is the same visit");
assert.equal(referred("https://billing.stripe.com/p/session"), "direct");
assert.equal(referred("https://blog.recoveryinventory.com/post"), "direct", "Our own subdomains are not a new source");
assert.equal(classify.sourceFromTag("heycatch"), "short_link");
assert.equal(classify.sourceFromTag("Newsletter"), "newsletter");
assert.equal(classify.sourceFromTag("direct"), null);
assert.equal(classify.sourceFromTag("someone-else"), null);
assert.equal(classify.campaignFromSearch(new URLSearchParams("utm_source=heycatch&utm_campaign=a")), "a");
assert.equal(classify.campaignFromSearch(new URLSearchParams("utm_campaign=Spring%20Sale")), null);
assert.equal(classify.deviceFromBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148"), "phone");
assert.equal(classify.deviceFromBrowser("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)"), "tablet");
assert.equal(classify.deviceFromBrowser("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5), "tablet");
assert.equal(classify.deviceFromBrowser("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0), "desktop");
assert.equal(classify.deviceFromBrowser("Mozilla/5.0 (Linux; Android 15; SM-S938U) Mobile Safari/537.36"), "phone");
assert.equal(classify.deviceFromBrowser("Mozilla/5.0 (Linux; Android 14; SM-X710) Safari/537.36"), "tablet");
assert.equal(classify.countryFromRequest(new Request("https://analytics.test", { headers: { "cf-ipcountry": "de" } })), "DE");
assert.equal(classify.countryFromRequest(new Request("https://analytics.test", { headers: { "cf-ipcountry": "XX" } })), null);
assert.equal(classify.countryFromRequest(new Request("https://analytics.test", { headers: { "cf-ipcountry": "T1" } })), null);
assert.equal(classify.blogSlugFromMarker("Daily-Tips"), "daily-tips");
assert.equal(classify.blogSlugFromMarker("bad:slug"), null);

const day0 = now;
const stripeRequests = [];
const stripeData = {
  subscriptions: [
    { id: "sub_paid", status: "active", created: day0 - 3_600, start_date: day0 - 3_600, metadata: { user_id: "member", billing_plan: "yearly" },
      items: { data: [{ quantity: 1, price: { currency: "usd", unit_amount: 2_500, recurring: { interval: "year", interval_count: 1 } } }] }, discounts: [] },
    { id: "sub_free", status: "active", created: day0 - 7_200, start_date: day0 - 7_200, metadata: { user_id: "anonymous", billing_plan: "monthly", no_charge_membership: "1" },
      items: { data: [{ quantity: 1, price: { currency: "usd", unit_amount: 499, recurring: { interval: "month", interval_count: 1 } } }] },
      discounts: [{ id: "di_1", promotion_code: "promo_friends", coupon: { percent_off: 100 } }] },
    { id: "sub_ended", status: "canceled", created: day0 - 200 * 86_400, start_date: day0 - 200 * 86_400, ended_at: day0 - 3_600,
      cancellation_details: { feedback: "too_expensive", reason: "cancellation_requested" }, metadata: { billing_plan: "monthly" },
      items: { data: [{ quantity: 1, price: { currency: "usd", unit_amount: 499, recurring: { interval: "month", interval_count: 1 } } }] } },
    { id: "sub_leaving", status: "active", created: day0 - 40 * 86_400, cancel_at_period_end: true, metadata: { billing_plan: "yearly" },
      items: { data: [{ quantity: 1, price: { currency: "usd", unit_amount: 2_500, recurring: { interval: "year", interval_count: 1 } } }] } },
    { id: "sub_unpaid_checkout", status: "incomplete", created: day0 - 60, metadata: {}, items: { data: [] } },
  ],
  sessions: [
    { id: "cs_done", mode: "subscription", status: "complete", metadata: { billing_plan: "yearly" } },
    { id: "cs_left", mode: "subscription", status: "expired", metadata: { billing_plan: "monthly" } },
    { id: "cs_other", mode: "payment", status: "complete", metadata: {} },
  ],
};
async function fakeStripe(request) {
  const url = new URL(request.url);
  stripeRequests.push(url.pathname + url.search);
  assert.equal(url.hostname, "api.stripe.com");
  assert.equal(request.headers.get("authorization"), "Bearer sk_test_analytics");
  const list = (data) => Response.json({ object: "list", data, has_more: false });
  if (url.pathname === "/v1/subscriptions") return list(stripeData.subscriptions);
  if (url.pathname === "/v1/checkout/sessions") return list(stripeData.sessions);
  if (url.pathname === "/v1/promotion_codes/promo_friends") return Response.json({ id: "promo_friends", code: "FRIENDS" });
  return Response.json({ error: { message: "Unexpected Stripe request" } }, { status: 404 });
}

const runtime = new Miniflare({
  cf: false,
  host: "127.0.0.1",
  compatibilityDate: "2025-04-01",
  modules: true,
  script: bundle.outputFiles[0].text,
  bindings: { ANALYTICS_ADMIN_EMAIL: owner, STRIPE_SECRET_KEY: "sk_test_analytics" },
  outboundService: fakeStripe,
  d1Databases: ["DB"],
});

try {
  const database = await runtime.getD1Database("DB");
  const schema = readFileSync("cloudflare-d1-setup.sql", "utf8");
  await database.batch(schema.split(";").map((statement) => statement.trim()).filter(Boolean).map((statement) => database.prepare(statement)));
  // Start with the tables an existing installation had before the hourly rollout.
  await database.batch(["site_analytics_collection", "site_analytics_recent"].map((table) => database.prepare(`DROP TABLE ${table}`)));
  await database.batch(["owner", "member"].flatMap((id) => [
    database.prepare("INSERT INTO users (id, alias, recovery_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)")
      .bind(id, id, `recovery-${id}`, now, now),
    database.prepare("INSERT INTO email_accounts (user_id, email, verified_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?)")
      .bind(id, `${id}@example.test`, now, now, now),
    database.prepare("INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
      .bind(createHash("sha256").update(`test-session-${id}`).digest("base64url"), id, now + 3_600, now),
  ]));
  await database.prepare("INSERT INTO site_analytics_daily (day, metric, label, count) VALUES ('2026-11-21', 'page', 'home', 7)").run();

  const get = (params, account = "owner", elapsed = 0) => runtime.dispatchFetch(`https://analytics.test/api/site-analytics/report?${params}`, {
    headers: { ...(account ? { cookie: `ri_session=test-session-${account}` } : {}), "x-test-elapsed": String(elapsed) },
  });
  const usernames = (account = "owner") => runtime.dispatchFetch("https://analytics.test/api/site-analytics/usernames", {
    headers: account ? { cookie: `ri_session=test-session-${account}` } : {},
  });
  const post = (events, headers = {}) => runtime.dispatchFetch("https://analytics.test/api/site-analytics", {
    method: "POST",
    headers: { "content-type": "application/json", "user-agent": "Mozilla/5.0", ...headers },
    body: JSON.stringify({ day, events }),
  });

  assert.equal((await get("hours=24", null)).status, 401);
  assert.equal((await get("hours=24", "member")).status, 403);

  assert.deepEqual(await (await usernames()).json(), { usernames: [] });
  await database.batch([
    database.prepare("INSERT INTO users (id, alias, recovery_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)")
      .bind("anonymous", "Private alias", "recovery-anonymous", now, now),
    ...[
      ["member", "zebraring", "ZebraRing"],
      ["anonymous", "bluebird", "BlueBird"],
    ].map(([id, username, display]) => database.prepare(
      "INSERT INTO password_accounts (user_id, username, username_display, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
    ).bind(id, username, display, "test-password-hash", now, now)),
  ]);
  assert.equal((await usernames(null)).status, 401);
  assert.equal((await usernames("member")).status, 403);
  await database.prepare("UPDATE email_accounts SET verified_at = 0 WHERE user_id = 'owner'").run();
  assert.equal((await usernames()).status, 403);
  await database.prepare("UPDATE email_accounts SET verified_at = ? WHERE user_id = 'owner'").bind(now).run();

  const usernameResponse = await usernames();
  assert.equal(usernameResponse.status, 200);
  assert.equal(usernameResponse.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await usernameResponse.json(), { usernames: ["BlueBird", "ZebraRing"] });

  const dailyResponse = await get(`days=7&through=${day}`);
  assert.equal(dailyResponse.status, 200);
  assert.equal(dailyResponse.headers.get("cache-control"), "private, no-store");
  const daily = await dailyResponse.json();
  assert.equal(Object.hasOwn(daily, "usernames"), false);
  assert.equal(daily.daily.length, 7);
  assert.equal(daily.totals.pageViews, 7);

  const beforeHourlyData = await (await get("hours=24")).json();
  assert.equal(beforeHourlyData.totals.pageViews, 0, "Historical daily totals can't be used as hourly data");

  const cutoff = now - 24 * 3_600;
  const captureStart = cutoff - 3_600;
  await database.prepare("UPDATE site_analytics_collection SET recent_started_at = ? WHERE id = 1").bind(captureStart).run();
  await database.batch([
    [cutoff - 1, "page", "home", 50],
    [cutoff, "page", "home", 1],
    [cutoff + 1, "page", "home", 2],
    [now - 1, "page", "join", 3],
    [now - 1, "language", "es", 3],
    [now - 1, "page_language", "join:es", 3],
    [now - 1, "entry_source", "google", 2],
    [now - 1, "action", "checkout_started", 1],
    [now - 1, "action_source", "checkout_started:google", 1],
    [now, "page", "home", 4],
  ].map((event) => database.prepare("INSERT INTO site_analytics_recent (recorded_at, metric, label, count) VALUES (?, ?, ?, ?)").bind(...event)));
  const hourly = await (await get("hours=24")).json();
  assert.equal(new Date(hourly.range.through) - new Date(hourly.range.from), 24 * 3_600_000);
  assert.equal(hourly.range.collectedFrom, new Date(captureStart * 1_000).toISOString());
  assert.equal(hourly.hourly.length, 25);
  assert.equal(hourly.hourly[0].from, hourly.range.from);
  assert.equal(hourly.hourly[0].pageViews, 3);
  assert.equal(hourly.hourly.at(-1).through, hourly.range.through);
  assert.equal(hourly.hourly.at(-1).checkouts, 1);
  assert.equal(hourly.hourly.reduce((sum, hour) => sum + hour.pageViews, 0), hourly.totals.pageViews);
  assert.equal(hourly.totals.pageViews, 6);
  assert.equal(hourly.totals.entries, 2);
  assert.equal(hourly.pageLanguages.join.es, 3);
  assert.equal(hourly.actionSources.checkout_started.google, 1);

  await database.prepare("INSERT INTO site_analytics_recent (recorded_at, metric, label, count) VALUES (?, 'page', 'demo', 70)")
    .bind(now - 48 * 3_600 - 1).run();
  const events = [
    { metric: "page", label: "demo" },
    { metric: "language", label: "fr" },
    { metric: "page_language", label: "demo:fr" },
  ];
  assert.equal((await post([null])).status, 400);
  assert.equal((await post(events, { "sec-gpc": "1" })).status, 204);
  assert.equal((await post(events)).status, 204);

  const updatedHourly = await (await get("hours=24", "owner", 1)).json();
  assert.equal(updatedHourly.totals.pageViews, 10);
  assert.equal(updatedHourly.totals.demoVisits, 1);
  assert.equal(updatedHourly.languages.fr, 1);
  assert.equal(updatedHourly.pageLanguages.demo.fr, 1);
  assert.equal(await database.prepare("SELECT COUNT(*) AS count FROM site_analytics_recent WHERE recorded_at < ?").bind(now - 48 * 3_600).first("count"), 0);
  const updatedDaily = await (await get(`days=30&through=${day}`)).json();
  assert.equal(updatedDaily.totals.pageViews, 8);
  assert.equal(updatedDaily.pageLanguages.demo.fr, 1);

  // Visit details: landing page, device, campaign, blog post, and the country from Cloudflare.
  const entry = [
    { metric: "page", label: "blog_post" },
    { metric: "language", label: "en" },
    { metric: "page_language", label: "blog_post:en" },
    { metric: "blog_post", label: "daily-inventory-tips" },
    { metric: "entry_source", label: "ai_assistant" },
    { metric: "entry_page", label: "blog_post" },
    { metric: "device", label: "phone" },
    { metric: "campaign", label: "spring-newsletter" },
  ];
  assert.equal((await post(entry, { "cf-ipcountry": "CA" })).status, 204);
  assert.equal((await post([{ metric: "country", label: "US" }])).status, 400, "Browsers can't send a country");
  assert.equal((await post([{ metric: "campaign", label: "Bad Campaign!" }])).status, 400);
  assert.equal((await post([{ metric: "device", label: "watch" }])).status, 400);
  assert.equal((await post([{ metric: "blog_post", label: "a:b" }])).status, 400);
  assert.equal((await post([...entry, ...entry.slice(0, 5)])).status, 400, "At most twelve events");
  assert.equal((await post(entry, { cookie: "ri_session=test-session-owner", "cf-ipcountry": "CA" })).status, 204);
  const detailed = await (await get(`days=7&through=${day}`)).json();
  assert.equal(detailed.pages.blog_post, 1, "The owner's own visit is not counted");
  assert.equal(detailed.entryPages.blog_post, 1);
  assert.equal(detailed.sources.ai_assistant, 1);
  assert.equal(detailed.devices.phone, 1);
  assert.deepEqual(detailed.countries, { US: 1 }, "Cloudflare's own network data wins over a header a browser could forge");
  assert.deepEqual(detailed.campaigns, { "spring-newsletter": 1 });
  assert.deepEqual(detailed.blogPosts, { "daily-inventory-tips": 1 });
  assert.equal((await post(entry.slice(0, 3), { cookie: "ri_session=test-session-member" })).status, 204);
  assert.equal((await (await get(`days=7&through=${day}`)).json()).pages.blog_post, 2, "Members' visits are still counted");

  // Open-ended campaign and blog names are capped at 200 new names a day.
  await database.batch(Array.from({ length: 199 }, (_, index) => database.prepare(
    "INSERT INTO site_analytics_daily (day, metric, label, count) VALUES (?, 'campaign', ?, 1)",
  ).bind(day, `filler-${index}`)));
  assert.equal((await post([{ metric: "campaign", label: "one-too-many" }])).status, 204);
  assert.equal((await post([{ metric: "campaign", label: "spring-newsletter" }])).status, 204);
  const capped = await database.prepare(
    "SELECT label, count FROM site_analytics_daily WHERE day = ? AND metric = 'campaign' AND label IN ('one-too-many', 'spring-newsletter')",
  ).bind(day).all();
  assert.deepEqual(capped.results, [{ label: "spring-newsletter", count: 2 }]);

  // Exact member and billing totals come from account and Stripe records.
  await database.batch([
    database.prepare("UPDATE users SET subscription_status = 'active' WHERE id = 'member'"),
    database.prepare("UPDATE users SET subscription_status = 'past_due', created_at = ? WHERE id = 'anonymous'").bind(now - 10 * 86_400),
    database.prepare("INSERT INTO users (id, alias, recovery_hash, created_at, updated_at) VALUES ('older', 'Older', 'recovery-older', ?, ?)")
      .bind(now - 40 * 86_400, now),
    ...[
      ["evt_new", "checkout.session.completed", now - 3_600],
      ["evt_paid", "invoice.paid", now - 3_600],
      ["evt_failed", "invoice.payment_failed", now - 2 * 86_400],
      ["evt_cancel", "customer.subscription.deleted", now - 9 * 86_400],
      ["evt_update", "customer.subscription.updated", now - 60],
    ].map((event) => database.prepare("INSERT INTO billing_events (id, event_type, created_at) VALUES (?, ?, ?)").bind(...event)),
  ]);
  const week = await (await get(`days=7&through=${day}&offset=0`)).json();
  assert.equal(week.business.accountsTotal, 4);
  assert.equal(week.business.newAccounts, 2);
  assert.equal(week.business.activeSubscribers, 1);
  assert.equal(week.business.freePeriod, 2);
  assert.deepEqual(week.business.subscriptionStatuses, { inactive: 2, active: 1, past_due: 1 });
  assert.deepEqual(week.business.accountTypes, { email: 2, username: 1, recovery_code: 1 });
  assert.deepEqual(week.business.memberLanguages, { en: 4 });
  assert.deepEqual(week.business.billing, { newSubscriptions: 1, payments: 1, failedPayments: 1, cancellations: 0, refunds: 0, disputes: 0 });
  assert.equal(week.daily.at(-1).newAccounts, 2);
  assert.equal(week.daily.at(-2).newSubscriptions, 1, "An hour before midnight UTC belongs to the previous day");
  assert.equal(week.daily.reduce((sum, period) => sum + period.newAccounts, 0), week.business.newAccounts);
  assert.equal(week.previous.from, "2026-11-09");
  assert.equal(week.previous.through, "2026-11-15");
  assert.equal(week.previous.newAccounts, 1);
  assert.equal(week.previous.billing.cancellations, 1);
  assert.equal(week.previous.totals.pageViews, 0);
  const pacific = await (await get("days=7&through=2026-11-21&offset=-480")).json();
  assert.equal(pacific.daily.at(-1).day, "2026-11-21");
  assert.equal(pacific.daily.at(-1).newAccounts, 2, "Exact totals follow the owner's calendar day");
  assert.equal((await (await get(`days=395&through=${day}`)).json()).previous, null, "Nothing older than 13 months exists to compare");
  const lastDay = await (await get("hours=24", "owner", 1)).json();
  assert.equal(lastDay.business.newAccounts, 2);
  assert.equal(lastDay.hourly.at(-1).newAccounts, 2);
  assert.equal(lastDay.previous.totals, null, "Hourly collection started too recently to compare visits");
  assert.equal(lastDay.previous.billing.failedPayments, 0);

  // Where visits behind actions came from, and which sources land on which pages.
  const actionEvents = [
    { metric: "action", label: "account_created" },
    { metric: "action_source", label: "account_created:google" },
    { metric: "action_page", label: "account_created:learn_step10" },
    { metric: "action_device", label: "account_created:tablet" },
    { metric: "action_campaign", label: "account_created:spring-newsletter" },
  ];
  assert.equal((await post(actionEvents)).status, 204);
  assert.equal((await post([{ metric: "action_page", label: "account_created:workspace" }])).status, 204);
  assert.equal((await post([{ metric: "landing_source", label: "learn_step10:google" }, { metric: "blog_entry", label: "daily-inventory-tips" }])).status, 204);
  assert.equal((await post([{ metric: "action_page", label: "account_created:secret-page" }])).status, 400);
  assert.equal((await post([{ metric: "action_device", label: "account_created" }])).status, 400);
  assert.equal((await post([{ metric: "landing_source", label: "home:google:extra" }])).status, 400);
  assert.equal((await post([{ metric: "action_country", label: "account_created:US" }])).status, 400, "Browsers can't send a country");
  const actions = await (await get(`days=7&through=${day}`)).json();
  assert.equal(actions.actionSources.account_created.google, 1);
  assert.deepEqual(
    Object.fromEntries(Object.entries(actions.actionDetails.account_created.pages).filter(([, count]) => count > 0)),
    { learn_step10: 1, workspace: 1 },
  );
  assert.equal(actions.actionDetails.account_created.devices.tablet, 1);
  assert.deepEqual(actions.actionDetails.account_created.campaigns, { "spring-newsletter": 1 });
  assert.deepEqual(actions.actionDetails.account_created.countries, { US: 1 }, "Country is added by the server for each action");
  assert.equal(actions.landingSources.learn_step10.google, 1);
  assert.deepEqual(actions.blogEntries, { "daily-inventory-tips": 1 });

  // New-account and free-period details from account records.
  const details = await (await get(`days=7&through=${day}&offset=0`)).json();
  assert.deepEqual(details.business.newAccountTypes, { email: 2 });
  assert.deepEqual(details.business.newAccountLanguages, { en: 2 });
  assert.equal(details.business.newAccountsSubscribed, 0);
  assert.deepEqual(details.business.freePeriodAges, { days1to7: 1, days8to14: 1, days15to21: 0, days22to30: 0 });
  assert.deepEqual(details.business.accountAges, { days30: 3, months1to3: 1, months3to12: 0, overYear: 0 });
  assert.equal(details.business.everSubscribed, 0);
  assert.equal(details.business.pendingDeletion, null, "Missing deletion table is shown as unavailable, not as an error");
  await database.batch([
    database.prepare("UPDATE users SET stripe_subscription_id = 'sub_paid' WHERE id = 'member'"),
    database.prepare("CREATE TABLE account_deletion_requests (id TEXT PRIMARY KEY NOT NULL, user_id TEXT UNIQUE, requested_at INTEGER NOT NULL, completed_at INTEGER)"),
    database.prepare("INSERT INTO account_deletion_requests (id, user_id, requested_at) VALUES ('request-open', 'older', ?)").bind(now),
    database.prepare("INSERT INTO account_deletion_requests (id, user_id, requested_at, completed_at) VALUES ('request-done', NULL, ?, ?)").bind(now - 86_400, now),
  ]);
  const totals = (await (await get(`days=7&through=${day}&offset=0`)).json()).business;
  assert.equal(totals.everSubscribed, 1);
  assert.equal(totals.pendingDeletion, 1);

  // Exact subscription details from Stripe: counts only, never identifiers.
  assert.equal((await runtime.dispatchFetch(`https://analytics.test/api/site-analytics/stripe?days=7&through=${day}`, {
    headers: { cookie: "ri_session=test-session-member" },
  })).status, 403);
  const stripeResponse = await runtime.dispatchFetch(`https://analytics.test/api/site-analytics/stripe?days=7&through=${day}&offset=0`, {
    headers: { cookie: "ri_session=test-session-owner" },
  });
  assert.equal(stripeResponse.headers.get("cache-control"), "private, no-store");
  const stripeText = await stripeResponse.text();
  for (const secret of ["sub_", "cs_", "promo_", "cus_", "member", "anonymous", "owner@"]) {
    assert.ok(!stripeText.includes(secret), `Stripe summary must not include ${secret}`);
  }
  const stripe = JSON.parse(stripeText);
  assert.equal(stripe.available, true);
  assert.equal(stripe.partial, false);
  assert.deepEqual(stripe.newSubscriptions, {
    total: 2,
    kinds: { paid: 1, free: 1 },
    plans: { yearly: 1, monthly: 1 },
    promotionCodes: { none: 1, FRIENDS: 1 },
    timeToSubscribe: { sameDay: 1, withinMonth: 1 },
    statuses: { active: 2 },
    languages: { en: 2 },
    accountTypes: { email: 1, username: 1 },
    yearlyValue: 2_500,
  });
  assert.deepEqual(stripe.checkouts, { total: 2, outcomes: { completed: 1, abandoned: 1 }, plans: { yearly: 1, monthly: 1 } });
  assert.deepEqual(stripe.cancellations, { total: 1, plans: { monthly: 1 }, tenure: { months3to12: 1 }, reasons: { too_expensive: 1 } });
  assert.deepEqual(stripe.active, {
    total: 3, plans: { yearly: 2, monthly: 1 }, kinds: { paid: 2, free: 1 }, statuses: { active: 3 }, setToCancel: 1, monthlyValue: 416,
  });
  assert.ok(stripeRequests.some((request) => request.startsWith("/v1/checkout/sessions?created%5Bgte%5D=")), "Checkouts are limited to the period");
  stripeData.subscriptions = null;
  const failed = await (await runtime.dispatchFetch(`https://analytics.test/api/site-analytics/stripe?hours=24`, {
    headers: { cookie: "ri_session=test-session-owner" },
  })).json();
  assert.deepEqual(failed, { available: false, reason: "failed" });

  console.log("Owner analytics checks passed: authorization, registered usernames, rolling boundaries, partial hours, daily history, breakdowns, retention, GPC, page and source classification, visit details, owner exclusion, name limits, exact member and billing totals, period comparisons, action details, landing sources, new-account details and the Stripe summary.");
} finally {
  await runtime.dispose();
}
