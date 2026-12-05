CREATE TABLE IF NOT EXISTS subscription_renewal_state (
  subscription_id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  renewal_at INTEGER,
  annual_usd_cents INTEGER,
  confirmed INTEGER NOT NULL,
  observed_at INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS subscription_renewal_state_date_idx
  ON subscription_renewal_state (renewal_at) WHERE annual_usd_cents IS NOT NULL;

CREATE INDEX IF NOT EXISTS subscription_renewal_state_user_idx
  ON subscription_renewal_state (user_id);

CREATE TABLE IF NOT EXISTS subscription_renewal_notices (
  subscription_id TEXT NOT NULL REFERENCES subscription_renewal_state(subscription_id) ON DELETE CASCADE,
  renewal_at INTEGER NOT NULL,
  emailed_at INTEGER,
  claimed_at INTEGER,
  PRIMARY KEY (subscription_id, renewal_at)
);

-- Earlier site records have a billing period end but lack the renewal flag.
-- The site's monthly plan cannot have more than 32 days left in a paid period.
-- Use conditional wording until the regular billing webhook confirms renewal.
INSERT OR IGNORE INTO subscription_renewal_state
  (subscription_id, user_id, renewal_at, annual_usd_cents, confirmed)
SELECT stripe_subscription_id, id, current_period_end, 2500, 0
FROM users
WHERE subscription_status = 'active'
  AND stripe_customer_id IS NOT NULL AND stripe_subscription_id IS NOT NULL
  AND current_period_end > unixepoch()
  AND current_period_end > updated_at + 32 * 86400;
