import { isAnalyticsOwner, jsonError, requireAccount } from "@/lib/auth";
import {
  SITE_ANALYTICS_ACTIONS,
  SITE_ANALYTICS_ATTRIBUTION_PAGES,
  SITE_ANALYTICS_DEVICES,
  SITE_ANALYTICS_LANGUAGES,
  SITE_ANALYTICS_PAGES,
  SITE_ANALYTICS_SOURCES,
} from "@/lib/site-analytics-config";
import {
  emptyBilling,
  SITE_ANALYTICS_BILLING_EVENTS,
  SITE_ANALYTICS_ACCOUNT_AGE_BUCKETS,
  SITE_ANALYTICS_FREE_DAYS,
  SITE_ANALYTICS_FREE_PERIOD_BUCKETS,
  SITE_ANALYTICS_HOUR_SECONDS,
  SITE_ANALYTICS_LONGEST_RANGE,
  SITE_ANALYTICS_RECENT_HOURS,
  type SiteAnalyticsBilling,
  type SiteAnalyticsBusiness,
  type SiteAnalyticsComparison,
  type SiteAnalyticsReportData,
  type SiteAnalyticsTotals,
} from "@/lib/site-analytics-report";
import { analyticsDatabase, ensureSiteAnalyticsTables } from "@/lib/site-analytics-server";
import { currentThroughDay, dayStartSeconds, isHourlyRequest, ownerOffsetSeconds, requestedDays, utcDayOffset } from "@/lib/site-analytics-window";

type Bucket = string | number;
type BucketRow = { bucket: Bucket; metric: string; label: string; count: number };
type SumRow = { metric: string; label: string; count: number };
type LabelRow = { label: string | null; count: number };
type BucketLabelRow = { bucket: Bucket; label: string; count: number };

const HOUR = SITE_ANALYTICS_HOUR_SECONDS;
const HOURS = SITE_ANALYTICS_RECENT_HOURS;
const DAY = 24 * HOUR;
/** Campaigns and blog posts can be numerous; the report lists the most visited. */
const OPEN_LABEL_ROWS = 50;
const TOTAL_METRICS = "metric IN ('page', 'entry_source', 'action')";

function isoTime(seconds: number): string {
  return new Date(seconds * 1_000).toISOString();
}

function counted(labels: readonly string[]): Record<string, number> {
  return Object.fromEntries(labels.map((label) => [label, 0]));
}

function emptyTotals(): SiteAnalyticsTotals {
  return { pageViews: 0, entries: 0, demoVisits: 0, joinVisits: 0, accounts: 0, checkouts: 0, activations: 0 };
}

const PAGE_SET = new Set<string>(SITE_ANALYTICS_PAGES);
const SOURCE_SET = new Set<string>(SITE_ANALYTICS_SOURCES);

function addToTotals(totals: SiteAnalyticsTotals, metric: string, label: string, count: number): void {
  if (metric === "page" && PAGE_SET.has(label)) {
    totals.pageViews += count;
    if (label === "demo") totals.demoVisits += count;
    if (label === "join") totals.joinVisits += count;
  } else if (metric === "entry_source" && SOURCE_SET.has(label)) {
    totals.entries += count;
  } else if (metric === "action") {
    if (label === "account_created") totals.accounts += count;
    if (label === "checkout_started") totals.checkouts += count;
    if (label === "membership_activated") totals.activations += count;
  }
}

function totalsByBucket(rows: BucketRow[]): Map<Bucket, SiteAnalyticsTotals> {
  const buckets = new Map<Bucket, SiteAnalyticsTotals>();
  for (const { bucket, metric, label, count } of rows) {
    const period = buckets.get(bucket) ?? emptyTotals();
    addToTotals(period, metric, label, Number(count));
    buckets.set(bucket, period);
  }
  return buckets;
}

function totalsOf(rows: SumRow[]): SiteAnalyticsTotals {
  const totals = emptyTotals();
  for (const { metric, label, count } of rows) addToTotals(totals, metric, label, Number(count));
  return totals;
}

function top(values: Record<string, number>, limit: number): Record<string, number> {
  return Object.fromEntries(Object.entries(values).sort((left, right) => right[1] - left[1]).slice(0, limit));
}

