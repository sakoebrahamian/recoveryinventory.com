import { env } from "cloudflare:workers";
import { stripeRequest } from "./stripe";
import type { SiteAnalyticsStripeReport } from "./site-analytics-report";

/**
 * Owner-only summary of Stripe records for a period. Only counts leave this module:
 * no customer, member, email, payment or subscription identifier is returned.
 */

type Counts = Record<string, number>;
type StripeList<T> = { data: T[]; has_more: boolean };
type StripeReference = string | { id: string } | null | undefined;
type StripeDiscount = { promotion_code?: StripeReference; coupon?: { percent_off?: number | null } | null };
type StripePrice = { currency?: string; unit_amount?: number | null; recurring?: { interval?: string; interval_count?: number } | null };
type StripeSubscription = {
  id: string;
  status: string;
  created: number;
  start_date?: number;
  ended_at?: number | null;
  cancel_at_period_end?: boolean;
  cancel_at?: number | null;
  metadata?: Record<string, string>;
  items?: { data?: Array<{ quantity?: number; price?: StripePrice | null }> };
  discounts?: Array<string | StripeDiscount>;
  discount?: StripeDiscount | null;
  cancellation_details?: { reason?: string | null; feedback?: string | null } | null;
};
type StripeCheckoutSession = { id: string; mode?: string; status?: string | null; metadata?: Record<string, string> };
type Member = { created_at: number; preferred_language: string | null; account_type: string };

const PAGE_SIZE = 100;
const MAX_PAGES = 10;
const MAX_PROMOTION_LOOKUPS = 25;
const DAY = 86_400;
const NOT_STARTED = new Set(["incomplete", "incomplete_expired"]);
const CURRENT = new Set(["active", "trialing", "past_due", "unpaid", "paused"]);

function add(counts: Counts, key: string, amount = 1): void {
  counts[key] = (counts[key] ?? 0) + amount;
}

function referenceId(value: StripeReference): string | null {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}

async function listAll<T extends { id: string }>(path: string, params: URLSearchParams): Promise<{ items: T[]; partial: boolean }> {
  const items: T[] = [];
  params.set("limit", String(PAGE_SIZE));
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const result = await stripeRequest<StripeList<T>>(`${path}?${params}`);
    items.push(...result.data);
    if (!result.has_more || result.data.length === 0) return { items, partial: false };
    params.set("starting_after", result.data[result.data.length - 1].id);
  }
  return { items, partial: true };
}

/** Discount details need an expansion that older Stripe API versions refuse; fall back without it. */
async function listSubscriptions() {
  try {
    return await listAll<StripeSubscription>("/subscriptions", new URLSearchParams({ status: "all", "expand[]": "data.discounts" }));
  } catch {
    return listAll<StripeSubscription>("/subscriptions", new URLSearchParams({ status: "all" }));
  }
}

function discountsOf(subscription: StripeSubscription): StripeDiscount[] {
  const list = (subscription.discounts ?? []).filter((item): item is StripeDiscount => typeof item === "object" && item !== null);
  return subscription.discount ? [...list, subscription.discount] : list;
}

function priceOf(subscription: StripeSubscription): { amount: number; currency: string | null; interval: string | null } {
  const item = subscription.items?.data?.[0];
  const price = item?.price;
  return {
    amount: (price?.unit_amount ?? 0) * (item?.quantity ?? 1),
    currency: price?.currency ?? null,
    interval: price?.recurring?.interval_count === 1 ? price.recurring.interval ?? null : null,
  };
}

function planOf(subscription: StripeSubscription): string {
  const plan = subscription.metadata?.billing_plan;
  if (plan === "monthly" || plan === "yearly") return plan;
  const { interval } = priceOf(subscription);
  return interval === "month" ? "monthly" : interval === "year" ? "yearly" : "other";
}

/** Memberships fully covered by a promotion code are marked when the site creates them. */
function isFree(subscription: StripeSubscription): boolean {
  return subscription.metadata?.no_charge_membership === "1"
    || discountsOf(subscription).some((discount) => discount.coupon?.percent_off === 100)
    || priceOf(subscription).amount === 0;
}

function statusOf(subscription: StripeSubscription): string {
  if (CURRENT.has(subscription.status) && (subscription.cancel_at_period_end || subscription.cancel_at)) return "set_to_cancel";
  return subscription.status;
}

function yearlyValue(subscription: StripeSubscription): number {
  const { amount, interval } = priceOf(subscription);
  return interval === "month" ? amount * 12 : interval === "year" ? amount : 0;
}

function monthlyValue(subscription: StripeSubscription): number {
  const { amount, interval } = priceOf(subscription);
  return interval === "month" ? amount : interval === "year" ? Math.round(amount / 12) : 0;
}

function timeToSubscribe(subscription: StripeSubscription, member: Member | undefined): string {
  if (!member) return "unknown";
  const days = ((subscription.start_date ?? subscription.created) - Number(member.created_at)) / DAY;
  if (days < 1) return "sameDay";
  if (days < 7) return "withinWeek";
  if (days < 30) return "withinMonth";
  return "later";
}

function tenure(subscription: StripeSubscription): string {
  const days = ((subscription.ended_at ?? 0) - (subscription.start_date ?? subscription.created)) / DAY;
  if (days < 31) return "underMonth";
  if (days < 92) return "months1to3";
  if (days < 366) return "months3to12";
  return "overYear";
}

