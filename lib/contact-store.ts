import { env } from "cloudflare:workers";
import type { z } from "zod";
import type { ContactInboxItem, ContactMessageView, ContactTranslation } from "./contact";
import { contactThreadSchema } from "./contact-server";
import { decryptJson, encryptJson, sha256 } from "./server-crypto";

type ContactThread = z.infer<typeof contactThreadSchema>;
type ThreadRow = { id: string; encrypted_payload: string; created_at: number };

export async function saveContactThread(input: {
  id: string;
  memberId: string | null;
  visitorToken: string | null;
  createdAt: number;
  expiresAt: number;
  thread: ContactThread;
}) {
  const { id, memberId, visitorToken, createdAt, expiresAt, thread } = input;
  const visitorKey = visitorToken ? await sha256(visitorToken) : null;
  const encrypted = await encryptJson(thread);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM contact_threads WHERE expires_at <= ?").bind(Date.now()),
    env.DB.prepare(`INSERT OR IGNORE INTO contact_threads
      (id, member_id, visitor_key, encrypted_payload, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)`)
      .bind(id, memberId, visitorKey, encrypted, createdAt, expiresAt),
  ]);
}

export async function readContactThread(id: string) {
  const row = await env.DB.prepare("SELECT encrypted_payload FROM contact_threads WHERE id = ? AND expires_at > ?")
    .bind(id, Date.now()).first<string>("encrypted_payload");
  return row ? contactThreadSchema.parse(await decryptJson<unknown>(row)) : null;
}

export async function saveContactTranslation(id: string, thread: ContactThread, translation: ContactTranslation) {
  const result = await env.DB.prepare("UPDATE contact_threads SET encrypted_payload = ? WHERE id = ? AND expires_at > ?")
    .bind(await encryptJson({ ...thread, translation }), id, Date.now()).run();
  return result.meta.changes === 1;
}

export async function removeContactThread(id: string) {
  await env.DB.prepare("DELETE FROM contact_threads WHERE id = ?").bind(id).run();
}

export async function saveContactReply(id: string, message: string) {
  const saved = await env.DB.prepare(`INSERT INTO contact_replies (thread_id, encrypted_payload)
    SELECT id, ? FROM contact_threads WHERE id = ? AND expires_at > ?`)
    .bind(await encryptJson({ message }), id, Date.now()).run();
  return saved.meta.changes === 1;
}

export async function readContactReplies(id: string) {
  const { results } = await env.DB.prepare("SELECT encrypted_payload FROM contact_replies WHERE thread_id = ? ORDER BY id")
    .bind(id).all<{ encrypted_payload: string }>();
  return Promise.all(results.map(async (row) => (await decryptJson<{ message: string }>(row.encrypted_payload)).message));
}

async function messageView(row: ThreadRow | null): Promise<ContactMessageView | null> {
  if (!row) return null;
  const { topic, subject, message } = contactThreadSchema.parse(await decryptJson<unknown>(row.encrypted_payload));
  return { topic, subject, message, replies: await readContactReplies(row.id) };
}

export async function getVisitorThread(token: string) {
  const row = await env.DB.prepare("SELECT id, encrypted_payload, created_at FROM contact_threads WHERE visitor_key = ? AND expires_at > ?")
    .bind(await sha256(token), Date.now()).first<ThreadRow>();
  return messageView(row);
}

export async function getMemberThread(accountId: string, threadId: string) {
  const row = await env.DB.prepare("SELECT id, encrypted_payload, created_at FROM contact_threads WHERE id = ? AND member_id = ? AND expires_at > ?")
    .bind(threadId, accountId, Date.now()).first<ThreadRow>();
  return messageView(row);
}

// A reply is new until the member opens its thread in the member inbox.
const unreadReply = "EXISTS (SELECT 1 FROM contact_replies r WHERE r.thread_id = t.id AND r.id > COALESCE(s.last_seen_reply, 0))";

export async function countUnreadThreads(accountId: string) {
  const count = await env.DB.prepare(`SELECT COUNT(*) AS count FROM contact_threads t
    LEFT JOIN contact_thread_reads s ON s.thread_id = t.id
    WHERE t.member_id = ? AND t.expires_at > ? AND ${unreadReply}`)
    .bind(accountId, Date.now()).first<number>("count");
  return count ?? 0;
}

export async function markThreadRead(accountId: string, threadId: string) {
  await env.DB.prepare(`INSERT INTO contact_thread_reads (thread_id, last_seen_reply)
    SELECT r.thread_id, MAX(r.id) FROM contact_replies r JOIN contact_threads t ON t.id = r.thread_id
    WHERE r.thread_id = ? AND t.member_id = ? GROUP BY r.thread_id
    ON CONFLICT (thread_id) DO UPDATE SET last_seen_reply = MAX(last_seen_reply, excluded.last_seen_reply)`)
    .bind(threadId, accountId).run();
}

/** The verified address and language for telling a member a reply is waiting, if they have one. */
export async function replyNoticeRecipient(threadId: string) {
  return env.DB.prepare(`SELECT ea.email, u.preferred_language AS language FROM contact_threads t
    JOIN users u ON u.id = t.member_id
    JOIN email_accounts ea ON ea.user_id = u.id AND ea.verified_at > 0
    WHERE t.id = ? AND t.expires_at > ?`)
    .bind(threadId, Date.now()).first<{ email: string; language: string }>();
}

export async function listMemberThreads(accountId: string, cursor: string | null) {
  const now = Date.now();
  const before = cursor?.match(/^(\d{13})\.([A-Za-z0-9_-]{43})$/);
  const beforeTime = before ? Number(before[1]) : now + 1;
  const { results } = await env.DB.prepare(`SELECT t.id, t.encrypted_payload, t.created_at,
    EXISTS (SELECT 1 FROM contact_replies r WHERE r.thread_id = t.id) AS replied,
    ${unreadReply} AS unread
    FROM contact_threads t LEFT JOIN contact_thread_reads s ON s.thread_id = t.id
    WHERE t.member_id = ? AND t.expires_at > ?
    AND (t.created_at < ? OR (t.created_at = ? AND t.id < ?))
    ORDER BY t.created_at DESC, t.id DESC LIMIT 21`)
    .bind(accountId, now, beforeTime, beforeTime, before?.[2] ?? "").all<ThreadRow & { replied: number; unread: number }>();
  const items: ContactInboxItem[] = await Promise.all(results.slice(0, 20).map(async (row) => ({
    id: row.id,
    subject: (await decryptJson<ContactThread>(row.encrypted_payload)).subject,
    createdAt: row.created_at,
    replied: Boolean(row.replied),
    unread: Boolean(row.unread),
  })));
  const last = items.at(-1);
  return { items, nextCursor: results.length > items.length && last ? `${last.createdAt}.${last.id}` : null };
}