function breakdowns(rows: SumRow[]) {
  const pages = counted(SITE_ANALYTICS_PAGES);
  const entryPages = counted(SITE_ANALYTICS_PAGES);
  const languages = counted(SITE_ANALYTICS_LANGUAGES);
  const sources = counted(SITE_ANALYTICS_SOURCES);
  const actions = counted(SITE_ANALYTICS_ACTIONS);
  const devices = counted(SITE_ANALYTICS_DEVICES);
  const countries: Record<string, number> = {};
  const campaigns: Record<string, number> = {};
  const blogPosts: Record<string, number> = {};
  const blogEntries: Record<string, number> = {};
  const pageLanguages = Object.fromEntries(SITE_ANALYTICS_PAGES.map((page) => [page, counted(SITE_ANALYTICS_LANGUAGES)]));
  const landingSources = Object.fromEntries(SITE_ANALYTICS_PAGES.map((page) => [page, counted(SITE_ANALYTICS_SOURCES)]));
  const actionSources = Object.fromEntries(SITE_ANALYTICS_ACTIONS.map((action) => [action, counted(SITE_ANALYTICS_SOURCES)]));
  const actionDetails = Object.fromEntries(SITE_ANALYTICS_ACTIONS.map((action) => [action, {
    pages: counted(SITE_ANALYTICS_ATTRIBUTION_PAGES),
    devices: counted(SITE_ANALYTICS_DEVICES),
    countries: {} as Record<string, number>,
    campaigns: {} as Record<string, number>,
  }]));
  const simple: Record<string, Record<string, number>> = {
    page: pages, entry_page: entryPages, language: languages, entry_source: sources, action: actions, device: devices,
  };
  const open: Record<string, Record<string, number>> = { country: countries, campaign: campaigns, blog_post: blogPosts, blog_entry: blogEntries };
  // Pairs such as "home:google": the first value picks the group, the second the row.
  const paired: Record<string, { groups: Record<string, Record<string, number>>; open: boolean }> = {
    page_language: { groups: pageLanguages, open: false },
    landing_source: { groups: landingSources, open: false },
    action_source: { groups: actionSources, open: false },
    action_page: { groups: Object.fromEntries(Object.entries(actionDetails).map(([action, detail]) => [action, detail.pages])), open: false },
    action_device: { groups: Object.fromEntries(Object.entries(actionDetails).map(([action, detail]) => [action, detail.devices])), open: false },
    action_country: { groups: Object.fromEntries(Object.entries(actionDetails).map(([action, detail]) => [action, detail.countries])), open: true },
    action_campaign: { groups: Object.fromEntries(Object.entries(actionDetails).map(([action, detail]) => [action, detail.campaigns])), open: true },
  };

  for (const { metric, label, count: value } of rows) {
    const count = Number(value);
    const known = simple[metric];
    if (known) {
      if (Object.hasOwn(known, label)) known[label] += count;
    } else if (open[metric]) {
      open[metric][label] = (open[metric][label] ?? 0) + count;
    } else if (paired[metric]) {
      const [primary, secondary] = label.split(":");
      const { groups, open: anyLabel } = paired[metric];
      const group = Object.hasOwn(groups, primary) ? groups[primary] : null;
      if (group && secondary && (anyLabel || Object.hasOwn(group, secondary))) group[secondary] = (group[secondary] ?? 0) + count;
    }
  }
  for (const detail of Object.values(actionDetails)) detail.campaigns = top(detail.campaigns, OPEN_LABEL_ROWS);

  return {
    totals: totalsOf(rows),
    pages,
    entryPages,
    languages,
    sources,
    actions,
    devices,
    countries,
    campaigns: top(campaigns, OPEN_LABEL_ROWS),
    blogPosts: top(blogPosts, OPEN_LABEL_ROWS),
    blogEntries: top(blogEntries, OPEN_LABEL_ROWS),
    pageLanguages,
    landingSources,
    actionSources,
    actionDetails,
  };
}

function billingOf(rows: Array<{ label: string; count: number }>): SiteAnalyticsBilling {
  const billing = emptyBilling();
  for (const { label, count } of rows) {
    const key = SITE_ANALYTICS_BILLING_EVENTS[label];
    if (key) billing[key] += Number(count);
  }
  return billing;
}

function labelCounts(rows: LabelRow[], fallback = "unknown"): Record<string, number> {
  const result: Record<string, number> = {};
  for (const { label, count } of rows) {
    const key = label || fallback;
    result[key] = (result[key] ?? 0) + Number(count);
  }
  return result;
}

type BusinessWindow = { from: number; through: number; bucket: string; bucketBinding: number | null };

