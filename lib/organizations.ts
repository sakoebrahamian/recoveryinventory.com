import { env } from "cloudflare:workers";
import { formatJoinCode, JOIN_CODE_ALPHABET, JOIN_CODE_LENGTH, normalizeAdminInvite, normalizeJoinCode } from "./program-codes";
import { randomToken, sha256 } from "./server-crypto";

export { formatJoinCode, JOIN_CODE_ALPHABET, JOIN_CODE_LENGTH, normalizeJoinCode };

/** Program (group) access. Staff of a program see seat counts and join codes only, never members or entries. */

export const MAX_SEAT_LIMIT = 10000;
export const MAX_PROGRAM_NAME = 120;

export type OrganizationAccess = { organizationId: string; name: string; accessEndsAt: number };
export type JoinError = "invalid_code" | "expired" | "full" | "other_program";
export type JoinResult = { ok: true; name: string; accessEndsAt: number } | { ok: false; error: JoinError };
export type ManagedOrganization = {
  id: string;
  name: string;
  seatLimit: number;
  seatsUsed: number;
  accessEndsAt: number;
  codes: string[];
  /** The program's admins, by username or email. Only the site owner gets this list. */
  admins?: { id: string; label: string }[];
};

export function newJoinCode(): string {
  const limit = JOIN_CODE_ALPHABET.length * Math.floor(256 / JOIN_CODE_ALPHABET.length);
  let code = "";
  while (code.length < JOIN_CODE_LENGTH) {
    const bytes = new Uint8Array(JOIN_CODE_LENGTH * 2);
    crypto.getRandomValues(bytes);
    for (const byte of bytes) {
      // Skip the top bytes so every character is equally likely.
      if (byte < limit) code += JOIN_CODE_ALPHABET[byte % JOIN_CODE_ALPHABET.length];
      if (code.length === JOIN_CODE_LENGTH) break;
    }
  }
  return code;
}

/** A program's last day of access, typed as YYYY-MM-DD, ends at the start of the next day (UTC). */
export function accessEndFromDate(value: unknown): number | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const start = Date.UTC(year, month - 1, day);
  const parsed = new Date(start);
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) return null;
  return start / 1000 + 86400;
}

export function validSeatLimit(value: unknown): number | null {
  const seats = typeof value === "string" ? Number(value) : value;
  return typeof seats === "number" && Number.isInteger(seats) && seats > 0 && seats <= MAX_SEAT_LIMIT ? seats : null;
}

export function validProgramName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.normalize("NFKC").replace(/\s+/g, " ").trim();
  return name && Array.from(name).length <= MAX_PROGRAM_NAME ? name : null;
}

function missingProgramTables(error: unknown): boolean {
  return error instanceof Error && /no such table: organization/i.test(error.message);
}

/** The program that gives this account access, if any. Before the tables exist, nobody has program access. */
export async function organizationAccess(userId: string): Promise<OrganizationAccess | null> {
  try {
    const row = await env.DB.prepare(
      `SELECT o.id, o.name, o.access_ends_at
       FROM organization_members m JOIN organizations o ON o.id = m.organization_id
       WHERE m.user_id = ? LIMIT 1`,
    ).bind(userId).first<{ id: string; name: string; access_ends_at: number }>();
    return row ? { organizationId: row.id, name: row.name, accessEndsAt: Number(row.access_ends_at) } : null;
  } catch (error) {
    if (missingProgramTables(error)) return null;
    throw error;
  }
}

export async function joinOrganization(userId: string, rawCode: unknown, now: number): Promise<JoinResult> {
  const code = normalizeJoinCode(rawCode);
  if (!code) return { ok: false, error: "invalid_code" };
  const target = await env.DB.prepare(
    `SELECT o.id, o.name, o.access_ends_at
     FROM organization_join_codes c JOIN organizations o ON o.id = c.organization_id
     WHERE c.code = ? AND c.revoked_at IS NULL LIMIT 1`,
  ).bind(code).first<{ id: string; name: string; access_ends_at: number }>();
  if (!target) return { ok: false, error: "invalid_code" };
  const accessEndsAt = Number(target.access_ends_at);
  if (accessEndsAt <= now) return { ok: false, error: "expired" };

  const current = await organizationAccess(userId);
  if (current?.organizationId === target.id) return { ok: true, name: target.name, accessEndsAt };
  if (current && current.accessEndsAt > now) return { ok: false, error: "other_program" };
  // A program whose access has ended no longer holds this account.
  if (current) await env.DB.prepare("DELETE FROM organization_members WHERE user_id = ?").bind(userId).run();

  // One statement, so two people cannot take the last seat at the same time.
  const inserted = await env.DB.prepare(
    `INSERT INTO organization_members (user_id, organization_id, joined_at)
     SELECT ?1, ?2, ?3
     WHERE (SELECT COUNT(*) FROM organization_members WHERE organization_id = ?2)
         < (SELECT seat_limit FROM organizations WHERE id = ?2)`,
  ).bind(userId, target.id, now).run();
  if (!inserted.meta.changes) return { ok: false, error: "full" };
  return { ok: true, name: target.name, accessEndsAt };
}

