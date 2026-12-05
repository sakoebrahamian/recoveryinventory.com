CREATE TABLE IF NOT EXISTS account_deletion_requests (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  requested_at INTEGER NOT NULL,
  completed_at INTEGER
);

CREATE TRIGGER IF NOT EXISTS complete_account_deletion_request
BEFORE DELETE ON users
BEGIN
  UPDATE account_deletion_requests
  SET completed_at = unixepoch(), user_id = NULL
  WHERE user_id = OLD.id AND completed_at IS NULL;
END;

CREATE TABLE IF NOT EXISTS subscription_renewal_consents (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  checkout_session_id TEXT UNIQUE,
  version TEXT NOT NULL,
  plan TEXT NOT NULL CHECK (plan IN ('yearly', 'monthly')),
  usd_cents INTEGER NOT NULL,
  language TEXT NOT NULL,
  accepted_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS subscription_renewal_consents_user_idx
  ON subscription_renewal_consents (user_id);