/**
 * Exact totals from records the site already keeps to run accounts and billing.
 * Nothing here comes from visitor tracking, and no account is identified.
 */
async function businessReport(database: D1Database, window: BusinessWindow, now: number) {
  const bucketArgs = window.bucketBinding === null ? [] : [window.bucketBinding];
  const freeStart = now - SITE_ANALYTICS_FREE_DAYS * DAY;
  const accountType = `CASE
         WHEN EXISTS (SELECT 1 FROM email_accounts ea WHERE ea.user_id = u.id AND ea.verified_at > 0) THEN 'email'
         WHEN EXISTS (SELECT 1 FROM password_accounts pa WHERE pa.user_id = u.id) THEN 'username'
         ELSE 'recovery_code'
       END`;
  const [total, created, statuses, languages, types, free, billing, newTypes, newLanguages, newSubscribed, freeAges, ages, everSubscribed] = await database.batch([
    database.prepare("SELECT COUNT(*) AS count FROM users"),
    database.prepare(
      `SELECT ${window.bucket.replaceAll("{column}", "created_at")} AS bucket, COUNT(*) AS count
       FROM users WHERE created_at >= ?1 AND created_at < ?2 GROUP BY bucket`,
    ).bind(window.from, window.through, ...bucketArgs),
    database.prepare("SELECT subscription_status AS label, COUNT(*) AS count FROM users GROUP BY subscription_status"),
    database.prepare("SELECT preferred_language AS label, COUNT(*) AS count FROM users GROUP BY preferred_language"),
    database.prepare(`SELECT ${accountType} AS label, COUNT(*) AS count FROM users u GROUP BY label`),
    database.prepare(
      "SELECT COUNT(*) AS count FROM users WHERE created_at >= ?1 AND subscription_status NOT IN ('active', 'trialing')",
    ).bind(freeStart),
    database.prepare(
      `SELECT ${window.bucket.replaceAll("{column}", "created_at")} AS bucket, event_type AS label, COUNT(*) AS count
       FROM billing_events WHERE created_at >= ?1 AND created_at < ?2 GROUP BY bucket, event_type`,
    ).bind(window.from, window.through, ...bucketArgs),
    database.prepare(
      `SELECT ${accountType} AS label, COUNT(*) AS count FROM users u WHERE u.created_at >= ?1 AND u.created_at < ?2 GROUP BY label`,
    ).bind(window.from, window.through),
    database.prepare(
      "SELECT preferred_language AS label, COUNT(*) AS count FROM users WHERE created_at >= ?1 AND created_at < ?2 GROUP BY preferred_language",
    ).bind(window.from, window.through),
    database.prepare(
      "SELECT COUNT(*) AS count FROM users WHERE created_at >= ?1 AND created_at < ?2 AND stripe_subscription_id IS NOT NULL",
    ).bind(window.from, window.through),
    database.prepare(
      `SELECT CASE
         WHEN created_at >= ?2 - 7 * 86400 THEN 'days1to7'
         WHEN created_at >= ?2 - 14 * 86400 THEN 'days8to14'
         WHEN created_at >= ?2 - 21 * 86400 THEN 'days15to21'
         ELSE 'days22to30'
       END AS label, COUNT(*) AS count
       FROM users WHERE created_at >= ?1 AND subscription_status NOT IN ('active', 'trialing') GROUP BY label`,
    ).bind(freeStart, now),
    database.prepare(
      `SELECT CASE
         WHEN created_at >= ?1 - 30 * 86400 THEN 'days30'
         WHEN created_at >= ?1 - 91 * 86400 THEN 'months1to3'
         WHEN created_at >= ?1 - 365 * 86400 THEN 'months3to12'
         ELSE 'overYear'
       END AS label, COUNT(*) AS count
       FROM users GROUP BY label`,
    ).bind(now),
    database.prepare("SELECT COUNT(*) AS count FROM users WHERE stripe_subscription_id IS NOT NULL"),
  ]);
  const pendingDeletion = await database.prepare(
    "SELECT COUNT(*) AS count FROM account_deletion_requests WHERE completed_at IS NULL AND user_id IS NOT NULL",
  ).first<number>("count").catch(() => null);

  const createdRows = created.results as Array<{ bucket: Bucket; count: number }>;
  const billingRows = billing.results as BucketLabelRow[];
  const accountBuckets = new Map<Bucket, number>(createdRows.map((row) => [row.bucket, Number(row.count)]));
  const subscriptionBuckets = new Map<Bucket, number>();
  for (const row of billingRows) {
    if (SITE_ANALYTICS_BILLING_EVENTS[row.label] !== "newSubscriptions") continue;
    subscriptionBuckets.set(row.bucket, (subscriptionBuckets.get(row.bucket) ?? 0) + Number(row.count));
  }
  const subscriptionStatuses = labelCounts(statuses.results as LabelRow[], "inactive");

  const business: SiteAnalyticsBusiness = {
    accountsTotal: Number((total.results[0] as { count: number } | undefined)?.count ?? 0),
    newAccounts: createdRows.reduce((sum, row) => sum + Number(row.count), 0),
    activeSubscribers: (subscriptionStatuses.active ?? 0) + (subscriptionStatuses.trialing ?? 0),
    freePeriod: Number((free.results[0] as { count: number } | undefined)?.count ?? 0),
    accountTypes: labelCounts(types.results as LabelRow[]),
    subscriptionStatuses,
    memberLanguages: labelCounts(languages.results as LabelRow[], "en"),
    billing: billingOf(billingRows),
    newAccountTypes: labelCounts(newTypes.results as LabelRow[]),
    newAccountLanguages: labelCounts(newLanguages.results as LabelRow[], "en"),
    newAccountsSubscribed: Number((newSubscribed.results[0] as { count: number } | undefined)?.count ?? 0),
    freePeriodAges: { ...Object.fromEntries(SITE_ANALYTICS_FREE_PERIOD_BUCKETS.map((key) => [key, 0])), ...labelCounts(freeAges.results as LabelRow[]) },
    accountAges: { ...Object.fromEntries(SITE_ANALYTICS_ACCOUNT_AGE_BUCKETS.map((key) => [key, 0])), ...labelCounts(ages.results as LabelRow[]) },
    everSubscribed: Number((everSubscribed.results[0] as { count: number } | undefined)?.count ?? 0),
    pendingDeletion: pendingDeletion === null ? null : Number(pendingDeletion),
  };
  return { business, accountBuckets, subscriptionBuckets };
}

