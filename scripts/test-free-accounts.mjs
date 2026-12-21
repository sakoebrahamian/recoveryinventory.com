import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createServer } from "vite";
import { completeDeletionSql } from "./account-deletion.mjs";

const sqlite = new DatabaseSync(":memory:");
sqlite.exec(readFileSync("cloudflare-d1-setup.sql", "utf8"));
sqlite.exec(readFileSync("cloudflare-d1-step4-setup.sql", "utf8"));
sqlite.exec(readFileSync("cloudflare-d1-reflections-setup.sql", "utf8"));
sqlite.exec(readFileSync("cloudflare-d1-step-journals-setup.sql", "utf8"));
sqlite.exec(readFileSync("cloudflare-d1-terms-setup.sql", "utf8"));
sqlite.exec(readFileSync("cloudflare-d1-trial-setup.sql", "utf8"));
sqlite.exec(readFileSync("cloudflare-d1-privacy-setup.sql", "utf8"));
sqlite.exec(readFileSync("cloudflare-d1-renewal-reminders-setup.sql", "utf8"));
class Statement {
  constructor(sql, args = []) { this.sql = sql; this.args = args; }
  bind(...args) { return new Statement(this.sql, args); }
  async first() { return sqlite.prepare(this.sql).get(...this.args) ?? null; }
  async all() { return { results: sqlite.prepare(this.sql).all(...this.args) }; }
  async run() { const result = sqlite.prepare(this.sql).run(...this.args); return { meta: { changes: Number(result.changes) } }; }
}
const sentEmails = [];
globalThis.__RI_FREE_TEST_ENV__ = {
  DATA_ENCRYPTION_KEY: Buffer.alloc(32, 19).toString("base64url"),
  EMAIL: { async send(message) { sentEmails.push(message); } },
  DB: { prepare: sql => new Statement(sql), async batch(statements) { sqlite.exec("BEGIN"); try { const result = []; for (const statement of statements) result.push(await statement.run()); sqlite.exec("COMMIT"); return result; } catch (error) { sqlite.exec("ROLLBACK"); throw error; } } },
};
const server = await createServer({
  configFile: false, appType: "custom", server: { middlewareMode: true, hmr: false, watch: null }, resolve: { alias: { "@": path.resolve(".") } },
  plugins: [{ name: "free-account-test-env", enforce: "pre", resolveId(id) { if (id === "cloudflare:workers") return "\0free-account-test-env"; }, load(id) { if (id === "\0free-account-test-env") return "export const env = globalThis.__RI_FREE_TEST_ENV__"; } }],
});
const root = "https://recoveryinventory.com";
const get = (url, cookie) => new Request(root + url, { headers: cookie ? { cookie } : {} });
const post = (url, body, cookie) => new Request(root + url, { method: "POST", headers: { "content-type": "application/json", origin: root, ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) });
try {
  const [signup, inventories, me, analytics, workbooks, guide, access, reflections, reflectionModel] = await Promise.all([
    server.ssrLoadModule("/app/api/account/create/route.ts"), server.ssrLoadModule("/app/api/inventories/route.ts"), server.ssrLoadModule("/app/api/account/me/route.ts"),
    server.ssrLoadModule("/app/api/analytics/step10/route.ts"), server.ssrLoadModule("/app/api/step4-workbooks/route.ts"), server.ssrLoadModule("/app/api/inventory-guide/route.ts"), server.ssrLoadModule("/lib/free-account.ts"),
    server.ssrLoadModule("/app/api/reflections/route.ts"), server.ssrLoadModule("/lib/reflection-journals.ts"),
  ]);
  const [{ POST: sendEmail }, { POST: verifyEmail }, { signupAdultRequired, signupTermsRequired, signupTermsVersion }] = await Promise.all([
    server.ssrLoadModule("/app/api/account/email/start/route.ts"),
    server.ssrLoadModule("/app/api/account/email/verify/route.ts"),
    server.ssrLoadModule("/lib/signup-terms.ts"),
  ]);
  const now = Math.floor(Date.now() / 1000);
  assert.equal(access.FREE_STEP10_DAYS, 30);
  assert.equal(access.FREE_STEP10_ENTRIES, 30);
  assert.equal(access.freeAccountWindow(now, now).active, true);
  assert.equal(access.freeAccountWindow(now, Math.floor(now / 86400) * 86400 + 30 * 86400 - 1).active, true);
  assert.equal(access.freeAccountWindow(now, now + 30 * 86400).active, false);
  assert.equal(access.freeAccountWindow(undefined, now).active, false);
  assert.equal(access.freeAccountWindow(now + 1, now).active, false);
  const spring = Date.parse("2026-03-08T07:55:00Z") / 1000;
  const boundary = Date.parse("2026-04-06T07:00:00Z") / 1000;
  const local = access.freeAccountWindow(spring, boundary - 1, "America/Los_Angeles");
  assert.equal(local.start, "2026-03-07");
  assert.equal(local.last, "2026-04-05");
  assert.equal(local.endsAt, boundary);
  assert.equal(local.active, true);
  assert.equal(access.freeAccountWindow(spring, boundary, "America/Los_Angeles").active, false);
  // The extra hour in autumn and the new year cannot shorten a calendar trial.
  for (const [zone, joined, end] of [
    ["America/Los_Angeles", "2026-11-01T06:55:00Z", "2026-11-30T08:00:00Z"],
    ["Asia/Tehran", "2026-12-15T20:31:00Z", "2027-01-14T20:30:00Z"],
  ]) {
    const start = Date.parse(joined) / 1000;
    const finish = Date.parse(end) / 1000;
    assert.equal(access.freeAccountWindow(start, finish - 1, zone).active, true);
    assert.equal(access.freeAccountWindow(start, finish, zone).active, false);
    assert.equal(access.freeAccountWindow(start, start, zone).endsAt, finish);
  }
  assert.equal(access.signupZone("invalid/timezone"), "UTC");
  const date = offset => { const day = new Date(); day.setUTCDate(day.getUTCDate() - offset); return day.toISOString().slice(0, 10); };
  const year = date(0).slice(0, 4);
  const years = [...new Set([year, date(30).slice(0, 4)])];
  async function savedInventories(cookie) {
    const responses = await Promise.all(years.map(async value => {
      const response = await inventories.GET(get(`/api/inventories?year=${value}`, cookie));
      assert.equal(response.status, 200);
      return (await response.json()).inventories;
    }));
    return responses.flat();
  }
  const payload = (day, note = "Synthetic free-account note") => ({ questionSetVersion: 2, date: day, mood: "steady", states: { honesty: "practiced", patience: "attention" }, attentionNotes: {}, highlights: note, attention: "", patternAction: "", familyContext: "", amends: "", tomorrow: "", gratitude: "" });
  const signupPath = "/api/account/create";
  const readAcceptance = (userId) => sqlite.prepare("SELECT terms_version, language, accepted_at FROM account_terms_acceptances WHERE user_id = ?").get(userId);
  const anonymousSignup = { alias: "Denied signup", username: "denied-signup", password: "Test-only-resilient-93!", language: "en" };
  for (const ageConfirmed of [undefined, false, "true"]) {
    const denied = await signup.POST(post(signupPath, { ...anonymousSignup, acceptedTermsVersion: signupTermsVersion, ageConfirmed }));
    assert.equal(denied.status, 400);
    assert.equal((await denied.json()).error, signupAdultRequired);
  }
  for (const acceptedTermsVersion of [undefined, "previous-version"]) {
    const denied = await signup.POST(post(signupPath, { ...anonymousSignup, acceptedTermsVersion, ageConfirmed: true }));
    assert.equal(denied.status, 400);
    assert.equal((await denied.json()).error, signupTermsRequired);
  }
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM users").get().count, 0);
  async function create(name) {
    const response = await signup.POST(post(signupPath, { alias: name, username: name.toLowerCase(), password: "Test-only-resilient-93!", language: "en", createdAt: 1, acceptedTermsVersion: signupTermsVersion, ageConfirmed: true }));
    assert.equal(response.status, 201);
    const cookie = response.headers.get("set-cookie").split(";")[0];
    const user = sqlite.prepare("SELECT id, created_at, subscription_status, stripe_customer_id FROM users WHERE alias = ?").get(name);
    assert.ok(user.created_at >= now && user.subscription_status === "inactive" && user.stripe_customer_id === null);
    assert.deepEqual({ ...readAcceptance(user.id) }, { terms_version: signupTermsVersion, language: "en", accepted_at: user.created_at });
    return { cookie, id: user.id, recoveryCode: (await response.json()).recoveryCode };
  }
  const first = await create("FreeTestOne");
  const navigation = await server.ssrLoadModule("/app/api/account/navigation/route.ts");
  const navigationPath = "/api/account/navigation";
  async function checkNavigation(cookie, signedIn, showSubscribe) {
    const response = await navigation.GET(get(navigationPath, cookie));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.equal(response.headers.has("set-cookie"), false);
    assert.deepEqual(await response.json(), { signedIn, showSubscribe });
    for (const to of ["recover", "join"]) {
      const redirect = await navigation.GET(get(navigationPath + "?to=" + to + "&lang=fa", cookie));
      assert.equal(redirect.status, 303);
      assert.equal(redirect.headers.get("location"), (signedIn ? "/app" : "/" + to) + "?lang=fa");
      assert.equal(redirect.headers.get("cache-control"), "private, no-store");
      assert.equal(redirect.headers.has("set-cookie"), false);
    }
  }
  await checkNavigation(undefined, false, true);
  await checkNavigation("ri_session=unknown", false, true);
  await checkNavigation(first.cookie, true, true);
  const unsafe = await navigation.GET(get(navigationPath + "?to=https://example.test/"));
  assert.equal(unsafe.headers.has("location"), false);
  sqlite.prepare("UPDATE sessions SET expires_at = ? WHERE user_id = ?").run(now - 1, first.id);
  await checkNavigation(first.cookie, false, true);
  sqlite.prepare("UPDATE sessions SET expires_at = ? WHERE user_id = ?").run(now + 86400, first.id);
  const email = "synthetic-member@example.test";
  const emailStartPath = "/api/account/email/start";
  const emailVerifyPath = "/api/account/email/verify";
  const emailSignup = { purpose: "signup", alias: "Email member", email, language: "en" };
  for (const ageConfirmed of [undefined, false]) {
    const denied = await sendEmail(post(emailStartPath, { ...emailSignup, ageConfirmed }));
    assert.equal(denied.status, 400);
    assert.equal((await denied.json()).error, signupAdultRequired);
  }
  assert.equal(sentEmails.length, 0);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM email_challenges").get().count, 0);
  const started = await sendEmail(post(emailStartPath, { ...emailSignup, ageConfirmed: true }));
  assert.equal(started.status, 200);
  const { challengeId } = await started.json();
  const code = sentEmails.at(-1).text.match(/^\d{6}$/m)[0];
  for (const ageConfirmed of [undefined, false]) {
    const denied = await verifyEmail(post(emailVerifyPath, { challengeId, code, language: "es", acceptedTermsVersion: signupTermsVersion, ageConfirmed }));
    assert.equal(denied.status, 400);
    assert.equal((await denied.json()).error, signupAdultRequired);
  }
  for (const acceptedTermsVersion of [undefined, "previous-version"]) {
    const denied = await verifyEmail(post(emailVerifyPath, { challengeId, code, language: "es", acceptedTermsVersion, ageConfirmed: true }));
    assert.equal(denied.status, 400);
    assert.equal((await denied.json()).error, signupTermsRequired);
  }
  assert.equal(sqlite.prepare("SELECT consumed_at FROM email_challenges WHERE id = ?").get(challengeId).consumed_at, null);
  assert.equal(sqlite.prepare("SELECT user_id FROM email_accounts WHERE email = ?").get(email), undefined);
  const verified = await verifyEmail(post(emailVerifyPath, { challengeId, code, language: "es", acceptedTermsVersion: signupTermsVersion, ageConfirmed: true }));
  assert.equal(verified.status, 201);
  const emailUser = sqlite.prepare("SELECT user_id, created_at FROM email_accounts WHERE email = ?").get(email);
  assert.deepEqual({ ...readAcceptance(emailUser.user_id) }, { terms_version: signupTermsVersion, language: "es", accepted_at: emailUser.created_at });
  assert.equal((await verifyEmail(post(emailVerifyPath, { challengeId, code, language: "es", acceptedTermsVersion: signupTermsVersion, ageConfirmed: true }))).status, 401);
  sqlite.prepare("UPDATE email_challenges SET created_at = ? WHERE id = ?").run(now - 61, challengeId);
  const login = await sendEmail(post(emailStartPath, { purpose: "login", email, language: "en" }));
  assert.equal(login.status, 200);
  const loginCode = sentEmails.at(-1).text.match(/^\d{6}$/m)[0];
  assert.equal((await verifyEmail(post(emailVerifyPath, { challengeId: (await login.json()).challengeId, code: loginCode }))).status, 200);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM account_terms_acceptances WHERE user_id = ?").get(emailUser.user_id).count, 1);
  const removal = await server.ssrLoadModule("/app/api/account/deletion/route.ts");
  const removalUrl = "/api/account/deletion";
  const closed = await create("DeletionFixture");
  assert.equal((await removal.POST(post(removalUrl, { action: "request", confirmed: true }))).status, 401);
  assert.equal((await removal.POST(post(removalUrl, { action: "request" }, closed.cookie))).status, 400);
  sqlite.prepare("UPDATE sessions SET created_at = ? WHERE user_id = ?").run(now - 901, closed.id);
  assert.equal((await removal.POST(post(removalUrl, { action: "request", confirmed: true }, closed.cookie))).status, 403);
  sqlite.prepare("UPDATE sessions SET created_at = ? WHERE user_id = ?").run(now, closed.id);
  async function requestDeletion() {
    const response = await removal.POST(post(removalUrl, { action: "request", confirmed: true }, closed.cookie));
    assert.equal(response.status, 200);
    return (await response.json()).request.id;
  }
  const receipt = await requestDeletion();
  const mailCount = sentEmails.length;
  assert.equal(await requestDeletion(), receipt);
  assert.equal(sentEmails.length, mailCount);
  assert.equal(sentEmails.at(-1).subject, "New verified account deletion request");
  assert.equal((await (await removal.GET(get(removalUrl, first.cookie))).json()).request, null);
  assert.deepEqual(await (await removal.POST(post(removalUrl, { action: "check", receipt }))).json(), { status: "pending" });
  assert.equal((await removal.POST(post(removalUrl, { action: "withdraw" }, closed.cookie))).status, 200);
  assert.equal(sqlite.prepare(completeDeletionSql(receipt)).all().length, 0);
  const finalReceipt = await requestDeletion();
  assert.notEqual(receipt, finalReceipt);
  assert.equal((await inventories.POST(post("/api/inventories", { type: "step10", date: date(0), payload: payload(date(0)) }, closed.cookie))).status, 200);
  sqlite.prepare("UPDATE users SET subscription_status = 'active' WHERE id = ?").run(closed.id);
  assert.equal(sqlite.prepare(completeDeletionSql(finalReceipt)).all().length, 0);
  sqlite.prepare("UPDATE users SET subscription_status = 'canceled' WHERE id = ?").run(closed.id);
  sqlite.prepare("INSERT INTO subscription_renewal_consents VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run("fixture", closed.id, "cs_fixture", "version", "yearly", 2500, "en", now);
  assert.equal(sqlite.prepare(completeDeletionSql(finalReceipt)).all().length, 0);
  sqlite.prepare("UPDATE subscription_renewal_consents SET accepted_at = ? WHERE id = 'fixture'").run(now - 1921);
  assert.equal(sqlite.prepare(completeDeletionSql(finalReceipt)).all().length, 1);
  assert.equal(sqlite.prepare(completeDeletionSql(finalReceipt)).all().length, 0);
  assert.equal(sqlite.prepare("SELECT id FROM users WHERE id = ?").get(closed.id), undefined);
  assert.equal(sqlite.prepare("SELECT id FROM inventories WHERE user_id = ?").get(closed.id), undefined);
  assert.equal(readAcceptance(closed.id), undefined);
  assert.equal(sqlite.prepare("SELECT user_id FROM subscription_renewal_consents WHERE id = 'fixture'").get().user_id, null);
  assert.equal((await me.GET(get("/api/account/me", closed.cookie))).status, 401);
  await checkNavigation(closed.cookie, false, true);
  assert.deepEqual(await (await removal.POST(post(removalUrl, { action: "check", receipt: finalReceipt }))).json(), { status: "completed" });
  assert.equal((await inventories.GET(get(`/api/inventories?year=${year}`))).status, 401);
  assert.equal((await me.GET(get("/api/account/me", first.cookie))).status, 200);
  let account = await (await me.GET(get("/api/account/me", first.cookie))).json();
  assert.equal(account.membershipActive, false); assert.equal(account.step10CanSave, true); assert.equal(account.inventoryGuideAvailable, false);
  assert.equal((await workbooks.GET(get("/api/step4-workbooks", first.cookie))).status, 403);
  assert.equal((await reflections.GET(get("/api/reflections?kind=step11", first.cookie))).status, 403);
  assert.equal((await reflections.POST(post("/api/reflections", { kind: "step11", date: date(0), payload: { intention: "Private test" } }, first.cookie))).status, 403);
  assert.equal((await guide.POST(post("/api/inventory-guide", { step: "step10", consent: true, message: "A synthetic reflection" }, first.cookie))).status, 403);
  sqlite.prepare("UPDATE users SET created_at = ? WHERE id = ?").run(now - 8 * 86400, first.id);
  const extendedAccount = await (await me.GET(get("/api/account/me", first.cookie))).json();
  assert.equal(extendedAccount.step10CanSave, true, "An existing eight-day-old free account receives the longer period");
  assert.equal(extendedAccount.freeWeekEndsAt, Math.floor(now / 86400) * 86400 + 22 * 86400);
  assert.equal(extendedAccount.freeEntriesLimit, 30);
  for (const offset of [9,-1]) {
    const denied = await inventories.POST(post("/api/inventories", { type:"step10", date:date(offset), payload:payload(date(offset)) }, first.cookie));
    assert.equal(denied.status, 403);
    assert.equal((await denied.json()).code, "outside_trial");
  }
  assert.equal((await inventories.POST(post("/api/inventories", { type:"step10", date:date(8), payload:payload(date(8)) }, first.cookie))).status, 200);
  sqlite.prepare("UPDATE users SET created_at = ? WHERE id = ?").run(now - 29 * 86400, first.id);
  for (let index = 0; index < 30; index++) assert.equal((await inventories.POST(post("/api/inventories", { type: "step10", date: date(index), payload: payload(date(index)) }, first.cookie))).status, 200);
  const marked = await (await inventories.GET(get("/api/inventories?year=" + year + "&type=step10&dates=1", first.cookie))).json();
  assert.deepEqual(Object.keys(marked), ["dates"]);
  assert.ok(marked.dates.includes(date(0)), "cross-year calendar lookup returns only saved dates");
  const over = await inventories.POST(post("/api/inventories", { type: "step10", date: date(30), payload: payload(date(30)) }, first.cookie));
  assert.equal(over.status, 403); assert.equal((await over.json()).code, "outside_trial");
  const quickCheckIn = { ...payload(date(0), "Edited synthetic note"), states: {}, attention: "Quick concern", tomorrow: "Quick next action" };
  assert.equal((await inventories.POST(post("/api/inventories", { type: "step10", date: date(0), payload: quickCheckIn }, first.cookie))).status, 200);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM inventories WHERE user_id = ?").get(first.id).n, 30);
  assert.ok(!sqlite.prepare("SELECT encrypted_payload FROM inventories WHERE user_id = ? LIMIT 1").get(first.id).encrypted_payload.includes("Synthetic"));
  const list = await savedInventories(first.cookie);
  assert.equal(list.length, 30); assert.ok(list.some(item => item.payload.highlights === "Edited synthetic note"));
  assert.deepEqual(list.find(item => item.date === date(0)).payload, quickCheckIn);
  // All three sign-in methods must still lead to the same saved work.
  const linked = "linked@example.test";
  async function issue(purpose, address, cookie) {
    const result = await sendEmail(post(emailStartPath, { purpose, email: address, language: "en" }, cookie));
    assert.equal(result.status, 200);
    return { challengeId: (await result.json()).challengeId, code: sentEmails.at(-1).text.match(/^\d{6}$/m)[0] };
  }
  const link = await issue("add_email", linked, first.cookie);
  const other = await issue("add_email", "other@example.test", first.cookie);
  assert.equal((await verifyEmail(post(emailVerifyPath, link, first.cookie))).status, 200);
  assert.equal((await verifyEmail(post(emailVerifyPath, other, first.cookie))).status, 409, "a pending second code must not replace a verified address");
  assert.equal((await sendEmail(post(emailStartPath, { purpose: "add_email", email: "new@example.test" }, first.cookie))).status, 409);
  sqlite.prepare("UPDATE email_challenges SET created_at=? WHERE id=?").run(now - 65, link.challengeId);
  const signIn = await issue("login", linked);
  const [recover, password, logout] = await Promise.all(["recover", "password/login", "logout"].map(route => server.ssrLoadModule("/app/api/account/" + route + "/route.ts")));
  const emailSignIn = await verifyEmail(post(emailVerifyPath, signIn));
  for (const response of [
    emailSignIn,
    await recover.POST(post("/api/account/recover", { recoveryCode: first.recoveryCode })),
    await password.POST(post("/api/account/password/login", { username: "freetestone", password: anonymousSignup.password })),
  ]) {
    assert.equal(response.status, 200);
    const session = response.headers.get("set-cookie").split(";")[0];
    assert.match(response.headers.get("set-cookie"), /; Path=\/;/);
    await checkNavigation(session, true, true);
    assert.deepEqual(await savedInventories(session), list);
    const view = await (await me.GET(get("/api/account/me", session))).json();
    assert.equal(view.email, linked);
    assert.equal(view.freeEntriesUsed, 30);
    assert.equal(view.draftScope, account.draftScope);
    await logout.POST(post("/api/account/logout", {}, session));
    await checkNavigation(session, false, true);
    assert.equal((await me.GET(get("/api/account/me", session))).status, 401);
  }
  assert.equal((await verifyEmail(post(emailVerifyPath, signIn))).status, 401);
  sqlite.prepare("UPDATE email_challenges SET created_at=? WHERE id=?").run(now - 65, signIn.challengeId);
  const expired = await issue("login", linked);
  sqlite.prepare("UPDATE email_challenges SET expires_at=? WHERE id=?").run(now - 1, expired.challengeId);
  assert.equal((await verifyEmail(post(emailVerifyPath, expired))).status, 401);
  console.log("Email linking, three login methods, expired and replayed codes, sign-out and saved history passed.");
  const report = await analytics.GET(get(`/api/analytics/step10?from=${date(29)}&through=${date(0)}&mode=range`, first.cookie));
  assert.equal(report.status, 200); assert.equal((await report.json()).analytics.totalEntries, 30);
  sqlite.prepare("UPDATE users SET created_at = ? WHERE id = ?").run(now - 31 * 86400, first.id);
  assert.equal((await inventories.POST(post("/api/inventories", { type: "step10", date: date(0), createdAt: now, payload: payload(date(0)) }, first.cookie))).status, 403);
  assert.equal((await inventories.GET(get(`/api/inventories?year=${year}`, first.cookie))).status, 200);
  assert.equal((await analytics.GET(get(`/api/analytics/step10?through=${date(0)}`, first.cookie))).status, 200);
  account = await (await me.GET(get("/api/account/me", first.cookie))).json(); assert.equal(account.step10CanSave, false);
  sqlite.prepare("UPDATE users SET subscription_status = 'active' WHERE id = ?").run(first.id);
  await checkNavigation(first.cookie, true, false);
  assert.equal((await inventories.POST(post("/api/inventories", { type: "step10", date: date(30), payload: payload(date(30)) }, first.cookie))).status, 200);
  assert.equal((await inventories.POST(post("/api/inventories", { type: "step4", date: date(0), payload: { note: "Paid-only synthetic workbook" } }, first.cookie))).status, 200);
  const journalPayloads = {
    step67: { pattern: "Defensiveness", willingness: "Pause before replying", humility: "Ask someone for help" },
    step89: { initials: "J.", responsibility: "Listen more carefully", boundaries: "Give space", sponsor: "Ask about the next step" },
    step11: { practice: "quiet", intention: "Listen before replying" },
    step1: { attempts: "I tried weekend-only rules", lifeAreas: "health,work", principle: "surrender" },
    step2: { hopeSeen: "Someone with a story like mine", principle: "hope" },
    step3: { turnOver: "Fixing my sister's problems", willing: "becoming" },
    step5: { listener: "My sponsor on Saturday", shareStatus: "scheduled", afraidToSay: "Money I never repaid" },
    step12: { serviceDone: "Made coffee before the meeting", serviceType: "meeting", healthyLimits: "Said no to a third commitment" },
  };
  for (const [kind, body] of Object.entries(journalPayloads)) {
    const saved = await reflections.POST(post("/api/reflections", { kind, date: date(0), payload: body }, first.cookie));
    assert.equal(saved.status, 200);
    assert.deepEqual((await saved.json()).entry, { date: date(0), payload: body });
    const read = await reflections.GET(get(`/api/reflections?kind=${kind}&date=${date(0)}`, first.cookie));
    assert.deepEqual((await read.json()).entries, [{ date: date(0), payload: body }]);
    const table = reflectionModel.reflectionTable(kind);
    assert.equal(table, ["step67", "step89", "step11"].includes(kind) ? "reflection_journals" : "step_journals");
    const stored = sqlite.prepare(`SELECT encrypted_payload FROM ${table} WHERE user_id = ? AND kind = ?`).get(first.id, kind);
    assert.ok(!stored.encrypted_payload.includes(Object.values(body).at(-1)));
  }
  // Checkbox answers keep their listed order; unknown ids and unknown kinds are rejected.
  assert.deepEqual(reflectionModel.parseReflection("step1", { lifeAreas: "work,health,work" }), { lifeAreas: "health,work" });
  assert.equal(reflectionModel.parseReflection("step1", { lifeAreas: "health,unknown" }), null);
  assert.equal(reflectionModel.parseReflection("step3", { willing: "maybe" }), null);
  assert.equal(reflectionModel.parseReflection("step12", { principle: "unknown" }), null);
  assert.deepEqual(reflectionModel.parseReflection("step11", { principle: "spiritual-awareness" }), { principle: "spiritual-awareness" });
  assert.equal((await reflections.POST(post("/api/reflections", { kind: "step4", date: date(0), payload: { note: "Not a journal" } }, first.cookie))).status, 400);
  // Steps 8 and 9: a person's newest entry decides the status shown on the list.
  const amendsEntries = [
    { date: "2026-11-01", payload: { initials: "J.", amendsStatus: "listed" } },
    { date: "2026-11-09", payload: { initials: "j", amendsStatus: "made", harmTypes: "trust" } },
    { date: "2026-11-05", payload: { initials: "R. K." } },
    { date: "2026-11-06", payload: { responsibility: "No initials" } },
  ];
  assert.deepEqual(reflectionModel.amendsPeople(amendsEntries), [
    { key: "J", initials: "j", latestDate: "2026-11-09", status: "made", firstStatus: "listed", count: 2 },
    { key: "RK", initials: "R. K.", latestDate: "2026-11-05", status: undefined, firstStatus: undefined, count: 1 },
  ]);
  // Then and now: built only from choices and dates, first against latest.
  const thenNow = await server.ssrLoadModule("/lib/then-and-now.ts");
  const amendsSummary = thenNow.thenAndNow("step89", amendsEntries, "2026-11-10");
  assert.deepEqual([amendsSummary.count, amendsSummary.first, amendsSummary.latest], [4, "2026-11-01", "2026-11-09"]);
  assert.deepEqual(amendsSummary.people, { total: 2, rows: [{ id: "", then: 1, now: 1 }, { id: "listed", then: 1, now: 0 }, { id: "made", then: 0, now: 1 }] });
  const step1Summary = thenNow.thenAndNow("step1", [
    { date: "2026-10-01", payload: { lifeAreas: "health", principle: "honesty", consequences: "Never summarized" } },
    { date: "2026-10-03", payload: { story: "No choices" } },
    { date: "2026-10-09", payload: { lifeAreas: "health,work" } },
  ], "2026-10-10");
  assert.deepEqual(step1Summary.changes, [
    { field: "lifeAreas", then: ["health"], now: ["health", "work"] },
    { field: "principle", then: ["honesty"], now: ["honesty"] },
  ]);
  assert.ok(!JSON.stringify(step1Summary).includes("Never summarized"));
  const patternSummary = thenNow.thenAndNow("step67", [
    { date: "2026-10-01", payload: { patternChoice: "impatience", readiness: "noticing" } },
    { date: "2026-10-05", payload: { pattern: "Impatience", readiness: "ready" } },
    { date: "2026-10-06", payload: { pattern: "Running late" } },
  ], "2026-10-10");
  assert.deepEqual(patternSummary.patterns.map(({ key, count, then, now }) => [key, count, then, now]), [["impatience", 2, "noticing", "ready"], ["custom:running late", 1, undefined, undefined]]);
  const serviceSummary = thenNow.thenAndNow("step12", [
    { date: "2026-08-01", payload: { serviceType: "meeting" } },
    { date: "2026-10-05", payload: { serviceType: "meeting" } },
    { date: "2026-10-06", payload: { serviceType: "helping" } },
  ], "2026-10-10");
  assert.deepEqual(serviceSummary.service, [{ id: "meeting", then: 2, now: 1 }, { id: "helping", then: 1, now: 1 }]);
  assert.deepEqual(thenNow.thenAndNow("step11", [{ date: "2026-10-01", payload: { principle: "patience" } }, { date: "2026-10-02", payload: { principle: "patience" } }, { date: "2026-10-03", payload: { principle: "honesty" } }], "2026-10-10").mostChosen, [["patience", 2], ["honesty", 1]]);
  assert.equal(thenNow.thenAndNow("step2", [], "2026-10-10"), null);
  assert.deepEqual(thenNow.step4WorkbookCounts({ entries: [
    { type: "resentment", affects: ["self-esteem", "security"], myPartTypes: ["afraid"] },
    { type: "resentment", affects: ["self-esteem"] },
    { type: "fear" },
  ] }), { total: 3, sections: { resentment: 2, fear: 1 }, affects: { "self-esteem": 2, security: 1 }, myPart: { afraid: 1 } });
  assert.equal(thenNow.daysBetween("2026-10-01", "2026-10-15"), 14);
  assert.equal(thenNow.daysBetween("2026-10-15", "2026-10-01"), 0);
  assert.equal((await reflections.POST(post("/api/reflections", { kind: "step11", date: date(0), payload: { practice: "unknown", intention: "Rejected" } }, first.cookie))).status, 400);
  const edited = await reflections.POST(post("/api/reflections", { kind: "step11", date: date(0), payload: { intention: "Listen again" } }, first.cookie));
  assert.equal(edited.status, 200);
  const morning = await reflections.GET(get("/api/reflections?kind=step11", first.cookie));
  assert.deepEqual((await morning.json()).entries, [{ date: date(0), payload: { intention: "Listen again" } }]);
  assert.ok((await savedInventories(first.cookie)).every(item => item.type === "step10" || item.type === "step4"));
  const selectedChoices = { patternChoice: "defensiveness", readiness: "ready", support: "sponsor", principle: "patience", willingness: "Pause first" };
  const savedChoices = await reflections.POST(post("/api/reflections", { kind: "step67", date: date(1), payload: selectedChoices }, first.cookie));
  assert.deepEqual((await savedChoices.json()).entry, { date: date(1), payload: selectedChoices });
  const reflectionHistory = await (await reflections.GET(get("/api/reflections?kind=step67", first.cookie))).json();
  assert.deepEqual(reflectionHistory.entries.map(({ payload }) => payload), [journalPayloads.step67, selectedChoices]);
  assert.deepEqual(reflectionModel.trackedPatterns(reflectionHistory.entries), [{ key: "defensiveness", preset: "defensiveness", name: "Defensiveness", count: 2 }]);
  assert.deepEqual(reflectionModel.reflectionChoiceCounts(reflectionHistory.entries, "support"), [["sponsor", 1]]);
  assert.deepEqual(reflectionModel.reflectionChoiceCounts(reflectionHistory.entries, "principle"), [["patience", 1]]);
  assert.equal(reflectionModel.entryPattern({ pattern: "  حالت دفاعی  " }).key, "defensiveness");
  assert.equal(reflectionModel.entryPattern({ pattern: " I  talk too quickly " }).key, "custom:i talk too quickly");
  const datedExamples = ["2026-10-25", "2026-10-26", "2026-11-24", "2026-11-25"].map((date) => ({ date, payload: selectedChoices }));
  assert.deepEqual(reflectionModel.reflectionEntriesInPeriod(datedExamples, "30", "2026-11-24").map(({ date }) => date), ["2026-10-26", "2026-11-24"]);
  assert.equal(reflectionModel.parseReflection("step67", { ...selectedChoices, support: "unknown" }), null);
  assert.equal(reflectionModel.parseReflection("step67", { ...selectedChoices, principle: "unknown" }), null);
  assert.deepEqual(reflectionModel.parseReflection("step67", { ...selectedChoices, pattern: "Unsaved manual label" }), selectedChoices);
  assert.equal((await reflections.POST(post("/api/reflections", { kind: "step89", date: date(1), payload: { focus: "unknown" } }, first.cookie))).status, 400);
  const savedFocus = { ...journalPayloads.step89, focus: "boundaries" };
  assert.equal((await reflections.POST(post("/api/reflections", { kind: "step89", date: date(1), payload: savedFocus }, first.cookie))).status, 200);
  const focusHistory = await (await reflections.GET(get("/api/reflections?kind=step89", first.cookie))).json();
  assert.deepEqual(focusHistory.entries.filter(({ payload }) => payload.focus === "boundaries").map(({ date }) => date), [date(1)]);
  sqlite.prepare("UPDATE users SET subscription_status = 'canceled' WHERE id = ?").run(first.id);
  const retained = await savedInventories(first.cookie); assert.equal(retained.length, 31); assert.ok(retained.every(item => item.type === "step10"));
  assert.equal((await inventories.GET(get(`/api/inventories?year=${year}&type=step4`, first.cookie))).status, 403);
  const second = await create("FreeTestTwo");
  const unrelated = await (await inventories.GET(get("/api/inventories?year=" + year + "&type=step10&dates=1", second.cookie))).json();
  assert.deepEqual(unrelated.dates, [], "calendar markers are private to each account");
  const secondList = await (await inventories.GET(get(`/api/inventories?year=${year}`, second.cookie))).json(); assert.equal(secondList.inventories.length, 0);
  sqlite.prepare("UPDATE users SET subscription_status = 'active' WHERE id = ?").run(second.id);
  const isolatedJournal = await reflections.GET(get("/api/reflections?kind=step11", second.cookie));
  assert.deepEqual((await isolatedJournal.json()).entries, []);
  sqlite.prepare("UPDATE users SET subscription_status = 'inactive' WHERE id = ?").run(second.id);
  sqlite.prepare("UPDATE users SET created_at = ? WHERE id = ?").run(now - 29 * 86400, second.id);
  for (let index = 0; index < 29; index++) assert.equal((await inventories.POST(post("/api/inventories", { type: "step10", date: date(index), payload: payload(date(index)) }, second.cookie))).status, 200);
  const competing = await Promise.all([29, 30].map(index => inventories.POST(post("/api/inventories", { type: "step10", date: date(index), user_id: first.id, payload: payload(date(index)) }, second.cookie))));
  assert.deepEqual(competing.map(response => response.status).sort(), [200, 403]);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM inventories WHERE user_id = ?").get(second.id).n, 30);
  assert.equal((await inventories.POST(post("/api/inventories", { type: "step10", date: "2026-02-30", payload: payload("2026-02-30") }, second.cookie))).status, 400);
  console.log("Account integration checks passed: free Step 10 check-ins, 30-day expiry, signup date, timezone and calendar boundaries, paid upgrades, encrypted journals, saved choices, date ranges and pattern counts.");
} finally { await server.close(); sqlite.close(); delete globalThis.__RI_FREE_TEST_ENV__; }
