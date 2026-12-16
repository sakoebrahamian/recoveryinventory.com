CREATE TABLE IF NOT EXISTS contact_threads (
  id TEXT PRIMARY KEY NOT NULL,
  member_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  visitor_key TEXT UNIQUE,
  encrypted_payload TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  CHECK (member_id IS NULL OR visitor_key IS NULL)
);

CREATE INDEX IF NOT EXISTS contact_threads_expiry_idx ON contact_threads (expires_at);
CREATE INDEX IF NOT EXISTS contact_threads_member_idx ON contact_threads (member_id, created_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS contact_replies (
  id INTEGER PRIMARY KEY,
  thread_id TEXT NOT NULL REFERENCES contact_threads(id) ON DELETE CASCADE,
  encrypted_payload TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS contact_replies_thread_idx ON contact_replies (thread_id, id);

-- The newest reply a member has opened in each thread. Replies after it show as new.
CREATE TABLE IF NOT EXISTS contact_thread_reads (
  thread_id TEXT PRIMARY KEY NOT NULL REFERENCES contact_threads(id) ON DELETE CASCADE,
  last_seen_reply INTEGER NOT NULL
);
