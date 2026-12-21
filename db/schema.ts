import { sql } from "drizzle-orm";
import { check, index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    alias: text("alias").notNull(),
    recoveryHash: text("recovery_hash").notNull(),
    stripeCustomerId: text("stripe_customer_id"),
    stripeSubscriptionId: text("stripe_subscription_id"),
    subscriptionStatus: text("subscription_status").notNull().default("inactive"),
    currentPeriodEnd: integer("current_period_end"),
    preferredLanguage: text("preferred_language").notNull().default("en"),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("users_recovery_hash_idx").on(table.recoveryHash),
    uniqueIndex("users_stripe_customer_idx").on(table.stripeCustomerId),
  ],
);

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    expiresAt: integer("expires_at").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [index("sessions_user_idx").on(table.userId), index("sessions_expiry_idx").on(table.expiresAt)],
);

export const emailAccounts = sqliteTable(
  "email_accounts",
  {
    userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    verifiedAt: integer("verified_at").notNull(),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [uniqueIndex("email_accounts_email_idx").on(table.email)],
);

export const passwordAccounts = sqliteTable(
  "password_accounts",
  {
    userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
    username: text("username").notNull(),
    usernameDisplay: text("username_display").notNull(),
    passwordHash: text("password_hash").notNull(),
    failedAttempts: integer("failed_attempts").notNull().default(0),
    lastFailedAt: integer("last_failed_at"),
    lockedUntil: integer("locked_until"),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [uniqueIndex("password_accounts_username_idx").on(table.username)],
);

export const emailChallenges = sqliteTable(
  "email_challenges",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    codeHash: text("code_hash").notNull(),
    purpose: text("purpose").notNull(),
    userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
    alias: text("alias"),
    preferredLanguage: text("preferred_language").notNull().default("en"),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: integer("expires_at").notNull(),
    consumedAt: integer("consumed_at"),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    index("email_challenges_email_created_idx").on(table.email, table.createdAt),
    index("email_challenges_expiry_idx").on(table.expiresAt),
    index("email_challenges_user_idx").on(table.userId),
  ],
);

export const inventories = sqliteTable(
  "inventories",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    entryDate: text("entry_date").notNull(),
    encryptedPayload: text("encrypted_payload").notNull(),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("inventories_user_type_date_idx").on(table.userId, table.type, table.entryDate),
    index("inventories_user_date_idx").on(table.userId, table.entryDate),
  ],
);

export const step4Workbooks = sqliteTable(
  "step4_workbooks",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    encryptedPayload: text("encrypted_payload").notNull(),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [index("step4_workbooks_user_updated_idx").on(table.userId, table.updatedAt)],
);

export const reflectionJournals = sqliteTable(
  "reflection_journals",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    entryDate: text("entry_date").notNull(),
    encryptedPayload: text("encrypted_payload").notNull(),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.kind, table.entryDate] }),
    check("reflection_journals_kind", sql`${table.kind} IN ('step67', 'step89', 'step11')`),
  ],
);

/** Journals added after reflection_journals: Steps 1, 2, 3, 5 and 12. */
export const stepJournals = sqliteTable(
  "step_journals",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    entryDate: text("entry_date").notNull(),
    encryptedPayload: text("encrypted_payload").notNull(),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.kind, table.entryDate] }),
    check("step_journals_kind", sql`${table.kind} IN ('step1', 'step2', 'step3', 'step5', 'step12')`),
  ],
);

export const billingEvents = sqliteTable("billing_events", {
  id: text("id").primaryKey(),
  eventType: text("event_type").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const siteAnalyticsDaily = sqliteTable(
  "site_analytics_daily",
  {
    day: text("day").notNull(),
    metric: text("metric").notNull(),
    label: text("label").notNull(),
    count: integer("count").notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.day, table.metric, table.label] })],
);

export const siteAnalyticsRecent = sqliteTable(
  "site_analytics_recent",
  {
    recordedAt: integer("recorded_at").notNull(),
    metric: text("metric").notNull(),
    label: text("label").notNull(),
    count: integer("count").notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.recordedAt, table.metric, table.label] })],
);

export const organizations = sqliteTable(
  "organizations",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    seatLimit: integer("seat_limit").notNull(),
    accessEndsAt: integer("access_ends_at").notNull(),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [check("organizations_seat_limit", sql`${table.seatLimit} > 0`)],
);

export const organizationJoinCodes = sqliteTable(
  "organization_join_codes",
  {
    code: text("code").primaryKey(),
    organizationId: text("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    createdAt: integer("created_at").notNull(),
    revokedAt: integer("revoked_at"),
  },
  (table) => [index("organization_join_codes_org_idx").on(table.organizationId)],
);

export const organizationMembers = sqliteTable(
  "organization_members",
  {
    userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
    organizationId: text("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    joinedAt: integer("joined_at").notNull(),
  },
  (table) => [index("organization_members_org_idx").on(table.organizationId)],
);

export const organizationAdmins = sqliteTable(
  "organization_admins",
  {
    organizationId: text("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.organizationId, table.userId] }),
    index("organization_admins_user_idx").on(table.userId),
  ],
);

export const organizationAdminInvites = sqliteTable(
  "organization_admin_invites",
  {
    tokenHash: text("token_hash").primaryKey(),
    organizationId: text("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    createdAt: integer("created_at").notNull(),
    expiresAt: integer("expires_at").notNull(),
    usedAt: integer("used_at"),
    usedBy: text("used_by").references(() => users.id, { onDelete: "set null" }),
  },
  (table) => [index("organization_admin_invites_org_idx").on(table.organizationId)],
);

export const siteAnalyticsCollection = sqliteTable("site_analytics_collection", {
  id: integer("id").primaryKey(),
  recentStartedAt: integer("recent_started_at").notNull(),
});
