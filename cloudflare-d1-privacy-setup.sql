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

-- Only one checkout can be in progress for an account across Workers or devices.
-- The session ID remains on the consent. Never save a checkout URL or promo code.
CREATE TABLE IF NOT EXISTS subscription_checkout_attempts (
  user_id TEXT PRIMARY KEY NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  attempt_id TEXT UNIQUE NOT NULL,
  choice_hash TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  locked_until INTEGER NOT NULL
);

-- Carry over sessions opened just before this release. Their original promotion
-- cannot be verified, so they can expire without starting a second checkout.
INSERT OR IGNORE INTO subscription_checkout_attempts (user_id, attempt_id, choice_hash, started_at, locked_until)
SELECT user_id, id, 'legacy', accepted_at, 0 FROM subscription_renewal_consents
WHERE user_id IS NOT NULL AND checkout_session_id IS NOT NULL AND accepted_at > unixepoch() - 1920
ORDER BY accepted_at DESC;
