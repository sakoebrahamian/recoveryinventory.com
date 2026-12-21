-- Group access for programs (treatment centers, sober living homes, campuses).
-- Program staff only ever see seat counts and join codes, never members or journal entries.
CREATE TABLE IF NOT EXISTS organizations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  seat_limit INTEGER NOT NULL CHECK (seat_limit > 0),
  access_ends_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS organization_join_codes (
  code TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  revoked_at INTEGER
);
CREATE INDEX IF NOT EXISTS organization_join_codes_org_idx ON organization_join_codes(organization_id);

-- One program per account. Deleting the account removes the row and frees the seat.
CREATE TABLE IF NOT EXISTS organization_members (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  joined_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS organization_members_org_idx ON organization_members(organization_id);

CREATE TABLE IF NOT EXISTS organization_admins (
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (organization_id, user_id)
);
CREATE INDEX IF NOT EXISTS organization_admins_user_idx ON organization_admins(user_id);

-- One-time links that make whoever opens them an admin of a program. Only a hash of each link is stored.
CREATE TABLE IF NOT EXISTS organization_admin_invites (
  token_hash TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER,
  used_by TEXT REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS organization_admin_invites_org_idx ON organization_admin_invites(organization_id);