export async function leaveOrganization(userId: string): Promise<boolean> {
  const result = await env.DB.prepare("DELETE FROM organization_members WHERE user_id = ?").bind(userId).run();
  return Boolean(result.meta.changes);
}

/** Programs this account may manage: its own as a program admin, or every program for the site owner. */
export async function managedOrganizations(userId: string, owner: boolean): Promise<ManagedOrganization[]> {
  const scope = `(?1 = 1 OR EXISTS (SELECT 1 FROM organization_admins a WHERE a.organization_id = o.id AND a.user_id = ?2))`;
  const [programs, codes, admins] = await Promise.all([
    env.DB.prepare(
      `SELECT o.id, o.name, o.seat_limit, o.access_ends_at,
         (SELECT COUNT(*) FROM organization_members m WHERE m.organization_id = o.id) AS seats_used
       FROM organizations o WHERE ${scope} ORDER BY o.name COLLATE NOCASE`,
    ).bind(owner ? 1 : 0, userId).all<{ id: string; name: string; seat_limit: number; access_ends_at: number; seats_used: number }>(),
    env.DB.prepare(
      `SELECT c.organization_id, c.code
       FROM organization_join_codes c JOIN organizations o ON o.id = c.organization_id
       WHERE c.revoked_at IS NULL AND ${scope} ORDER BY c.created_at`,
    ).bind(owner ? 1 : 0, userId).all<{ organization_id: string; code: string }>(),
    owner
      ? env.DB.prepare(
        `SELECT a.organization_id, a.user_id,
           COALESCE((SELECT p.username FROM password_accounts p WHERE p.user_id = a.user_id LIMIT 1),
                    (SELECT e.email FROM email_accounts e WHERE e.user_id = a.user_id LIMIT 1)) AS label
         FROM organization_admins a ORDER BY a.created_at`,
      ).all<{ organization_id: string; user_id: string; label: string | null }>()
      : Promise.resolve(null),
  ]);
  return programs.results.map((row) => ({
    id: row.id,
    name: row.name,
    seatLimit: Number(row.seat_limit),
    seatsUsed: Number(row.seats_used),
    accessEndsAt: Number(row.access_ends_at),
    codes: codes.results.filter((code) => code.organization_id === row.id).map((code) => formatJoinCode(code.code)),
    ...(admins ? { admins: admins.results.filter((admin) => admin.organization_id === row.id).map((admin) => ({ id: admin.user_id, label: admin.label ?? "" })) } : {}),
  }));
}

export async function canManageOrganization(userId: string, owner: boolean, organizationId: unknown): Promise<boolean> {
  if (typeof organizationId !== "string" || !organizationId) return false;
  const row = await env.DB.prepare(
    `SELECT 1 AS allowed FROM organizations o
     WHERE o.id = ?3 AND (?1 = 1 OR EXISTS (SELECT 1 FROM organization_admins a WHERE a.organization_id = o.id AND a.user_id = ?2))`,
  ).bind(owner ? 1 : 0, userId, organizationId).first<{ allowed: number }>();
  return Boolean(row);
}

export async function addJoinCode(organizationId: string, now: number): Promise<string> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const code = newJoinCode();
    try {
      await env.DB.prepare("INSERT INTO organization_join_codes (code, organization_id, created_at) VALUES (?, ?, ?)")
        .bind(code, organizationId, now).run();
      return formatJoinCode(code);
    } catch (error) {
      if (!(error instanceof Error && /UNIQUE|PRIMARY KEY/i.test(error.message))) throw error;
    }
  }
  throw new Error("A new program code could not be created.");
}

export async function revokeJoinCode(organizationId: string, rawCode: unknown, now: number): Promise<boolean> {
  const code = normalizeJoinCode(rawCode);
  if (!code) return false;
  const result = await env.DB.prepare(
    "UPDATE organization_join_codes SET revoked_at = ? WHERE code = ? AND organization_id = ? AND revoked_at IS NULL",
  ).bind(now, code, organizationId).run();
  return Boolean(result.meta.changes);
}

/** Finds the account a program admin signs in with, by username or verified email. */
export async function accountForAdmin(identifier: unknown): Promise<string | null> {
  if (typeof identifier !== "string" || !identifier.trim()) return null;
  const value = identifier.normalize("NFKC").trim().toLocaleLowerCase("en-US");
  const row = value.includes("@")
    ? await env.DB.prepare("SELECT user_id FROM email_accounts WHERE lower(email) = ? LIMIT 1").bind(value).first<{ user_id: string }>()
    : await env.DB.prepare("SELECT user_id FROM password_accounts WHERE username = ? LIMIT 1").bind(value).first<{ user_id: string }>();
  return row?.user_id ?? null;
}