async function membersFor(database: D1Database, ids: string[]): Promise<Map<string, Member>> {
  const members = new Map<string, Member>();
  for (let index = 0; index < ids.length; index += 50) {
    const chunk = ids.slice(index, index + 50);
    const { results } = await database.prepare(
      `SELECT u.id, u.created_at, u.preferred_language,
         CASE
           WHEN EXISTS (SELECT 1 FROM email_accounts ea WHERE ea.user_id = u.id AND ea.verified_at > 0) THEN 'email'
           WHEN EXISTS (SELECT 1 FROM password_accounts pa WHERE pa.user_id = u.id) THEN 'username'
           ELSE 'recovery_code'
         END AS account_type
       FROM users u WHERE u.id IN (${chunk.map(() => "?").join(", ")})`,
    ).bind(...chunk).all<Member & { id: string }>();
    for (const row of results) members.set(row.id, row);
  }
  return members;
}

async function promotionCodes(ids: string[]): Promise<Map<string, string>> {
  const codes = new Map<string, string>();
  await Promise.all(ids.slice(0, MAX_PROMOTION_LOOKUPS).map(async (id) => {
    try {
      const promotion = await stripeRequest<{ code?: string }>(`/promotion_codes/${encodeURIComponent(id)}`);
      if (promotion.code) codes.set(id, promotion.code);
    } catch {
      // A deleted or inaccessible code is shown as an unnamed code.
    }
  }));
  return codes;
}

export async function stripeReport(database: D1Database, from: number, through: number): Promise<SiteAnalyticsStripeReport> {
  if (!env.STRIPE_SECRET_KEY) return { available: false, reason: "not_configured" };
  try {
    const [subscriptions, sessions] = await Promise.all([
      listSubscriptions(),
      listAll<StripeCheckoutSession>("/checkout/sessions", new URLSearchParams({ "created[gte]": String(from), "created[lt]": String(through) })),
    ]);
    const all = subscriptions.items;
    const started = all.filter((item) => item.created >= from && item.created < through && !NOT_STARTED.has(item.status));
    const ended = all.filter((item) => item.ended_at && item.ended_at >= from && item.ended_at < through);
    const current = all.filter((item) => CURRENT.has(item.status));
    const currency = [...started, ...current].map((item) => priceOf(item).currency).find(Boolean) ?? "usd";

    const memberIds = [...new Set(started.map((item) => item.metadata?.user_id).filter((id): id is string => Boolean(id)))];
    const promotionIds = [...new Set(started.flatMap((item) => discountsOf(item).map((discount) => referenceId(discount.promotion_code)))
      .filter((id): id is string => Boolean(id)))];
    const [members, codes] = await Promise.all([membersFor(database, memberIds), promotionCodes(promotionIds)]);

    const newSubscriptions = {
      total: started.length,
      kinds: {} as Counts, plans: {} as Counts, promotionCodes: {} as Counts, timeToSubscribe: {} as Counts,
      statuses: {} as Counts, languages: {} as Counts, accountTypes: {} as Counts, yearlyValue: 0,
    };
    for (const item of started) {
      const free = isFree(item);
      const member = item.metadata?.user_id ? members.get(item.metadata.user_id) : undefined;
      add(newSubscriptions.kinds, free ? "free" : "paid");
      add(newSubscriptions.plans, planOf(item));
      const promotionIdsForItem = discountsOf(item).map((discount) => referenceId(discount.promotion_code)).filter((id): id is string => Boolean(id));
      if (promotionIdsForItem.length === 0) add(newSubscriptions.promotionCodes, "none");
      for (const id of promotionIdsForItem) add(newSubscriptions.promotionCodes, codes.get(id) ?? "unnamed");
      add(newSubscriptions.timeToSubscribe, timeToSubscribe(item, member));
      add(newSubscriptions.statuses, statusOf(item));
      add(newSubscriptions.languages, member?.preferred_language || "unknown");
      add(newSubscriptions.accountTypes, member?.account_type ?? "unknown");
      if (!free && priceOf(item).currency === currency) newSubscriptions.yearlyValue += yearlyValue(item);
    }

    const checkoutSessions = sessions.items.filter((session) => session.mode === "subscription");
    const checkouts = { total: checkoutSessions.length, outcomes: {} as Counts, plans: {} as Counts };
    for (const session of checkoutSessions) {
      add(checkouts.outcomes, session.status === "complete" ? "completed" : session.status === "expired" ? "abandoned" : "open");
      const plan = session.metadata?.billing_plan;
      add(checkouts.plans, plan === "monthly" || plan === "yearly" ? plan : "other");
    }

    const cancellations = { total: ended.length, plans: {} as Counts, tenure: {} as Counts, reasons: {} as Counts };
    for (const item of ended) {
      add(cancellations.plans, planOf(item));
      add(cancellations.tenure, tenure(item));
      add(cancellations.reasons, item.cancellation_details?.feedback || item.cancellation_details?.reason || "unknown");
    }

    const active = { total: current.length, plans: {} as Counts, kinds: {} as Counts, statuses: {} as Counts, setToCancel: 0, monthlyValue: 0 };
    for (const item of current) {
      const free = isFree(item);
      add(active.plans, planOf(item));
      add(active.kinds, free ? "free" : "paid");
      add(active.statuses, item.status);
      if (statusOf(item) === "set_to_cancel") active.setToCancel += 1;
      if (!free && priceOf(item).currency === currency) active.monthlyValue += monthlyValue(item);
    }

    return {
      available: true,
      partial: subscriptions.partial || sessions.partial,
      currency,
      newSubscriptions,
      checkouts,
      cancellations,
      active,
    };
  } catch (error) {
    console.error("Stripe analytics request failed", error instanceof Error ? error.message : "Unknown error");
    return { available: false, reason: "failed" };
  }
}
