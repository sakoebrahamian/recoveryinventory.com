import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createServer } from "vite";

const sqlite = new DatabaseSync(":memory:");
for (const name of ["", "-trial", "-renewal-reminders", "-organizations"]) {
  sqlite.exec(readFileSync(`cloudflare-d1${name}-setup.sql`, "utf8"));
}
class Statement {
  constructor(sql, args = []) { this.sql = sql; this.args = args; }
  bind(...args) { return new Statement(this.sql, args); }
  async first() { return sqlite.prepare(this.sql).get(...this.args) ?? null; }
  async all() { return { results: sqlite.prepare(this.sql).all(...this.args) }; }
  async run() { const result = sqlite.prepare(this.sql).run(...this.args); return { meta: { changes: Number(result.changes) } }; }
}
globalThis.__RI_ORG_TEST_ENV__ = {
  ANALYTICS_ADMIN_EMAIL: "owner@example.com",
  DATA_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64url"),
  DB: {
    prepare: (sql) => new Statement(sql),
    async batch(statements) {
      sqlite.exec("BEGIN");
      try { const results = []; for (const statement of statements) results.push(await statement.run()); sqlite.exec("COMMIT"); return results; }
      catch (error) { sqlite.exec("ROLLBACK"); throw error; }
    },
  },
};
const server = await createServer({
  configFile: false, appType: "custom", server: { middlewareMode: true, hmr: false, watch: null }, resolve: { alias: { "@": path.resolve(".") } },
  plugins: [{ name: "organization-test-env", enforce: "pre", resolveId(id) { if (id === "cloudflare:workers") return "\0organization-test-env"; }, load(id) { if (id === "\0organization-test-env") return "export const env = globalThis.__RI_ORG_TEST_ENV__"; } }],
});
const root = "https://recoveryinventory.com";
const request = (url, cookie, method = "GET", body) => new Request(root + url, {
  method, headers: { "content-type": "application/json", origin: root, cookie }, ...(body ? { body: JSON.stringify(body) } : {}),
});
const dateAfter = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

