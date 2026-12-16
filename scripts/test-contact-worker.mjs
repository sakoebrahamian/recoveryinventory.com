import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { Miniflare } = createRequire(require.resolve("wrangler/package.json"))("miniflare");
const { build } = createRequire(require.resolve("vite/package.json"))("esbuild");
const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    loader: "ts",
    contents: `
      import { POST as submit, GET as checkAccount } from "./app/api/contact/route";
      import { POST as reply } from "./app/api/contact/reply/route";
      import { POST as updates } from "./app/api/contact/updates/route";
      import { GET as inbox } from "./app/api/contact/inbox/route";
      import { encryptJson } from "./lib/server-crypto";
      export default { async fetch(request) {
        const path = new URL(request.url).pathname;
        if (path === "/api/contact") return request.method === "GET" ? checkAccount(request) : submit(request);
        if (path === "/api/contact/reply") return reply(request);
        if (path === "/api/contact/inbox") return inbox(request);
        if (path === "/api/contact/updates") return updates(request);
        return Response.json({ token: await encryptJson({
          type: "contact-reply", topic: "support", email: "visitor@example.com", subject: "A previous question",
          language: "fa", detected: false, expiresAt: Date.now() + 86400000,
        }) });
      } };
    `,
  },
  bundle: true,
  write: false,
  format: "esm",
  plugins: [{
    name: "test-email-binding",
    setup(plugin) {
      plugin.onResolve({ filter: /^cloudflare:workers$/, namespace: "test" }, () => ({ path: "cloudflare:workers", external: true }));
      plugin.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: "bindings", namespace: "test" }));
      plugin.onLoad({ filter: /^bindings$/, namespace: "test" }, () => ({
        contents: `import { env as bindings } from "cloudflare:workers";
          export const env = {
            DB: bindings.DB, OPENAI_API_KEY: "test-openai-key", ANALYTICS_ADMIN_EMAIL: "owner@example.com",
            DATA_ENCRYPTION_KEY: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
            CONTACT_RATE_LIMITER: { async limit() { return {success: true}; } },
            EMAIL: { async send(message) {
              const result = await bindings.MOCK_EMAIL.fetch("https://mail.example.com/", { method: "POST", body: JSON.stringify(message) });
              if (!result.ok) throw new Error("Test delivery failure");
            } },
          };`,
      }));
    },
  }],
});

const notifications = [];
let upstreamRequests = 0;
let failMail = false;
let redirectTranslation = false;
const farsiMessage = "لطفاً راهنمایی کنید.";
const farsiReply = "این پاسخ به فارسی است.";
const runtime = new Miniflare({
  modules: true,
  cf: false,
  d1Databases: { DB: "contact-test" },
  script: bundle.outputFiles[0].text,
  serviceBindings: {
    MOCK_EMAIL: async (request) => {
      if (failMail) return Response.json({}, { status: 502 });
      notifications.push(await request.json());
      return Response.json({});
    },
  },
  outboundService: async (request) => {
    upstreamRequests++;
    assert.equal(request.url, "https://api.openai.com/v1/responses");
    assert.equal(request.headers.get("authorization"), "Bearer test-openai-key");
    const body = await request.json();
    assert.equal(body.store, false);
    assert.ok(!JSON.stringify(body).includes("visitor@example.com"));
    if (redirectTranslation) return Response.redirect("https://other.example.com/", 307);
    const input = JSON.parse(body.input);
    const output = input.target === "en"
      ? { sourceLanguage: "fa", subject: "Help with a journal", message: "Please help." }
      : { sourceLanguage: "en", subject: "", message: farsiReply };
    return Response.json({ status: "completed", output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text: JSON.stringify(output) }] }] });
  },
});

