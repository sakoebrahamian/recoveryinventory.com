import { signupZone, freeAccountWindow } from "./free-account";
import { env } from "cloudflare:workers";
import { randomToken, sha256 } from "./server-crypto";
import { signupTermsVersion } from "./signup-terms";
import type { Language } from "./languages";
import { organizationAccess } from "./organizations";

export const SESSION_COOKIE = "ri_session";
const SESSION_SECONDS = 60 * 60 * 24 * 365;

export function signupTermsAcceptance(userId: string, language: Language, acceptedAt: number) {
  return env.DB.prepare(
    "INSERT INTO account_terms_acceptances (user_id, terms_version, language, accepted_at) VALUES (?, ?, ?, ?)",
  ).bind(userId, signupTermsVersion, language, acceptedAt);
}

export function signupCalendar(userId: string, timeZone: unknown) {
  return env.DB.prepare("INSERT INTO trial_calendars (user_id, time_zone) VALUES (?, ?)").bind(userId, signupZone(timeZone));
}

export async function accountCalendar(account: Account) {
  const row = await env.DB.prepare("SELECT time_zone FROM trial_calendars WHERE user_id = ?").bind(account.id).first<{ time_zone: string }>();
  // Accounts created before signup zones were collected have a UTC creation timestamp.
  const zone = row?.time_zone ?? "UTC";
  return { ...freeAccountWindow(account.createdAt, undefined, zone), zone };
}

export type Account = {
  id: string;
  alias: string;
  email: string | null;
  emailVerifiedAt: number | null;
  username: string | null;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  subscriptionStatus: string;
  currentPeriodEnd: number | null;
  preferredLanguage: string;
  createdAt: number;
  /** The program that gives this account access, if any. */
  organizationName?: string | null;
  organizationAccessEndsAt?: number | null;
};

type UserRow = {
  id: string;
  alias: string;
  email: string | null;
  email_verified_at: number | null;
  username_display: string | null;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  subscription_status: string;
  current_period_end: number | null;
  preferred_language: string;
  created_at: number;
};

function cookieValue(request: Request, name: string): string | null {
  const cookie = request.headers.get("cookie") ?? "";
  for (const part of cookie.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

export async function createSession(userId: string): Promise<{ token: string; cookie: string }> {
  const token = randomToken();
  const id = await sha256(token);
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + SESSION_SECONDS;
  await env.DB.prepare(
    "INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
  ).bind(id, userId, expiresAt, now).run();
  return {
    token,
    cookie: `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_SECONDS}`,
  };
}

export function expiredSessionCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

export async function sessionHash(request: Request): Promise<string | null> {
  const token = cookieValue(request, SESSION_COOKIE);
  return token ? sha256(token) : null;
}

export async function getAccount(request: Request): Promise<Account | null> {
  const id = await sessionHash(request);
  if (!id) return null;
  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare(
    `SELECT u.id, u.alias, u.stripe_customer_id, u.stripe_subscription_id, u.subscription_status,
      u.current_period_end, u.preferred_language, u.created_at, ea.email,
      ea.verified_at AS email_verified_at, pa.username_display
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     LEFT JOIN email_accounts ea ON ea.user_id = u.id
     LEFT JOIN password_accounts pa ON pa.user_id = u.id
     WHERE s.id = ? AND s.expires_at > ? LIMIT 1`,
  ).bind(id, now).first<UserRow>();
  if (!row) return null;
  const program = await organizationAccess(row.id);
  return {
    id: row.id,
    alias: row.alias,
    email: row.email,
    emailVerifiedAt: row.email_verified_at,
    username: row.username_display,
    stripeCustomerId: row.stripe_customer_id,
    stripeSubscriptionId: row.stripe_subscription_id,
    subscriptionStatus: row.subscription_status,
    currentPeriodEnd: row.current_period_end,
    preferredLanguage: row.preferred_language,
    createdAt: Number(row.created_at ?? 0),
    organizationName: program?.name ?? null,
    organizationAccessEndsAt: program?.accessEndsAt ?? null,
  };
}

export async function requireAccount(request: Request): Promise<Account> {
  const account = await getAccount(request);
  if (!account) throw new Response(JSON.stringify({ error: "Please sign in to continue." }), {
    status: 401,
    headers: { "content-type": "application/json" },
  });
  return account;
}

export function hasProgramAccess(account: Account, now = Math.floor(Date.now() / 1000)): boolean {
  return typeof account.organizationAccessEndsAt === "number" && account.organizationAccessEndsAt > now;
}

export function hasActiveMembership(account: Account): boolean {
  return account.subscriptionStatus === "active" || account.subscriptionStatus === "trialing" || hasProgramAccess(account);
}

export function isAnalyticsOwner(account: Account): boolean {
  const ownerEmail = env.ANALYTICS_ADMIN_EMAIL?.trim().toLowerCase() || "support@recoveryinventory.com";
  return Boolean(account.emailVerifiedAt && account.email?.trim().toLowerCase() === ownerEmail);
}

export function jsonError(error: unknown): Response {
  if (error instanceof Response) return error;
  console.error("Request failed", error instanceof Error ? error.message : "Unknown error");
  return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}