export async function createOrganization(
  program: { name: string; seatLimit: number; accessEndsAt: number; adminUserId: string | null },
  now: number,
): Promise<{ id: string; code: string }> {
  const id = crypto.randomUUID();
  const code = newJoinCode();
  const statements = [
    env.DB.prepare(
      "INSERT INTO organizations (id, name, seat_limit, access_ends_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
    ).bind(id, program.name, program.seatLimit, program.accessEndsAt, now, now),
    env.DB.prepare("INSERT INTO organization_join_codes (code, organization_id, created_at) VALUES (?, ?, ?)").bind(code, id, now),
  ];
  if (program.adminUserId) {
    statements.push(env.DB.prepare("INSERT INTO organization_admins (organization_id, user_id, created_at) VALUES (?, ?, ?)")
      .bind(id, program.adminUserId, now));
  }
  await env.DB.batch(statements);
  return { id, code: formatJoinCode(code) };
}

export async function updateOrganization(
  organizationId: string,
  changes: { seatLimit: number; accessEndsAt: number; adminUserId: string | null },
  now: number,
): Promise<boolean> {
  const statements = [
    env.DB.prepare("UPDATE organizations SET seat_limit = ?, access_ends_at = ?, updated_at = ? WHERE id = ?")
      .bind(changes.seatLimit, changes.accessEndsAt, now, organizationId),
  ];
  if (changes.adminUserId) {
    statements.push(env.DB.prepare(
      "INSERT OR IGNORE INTO organization_admins (organization_id, user_id, created_at) VALUES (?, ?, ?)",
    ).bind(organizationId, changes.adminUserId, now));
  }
  const [result] = await env.DB.batch(statements);
  return Boolean(result.meta.changes);
}

export const ADMIN_INVITE_DAYS = 14;
export type AdminInviteError = "invalid_invite" | "used_invite" | "expired_invite";

/** Makes a one-time admin invite link for a program. Only its hash is stored. */
export async function createAdminInvite(organizationId: string, now: number): Promise<string> {
  const token = randomToken(24);
  await env.DB.prepare(
    "INSERT INTO organization_admin_invites (token_hash, organization_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
  ).bind(await sha256("admin-invite:" + token), organizationId, now, now + ADMIN_INVITE_DAYS * 86400).run();
  return token;
}

async function findAdminInvite(token: unknown) {
  const valid = normalizeAdminInvite(token);
  if (!valid) return null;
  const hash = await sha256("admin-invite:" + valid);
  const row = await env.DB.prepare(
    `SELECT i.token_hash, i.organization_id, i.expires_at, i.used_at, o.name
     FROM organization_admin_invites i JOIN organizations o ON o.id = i.organization_id WHERE i.token_hash = ?`,
  ).bind(hash).first<{ token_hash: string; organization_id: string; expires_at: number; used_at: number | null; name: string }>();
  return row ?? null;
}

/** The program an invite is for, so the page can name it before anyone accepts. */
export async function adminInviteProgram(token: unknown, now: number): Promise<{ ok: true; name: string } | { ok: false; error: AdminInviteError }> {
  const invite = await findAdminInvite(token);
  if (!invite) return { ok: false, error: "invalid_invite" };
  if (invite.used_at) return { ok: false, error: "used_invite" };
  if (Number(invite.expires_at) <= now) return { ok: false, error: "expired_invite" };
  return { ok: true, name: invite.name };
}

/** Uses an invite once: the account becomes an admin of the program. */
export async function acceptAdminInvite(token: unknown, userId: string, now: number): Promise<{ ok: true; name: string } | { ok: false; error: AdminInviteError }> {
  const invite = await findAdminInvite(token);
  if (!invite) return { ok: false, error: "invalid_invite" };
  const claimed = await env.DB.prepare(
    "UPDATE organization_admin_invites SET used_at = ?, used_by = ? WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?",
  ).bind(now, userId, invite.token_hash, now).run();
  if (!claimed.meta.changes) return { ok: false, error: invite.used_at ? "used_invite" : "expired_invite" };
  await env.DB.prepare("INSERT OR IGNORE INTO organization_admins (organization_id, user_id, created_at) VALUES (?, ?, ?)")
    .bind(invite.organization_id, userId, now).run();
  return { ok: true, name: invite.name };
}

/** Whether this account manages at least one program, so the workspace can show a link to it. */
export async function managesPrograms(userId: string): Promise<boolean> {
  try {
    return Boolean(await env.DB.prepare("SELECT 1 AS yes FROM organization_admins WHERE user_id = ? LIMIT 1").bind(userId).first());
  } catch (error) {
    if (error instanceof Error && /no such table/i.test(error.message)) return false;
    throw error;
  }
}

/** Removes an admin from a program. Their own account and journal are untouched. */
export async function removeAdmin(organizationId: unknown, userId: unknown): Promise<boolean> {
  if (typeof organizationId !== "string" || typeof userId !== "string" || !organizationId || !userId) return false;
  const result = await env.DB.prepare("DELETE FROM organization_admins WHERE organization_id = ? AND user_id = ?").bind(organizationId, userId).run();
  return Boolean(result.meta.changes);
}