const origin = "https://recoveryinventory.com";
const endpoint = "/api/contact";
function fetchRoute(path, body, account) {
  return runtime.dispatchFetch(origin + path, {
    method: body ? "POST" : "GET",
    headers: {
      ...(body ? { "content-type": "application/json", origin } : {}),
      ...(account ? { cookie: "ri_session=session-" + account } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}
const request = { topic: "support", language: "fa", subject: "پرسش", message: farsiMessage };
const ownerTokenFromLastEmail = () => new URL(notifications.at(-1).text.match(/https:\/\/\S+/)[0]).hash.slice(1);
const draftReply = "Here is the answer.";

try {
  const db = await runtime.getD1Database("DB");
  for (const name of ["", "-email", "-password", "-contact", "-renewal-reminders"]) {
    const sql = readFileSync(`cloudflare-d1${name}-setup.sql`, "utf8");
    for (const statement of sql.split(";").map((value) => value.trim()).filter(Boolean)) {
      await db.prepare(statement).run();
    }
  }
  const now = Math.floor(Date.now() / 1000);
  for (const account of ["owner", "member", "other"]) {
    await db.prepare("INSERT INTO users (id, alias, recovery_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)")
      .bind(account, account, "recovery-" + account, now, now).run();
    const hash = createHash("sha256").update("session-" + account).digest("base64url");
    await db.prepare("INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
      .bind(hash, account, now + 3600, now).run();
  }
  await db.prepare("INSERT INTO email_accounts (user_id, email, verified_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?)")
    .bind("owner", "owner@example.com", now, now, now).run();

  assert.deepEqual(await (await fetchRoute(endpoint, undefined, "member")).json(), { signedIn: true });
  assert.equal((await fetchRoute(endpoint, { ...request, replyMethod: "member" })).status, 401);
  assert.deepEqual(await (await fetchRoute(endpoint, { ...request, replyMethod: "member" }, "member")).json(), { ok: true });
  assert.equal(notifications.at(-1).to, "support@recoveryinventory.com");
  assert.ok(notifications.at(-1).text.includes("English translation"));
  const memberToken = ownerTokenFromLastEmail();
  const pending = await (await fetchRoute(endpoint + "/inbox", undefined, "member")).json();
  assert.equal(pending.items.length, 1);
  assert.equal(pending.items[0].replied, false);
  const memberThread = pending.items[0].id;
  assert.equal((await fetchRoute(endpoint + "/inbox?thread=" + memberThread, undefined, "other")).status, 404);
  assert.equal((await fetchRoute(endpoint + "/inbox?thread=" + memberThread)).status, 401);
  assert.equal((await fetchRoute(endpoint + "/reply", { token: memberToken }, "member")).status, 403);
  const details = await (await fetchRoute(endpoint + "/reply", { token: memberToken }, "owner")).json();
  assert.equal(details.original, farsiMessage);
  assert.equal(details.translation.message, "Please help.");
  assert.equal(details.email, null);

  const beforeRedirect = upstreamRequests;
  redirectTranslation = true;
  const blocked = await fetchRoute(endpoint + "/reply", { token: memberToken, message: draftReply }, "owner");
  assert.equal(blocked.status, 502);
  assert.equal((await blocked.json()).error, "translation");
  assert.equal(upstreamRequests, beforeRedirect + 1);
  redirectTranslation = false;
  assert.deepEqual(await (await fetchRoute(endpoint + "/reply", { token: memberToken, message: draftReply }, "owner")).json(), { ok: true, reply: farsiReply });
  const unread = async (account) => (await (await fetchRoute(endpoint + "/inbox?unread=1", undefined, account)).json()).unread;
  assert.equal(await unread("member"), 1);
  assert.equal((await (await fetchRoute(endpoint + "/inbox", undefined, "member")).json()).items[0].unread, true);
  assert.equal(await unread("other"), 0);
  assert.equal((await fetchRoute(endpoint + "/inbox?unread=1")).status, 401);
  const inbox = await (await fetchRoute(endpoint + "/inbox?thread=" + memberThread, undefined, "member")).json();
  assert.deepEqual(inbox.replies, [farsiReply]);
  assert.equal(await unread("member"), 0);
  assert.equal((await (await fetchRoute(endpoint + "/inbox", undefined, "member")).json()).items[0].unread, false);
  // A member without verified email gets no email; the inbox notice is enough.
  assert.equal(notifications.length, 1);
  assert.equal((await fetchRoute(endpoint + "/reply", { token: memberToken, message: draftReply }, "owner")).status, 200);
  assert.equal(await unread("member"), 1);
  await fetchRoute(endpoint + "/inbox?thread=" + memberThread, undefined, "member");
  assert.equal(await unread("member"), 0);

  // Members with verified email also get a short notice that leaves out the reply.
  await db.prepare("INSERT INTO email_accounts (user_id, email, verified_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?)")
    .bind("other", "other@example.com", now, now, now).run();
  await db.prepare("UPDATE users SET preferred_language = 'fa' WHERE id = 'other'").run();
  assert.equal((await fetchRoute(endpoint, { ...request, replyMethod: "member" }, "other")).status, 200);
  const otherToken = ownerTokenFromLastEmail();
  assert.equal((await fetchRoute(endpoint + "/reply", { token: otherToken, message: draftReply }, "owner")).status, 200);
  const notice = notifications.at(-1);
  assert.equal(notice.to, "other@example.com");
  assert.equal(notice.subject, "پاسخ تازه در صندوق پیام Recovery Inventory");
  assert.ok(notice.text.includes("https://recoveryinventory.com/app/inbox?lang=fa"));
  assert.ok(!notice.text.includes(farsiReply) && !notice.text.includes(request.subject));
  assert.equal(await unread("other"), 1);
  assert.equal(await unread("member"), 0);
  const noticesBefore = notifications.length;
  failMail = true;
  assert.equal((await fetchRoute(endpoint + "/reply", { token: otherToken, message: draftReply }, "owner")).status, 200);
  failMail = false;
  assert.equal(notifications.length, noticesBefore);
  assert.equal(await unread("other"), 1);

  const guest = await (await fetchRoute(endpoint, { ...request, topic: "info", replyMethod: "anonymous" })).json();
  assert.match(guest.visitorToken, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(notifications.at(-1).to, "info@recoveryinventory.com");
  assert.ok(notifications.at(-1).text.includes("Anonymous visitor"));
  assert.ok(!notifications.at(-1).text.includes(guest.visitorToken));
  const guestOwnerToken = ownerTokenFromLastEmail();
  assert.equal((await fetchRoute(endpoint + "/updates", { token: memberThread })).status, 404);
  assert.equal((await fetchRoute(endpoint + "/reply", { token: guestOwnerToken, message: draftReply }, "owner")).status, 200);
  const guestThread = await (await fetchRoute(endpoint + "/updates", { token: guest.visitorToken })).json();
  assert.deepEqual(guestThread, { topic: "info", subject: request.subject, message: farsiMessage, replies: [farsiReply] });

  assert.equal((await fetchRoute(endpoint, { ...request, email: "visitor@example.com" })).status, 200);
  const emailOwnerToken = ownerTokenFromLastEmail();
  assert.equal((await fetchRoute(endpoint + "/reply", { token: emailOwnerToken, message: draftReply }, "owner")).status, 200);
  assert.equal(notifications.at(-1).to, "visitor@example.com");
  assert.equal(notifications.at(-1).text, farsiReply);

  const { token: oldToken } = await (await fetchRoute("/legacy-test-ticket")).json();
  const old = await (await fetchRoute(endpoint + "/reply", { token: oldToken }, "owner")).json();
  assert.equal(old.original, null);
  const restored = await (await fetchRoute(endpoint + "/reply", { token: oldToken, restoreOriginal: farsiMessage }, "owner")).json();
  assert.equal(restored.original, farsiMessage);
  assert.equal(restored.translation.message, "Please help.");

  failMail = true;
  assert.equal((await fetchRoute(endpoint, { ...request, replyMethod: "member" }, "member")).status, 502);
  const afterFailure = await (await fetchRoute(endpoint + "/inbox", undefined, "member")).json();
  assert.equal(afterFailure.items.length, 1);
  const stored = await db.prepare("SELECT encrypted_payload FROM contact_threads WHERE id = ?").bind(memberThread).first("encrypted_payload");
  assert.ok(typeof stored === "string" && !stored.includes(farsiMessage));
  await db.prepare("UPDATE contact_threads SET expires_at = ?").bind(0).run();
  assert.equal((await fetchRoute(endpoint + "/updates", { token: guest.visitorToken })).status, 404);
  assert.equal((await fetchRoute(endpoint + "/inbox?thread=" + memberThread, undefined, "member")).status, 404);
  console.log("Contact checks passed in the Cloudflare Worker runtime with D1 and simulated mail and translation.");
} finally {
  await runtime.dispose();
}
