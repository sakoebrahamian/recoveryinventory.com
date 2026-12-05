CREATE TABLE IF NOT EXISTS account_terms_acceptances (
  user_id TEXT NOT NULL,
  terms_version TEXT NOT NULL,
  language TEXT NOT NULL,
  accepted_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, terms_version),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