async function previousBusiness(database: D1Database, from: number, through: number) {
  const [created, billing] = await database.batch([
    database.prepare("SELECT COUNT(*) AS count FROM users WHERE created_at >= ?1 AND created_at < ?2").bind(from, through),
    database.prepare("SELECT event_type AS label, COUNT(*) AS count FROM billing_events WHERE created_at >= ?1 AND created_at < ?2 GROUP BY event_type")
      .bind(from, through),
  ]);
  return {
    newAccounts: Number((created.results[0] as { count: number } | undefined)?.count ?? 0),
    billing: billingOf(billing.results as Array<{ label: string; count: number }>),
  };
}

async function reportLast24Hours(now: Date): Promise<SiteAnalyticsReportData> {
  // Use the server's receipt time so visitor time zones do not affect the rolling window.
  const through = Math.floor(now.getTime() / 1_000);
  const from = through - HOURS * HOUR;
  const previousFrom = from - HOURS * HOUR;
  const firstHour = Math.floor(from / HOUR) * HOUR;
  const database = analyticsDatabase();
  const hourBucket = `{column} - ({column} % ${HOUR})`;
  const [bucketResult, sumResult, previousResult, collection] = await database.batch([
    database.prepare(
      `SELECT recorded_at - (recorded_at % ${HOUR}) AS bucket, metric, label, SUM(count) AS count
       FROM site_analytics_recent
       WHERE recorded_at >= ? AND recorded_at < ? AND ${TOTAL_METRICS}
       GROUP BY bucket, metric, label`,
    ).bind(from, through),
    database.prepare(
      `SELECT metric, label, SUM(count) AS count FROM site_analytics_recent
       WHERE recorded_at >= ? AND recorded_at < ? GROUP BY metric, label`,
    ).bind(from, through),
    database.prepare(
      `SELECT metric, label, SUM(count) AS count FROM site_analytics_recent
       WHERE recorded_at >= ? AND recorded_at < ? AND ${TOTAL_METRICS} GROUP BY metric, label`,
    ).bind(previousFrom, from),
    database.prepare("SELECT recent_started_at AS count FROM site_analytics_collection WHERE id = 1"),
  ]);
  const collectedFrom = Number((collection.results[0] as { count: number } | undefined)?.count ?? through);
  const buckets = totalsByBucket(bucketResult.results as BucketRow[]);
  const [{ business, accountBuckets, subscriptionBuckets }, earlier] = await Promise.all([
    businessReport(database, { from, through, bucket: hourBucket, bucketBinding: null }, through),
    previousBusiness(database, previousFrom, from),
  ]);
  const hourly = Array.from({ length: Math.ceil((through - firstHour) / HOUR) }, (_, index) => {
    const hour = firstHour + index * HOUR;
    return {
      from: isoTime(Math.max(from, hour)),
      through: isoTime(Math.min(through, hour + HOUR)),
      ...(buckets.get(hour) ?? emptyTotals()),
      newAccounts: accountBuckets.get(hour) ?? 0,
      newSubscriptions: subscriptionBuckets.get(hour) ?? 0,
    };
  });
  const previous: SiteAnalyticsComparison = {
    ...earlier,
    totals: collectedFrom <= previousFrom ? totalsOf(previousResult.results as SumRow[]) : null,
    from: isoTime(previousFrom),
    through: isoTime(from),
  };

  return {
    range: { hours: HOURS, from: isoTime(from), through: isoTime(through), collectedFrom: isoTime(collectedFrom) },
    hourly,
    ...breakdowns(sumResult.results as SumRow[]),
    business,
    previous,
  };
}