try {
  const [auth, organizations, join, admin, me, step4, adminInvite] = await Promise.all([
    "/lib/auth.ts", "/lib/organizations.ts", "/app/api/organizations/join/route.ts", "/app/api/organizations/route.ts",
    "/app/api/account/me/route.ts", "/app/api/step4-workbooks/route.ts", "/app/api/organizations/admin-invite/route.ts",
  ].map((file) => server.ssrLoadModule(file)));

  // Codes: readable, case and dash insensitive, never ambiguous characters.
  for (let index = 0; index < 200; index += 1) {
    const code = organizations.newJoinCode();
    assert.match(code, /^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{12}$/);
    assert.equal(organizations.normalizeJoinCode(organizations.formatJoinCode(code).toLowerCase()), code);
  }
  assert.equal(organizations.normalizeJoinCode("ABCD-EFGH-JKL0"), null, "0 is never used in a code");
  assert.equal(organizations.normalizeJoinCode("short"), null);
  const codes = await server.ssrLoadModule("/lib/program-codes.ts");
  assert.equal(codes.programJoinPath("abcdefghjkmn".toUpperCase(), "es"), "/app/subscription?code=ABCD-EFGH-JKMN&lang=es", "sign-up and log-in send program members back to join");
  assert.equal(organizations.accessEndFromDate("2027-02-30"), null);
  assert.equal(organizations.accessEndFromDate("2027-01-31"), Date.UTC(2027, 1, 1) / 1000);
  assert.equal(organizations.validSeatLimit("10"), 10);
  assert.equal(organizations.validSeatLimit(0), null);
  assert.equal(organizations.validSeatLimit(2.5), null);

  const now = Math.floor(Date.now() / 1000);
  async function person(alias, extra = {}) {
    const id = crypto.randomUUID();
    sqlite.prepare("INSERT INTO users (id, alias, recovery_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)").run(id, alias, `hash-${id}`, now, now);
    if (extra.email) sqlite.prepare("INSERT INTO email_accounts (user_id, email, verified_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?)").run(id, extra.email, now, now, now);
    if (extra.username) sqlite.prepare("INSERT INTO password_accounts (user_id, username, username_display, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").run(id, extra.username.toLowerCase(), extra.username, "unused", now, now);
    const { token } = await auth.createSession(id);
    return { id, alias, cookie: `ri_session=${encodeURIComponent(token)}` };
  }
  const owner = await person("Owner", { email: "owner@example.com" });
  const programAdmin = await person("Program admin", { username: "SunriseStaff" });
  const [first, second, third] = await Promise.all(["Quiet Lake", "River Stone", "Morning Field"].map((alias) => person(alias)));
  const meOf = async (who) => (await me.GET(request("/api/account/me", who.cookie))).json();

  // Only the site owner sets up programs.
  assert.equal((await admin.POST(request("/api/organizations", first.cookie, "POST", { action: "createOrganization", name: "X", seatLimit: 5, accessThrough: dateAfter(30) }))).status, 403);
  assert.equal((await admin.POST(request("/api/organizations", owner.cookie, "POST", { action: "createOrganization", name: "Sunrise House", seatLimit: 2, accessThrough: dateAfter(365), admin: "nobody-here" }))).status, 404);
  const created = await admin.POST(request("/api/organizations", owner.cookie, "POST", { action: "createOrganization", name: "  Sunrise   House ", seatLimit: 2, accessThrough: dateAfter(365), admin: "sunrisestaff" }));
  assert.equal(created.status, 200);
  const { code: firstCode, organizations: ownerView } = await created.json();
  assert.match(firstCode, /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.equal(ownerView[0].name, "Sunrise House");
  const programId = ownerView[0].id;

  // A program admin sees only its own program; others see nothing.
  const adminView = await (await admin.GET(request("/api/organizations", programAdmin.cookie))).json();
  assert.equal(adminView.owner, false);
  assert.deepEqual(adminView.organizations.map((program) => [program.name, program.seatsUsed, program.seatLimit, program.codes]), [["Sunrise House", 0, 2, [firstCode]]]);
  assert.equal(adminView.organizations[0].admins, undefined, "program admins do not see the admin list");
  const ownerAdmins = await (await admin.GET(request("/api/organizations", owner.cookie))).json();
  assert.deepEqual(ownerAdmins.organizations.map((program) => [program.name, program.admins.map((entry) => entry.label)]), [["Sunrise House", ["sunrisestaff"]]], "the owner sees each program's admins");
  assert.deepEqual((await (await admin.GET(request("/api/organizations", first.cookie))).json()).organizations, []);
  assert.equal((await admin.POST(request("/api/organizations", first.cookie, "POST", { action: "createCode", organizationId: programId }))).status, 403);

  // Before joining, paid features stay locked.
  assert.equal((await meOf(first)).membershipActive, false);
  assert.equal((await step4.GET(request("/api/step4-workbooks", first.cookie))).status, 403);

  // Joining is case and dash insensitive, and repeating it is harmless.
  const joined = await join.POST(request("/api/organizations/join", first.cookie, "POST", { code: firstCode.replaceAll("-", " ").toLowerCase() }));
  assert.equal(joined.status, 200);
  assert.equal((await joined.json()).organizationName, "Sunrise House");
  assert.equal((await join.POST(request("/api/organizations/join", first.cookie, "POST", { code: firstCode }))).status, 200);
  const firstMe = await meOf(first);
  assert.equal(firstMe.membershipActive, true);
  assert.equal(firstMe.organizationName, "Sunrise House");
  assert.equal((await step4.GET(request("/api/step4-workbooks", first.cookie))).status, 200);

  // Seat limits hold.
  assert.equal((await join.POST(request("/api/organizations/join", second.cookie, "POST", { code: firstCode }))).status, 200);
  const full = await join.POST(request("/api/organizations/join", third.cookie, "POST", { code: firstCode }));
  assert.equal(full.status, 409);
  assert.equal((await full.json()).code, "full");
  assert.equal((await meOf(third)).membershipActive, false);

  // The admin view has counts only: no member aliases, ids or usernames.
  const counted = await (await admin.GET(request("/api/organizations", programAdmin.cookie))).text();
  assert.equal(JSON.parse(counted).organizations[0].seatsUsed, 2);
  for (const secret of [first.alias, first.id, second.alias, second.id, "user_id", "alias"]) assert.ok(!counted.includes(secret), `admin view leaked ${secret}`);

  // New codes, turned-off codes, and leaving.
  const added = await (await admin.POST(request("/api/organizations", programAdmin.cookie, "POST", { action: "createCode", organizationId: programId }))).json();
  assert.equal(added.organizations[0].codes.length, 2);
  assert.equal((await admin.POST(request("/api/organizations", programAdmin.cookie, "POST", { action: "revokeCode", organizationId: programId, code: firstCode }))).status, 200);
  const revoked = await join.POST(request("/api/organizations/join", third.cookie, "POST", { code: firstCode }));
  assert.equal((await revoked.json()).code, "invalid_code");
  assert.equal((await meOf(second)).membershipActive, true, "turning off a code keeps existing seats");
  assert.equal((await join.DELETE(request("/api/organizations/join", first.cookie, "DELETE"))).status, 200);
  assert.equal((await meOf(first)).membershipActive, false);
  assert.equal((await join.POST(request("/api/organizations/join", third.cookie, "POST", { code: added.code }))).status, 200, "a freed seat can be used");

  // A second program cannot take an account that already has active program access.
  const other = await (await admin.POST(request("/api/organizations", owner.cookie, "POST", { action: "createOrganization", name: "Campus Recovery", seatLimit: 10, accessThrough: dateAfter(90) }))).json();
  const taken = await join.POST(request("/api/organizations/join", third.cookie, "POST", { code: other.code }));
  assert.equal((await taken.json()).code, "other_program");

  // Admin invite links: only the owner makes them, only a hash is stored, each works once, and they expire.
  const newcomer = await person("New Staff", { username: "NewStaff" });
  assert.equal((await meOf(newcomer)).managesPrograms, false);
  assert.equal((await meOf(owner)).managesPrograms, true);
  const campusId = other.organizations.find((program) => program.name === "Campus Recovery").id;
  assert.equal((await admin.POST(request("/api/organizations", programAdmin.cookie, "POST", { action: "createAdminInvite", organizationId: campusId }))).status, 403, "program admins cannot invite admins");
  const invited = await (await admin.POST(request("/api/organizations", owner.cookie, "POST", { action: "createAdminInvite", organizationId: campusId }))).json();
  assert.match(invited.invite, /^[A-Za-z0-9_-]{32}$/);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM organization_admin_invites WHERE token_hash = ?").get(invited.invite).count, 0, "the invite itself is never stored");
  assert.equal(codes.adminInvitePath(invited.invite, "fa"), `/app/organization?invite=${invited.invite}&lang=fa`);
  const preview = await adminInvite.GET(new Request(`${root}/api/organizations/admin-invite?token=${invited.invite}`));
  assert.equal((await preview.json()).organizationName, "Campus Recovery", "the invite names its program before anyone signs in");
  assert.equal((await adminInvite.POST(request("/api/organizations/admin-invite", "", "POST", { token: invited.invite }))).status, 401, "accepting needs an account");
  const accepted = await adminInvite.POST(request("/api/organizations/admin-invite", newcomer.cookie, "POST", { token: invited.invite }));
  assert.equal((await accepted.json()).organizationName, "Campus Recovery");
  assert.deepEqual((await (await admin.GET(request("/api/organizations", newcomer.cookie))).json()).organizations.map((program) => program.name), ["Campus Recovery"]);
  assert.equal((await meOf(newcomer)).managesPrograms, true, "the workspace can show the new admin a Program seats button");
  // Only the owner removes admins; removing one takes away their program page and button.
  const newcomerEntry = (await (await admin.GET(request("/api/organizations", owner.cookie))).json()).organizations.find((program) => program.id === campusId).admins.find((entry) => entry.label === "newstaff");
  assert.equal(newcomerEntry.id, newcomer.id);
  assert.equal((await admin.POST(request("/api/organizations", programAdmin.cookie, "POST", { action: "removeAdmin", organizationId: campusId, userId: newcomer.id }))).status, 403, "program admins cannot remove admins");
  assert.equal((await admin.POST(request("/api/organizations", owner.cookie, "POST", { action: "removeAdmin", organizationId: campusId, userId: newcomer.id }))).status, 200);
  assert.deepEqual((await (await admin.GET(request("/api/organizations", newcomer.cookie))).json()).organizations, []);
  assert.equal((await meOf(newcomer)).managesPrograms, false);
  assert.equal((await admin.POST(request("/api/organizations", owner.cookie, "POST", { action: "removeAdmin", organizationId: campusId, userId: newcomer.id }))).status, 404, "an admin can only be removed once");
  const reused = await adminInvite.POST(request("/api/organizations/admin-invite", first.cookie, "POST", { token: invited.invite }));
  assert.equal(reused.status, 410);
  assert.equal((await reused.json()).code, "used_invite");
  assert.equal((await meOf(first)).managesPrograms, false);
  const stale = await (await admin.POST(request("/api/organizations", owner.cookie, "POST", { action: "createAdminInvite", organizationId: campusId }))).json();
  sqlite.prepare("UPDATE organization_admin_invites SET expires_at = ? WHERE used_at IS NULL").run(now - 1);
  assert.equal((await (await adminInvite.POST(request("/api/organizations/admin-invite", first.cookie, "POST", { token: stale.invite }))).json()).code, "expired_invite");
  assert.equal((await (await adminInvite.GET(new Request(`${root}/api/organizations/admin-invite?token=${"x".repeat(32)}`))).json()).code, "invalid_invite");

  // When access ends, membership ends and the code stops working.
  assert.equal((await admin.POST(request("/api/organizations", owner.cookie, "POST", { action: "updateOrganization", organizationId: programId, seatLimit: 2, accessThrough: dateAfter(-1) }))).status, 200);
  assert.equal((await meOf(third)).membershipActive, false);
  assert.equal((await step4.GET(request("/api/step4-workbooks", third.cookie))).status, 403);
  const expired = await join.POST(request("/api/organizations/join", first.cookie, "POST", { code: added.code }));
  assert.equal((await expired.json()).code, "expired");
  // An account whose program ended can join another one.
  assert.equal((await join.POST(request("/api/organizations/join", third.cookie, "POST", { code: other.code }))).status, 200);
  assert.equal((await meOf(third)).organizationName, "Campus Recovery");

  // Deleting an account frees its seat.
  sqlite.exec("PRAGMA foreign_keys = ON");
  sqlite.prepare("DELETE FROM users WHERE id = ?").run(third.id);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM organization_members WHERE user_id = ?").get(third.id).count, 0);

  // Sign-in keeps working if the deploy has not created the program tables yet.
  for (const table of ["organization_admin_invites", "organization_admins", "organization_members", "organization_join_codes", "organizations"]) sqlite.exec(`DROP TABLE ${table}`);
  const legacy = await me.GET(request("/api/account/me", second.cookie));
  assert.equal(legacy.status, 200);
  assert.equal((await legacy.json()).membershipActive, false);
  console.log("Program join code checks passed.");
} finally {
  await server.close();
}