async function reportByDay(url: URL, now: Date): Promise<SiteAnalyticsReportData> {
  const days = requestedDays(url);
  const through = currentThroughDay(url.searchParams.get("through"), now);
  const from = utcDayOffset(through, -(days - 1));
  const previousThrough = utcDayOffset(from, -1);
  const previousFrom = utcDayOffset(from, -days);
  const offset = ownerOffsetSeconds(url.searchParams.get("offset"));
  const database = analyticsDatabase();
  const queries = [
    database.prepare(
      `SELECT day AS bucket, metric, label, SUM(count) AS count FROM site_analytics_daily
       WHERE day >= ? AND day <= ? AND ${TOTAL_METRICS} GROUP BY day, metric, label`,
    ).bind(from, through),
    database.prepare(
      `SELECT metric, label, SUM(count) AS count FROM site_analytics_daily
       WHERE day >= ? AND day <= ? GROUP BY metric, label`,
    ).bind(from, through),
    database.prepare(
      `SELECT metric, label, SUM(count) AS count FROM site_analytics_daily
       WHERE day >= ? AND day <= ? AND ${TOTAL_METRICS} GROUP BY metric, label`,
    ).bind(previousFrom, previousThrough),
  ];
  const [bucketResult, sumResult, previousResult] = await database.batch(queries);
  const buckets = totalsByBucket(bucketResult.results as BucketRow[]);
  const windowFrom = dayStartSeconds(from, offset);
  const windowThrough = dayStartSeconds(utcDayOffset(through, 1), offset);
  const comparable = days !== SITE_ANALYTICS_LONGEST_RANGE;
  const [{ business, accountBuckets, subscriptionBuckets }, earlier] = await Promise.all([
    businessReport(database, {
      from: windowFrom,
      through: windowThrough,
      bucket: "strftime('%Y-%m-%d', {column} + ?3, 'unixepoch')",
      bucketBinding: offset,
    }, Math.floor(now.getTime() / 1_000)),
    comparable ? previousBusiness(database, dayStartSeconds(previousFrom, offset), windowFrom) : Promise.resolve(null),
  ]);
  const daily = Array.from({ length: days }, (_, index) => {
    const day = utcDayOffset(from, index);
    return {
      day,
      ...(buckets.get(day) ?? emptyTotals()),
      newAccounts: accountBuckets.get(day) ?? 0,
      newSubscriptions: subscriptionBuckets.get(day) ?? 0,
    };
  });
  const previous: SiteAnalyticsComparison | null = earlier && {
    ...earlier,
    totals: totalsOf(previousResult.results as SumRow[]),
    from: previousFrom,
    through: previousThrough,
  };

  return { range: { days, from, through }, daily, ...breakdowns(sumResult.results as SumRow[]), business, previous };
}

export async function GET(request: Request) {
  try {
    const account = await requireAccount(request);
    if (!isAnalyticsOwner(account)) return Response.json({ error: "Owner access is required." }, { status: 403 });

    await ensureSiteAnalyticsTables();
    const now = new Date();
    const url = new URL(request.url);
    const report = isHourlyRequest(url)
      ? await reportLast24Hours(now)
      : await reportByDay(url, now);

    return Response.json(report, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
