import { getAccount, isAnalyticsOwner, SESSION_COOKIE } from "@/lib/auth";
import { countryFromRequest } from "@/lib/site-analytics-classify";
import {
  isOpenLabelMetric,
  isSiteAnalyticsAction,
  isSiteAnalyticsAttributionPage,
  isSiteAnalyticsBlogSlug,
  isSiteAnalyticsCampaign,
  isSiteAnalyticsClientMetric,
  isSiteAnalyticsDevice,
  isSiteAnalyticsLanguage,
  isSiteAnalyticsPage,
  isSiteAnalyticsSource,
  SITE_ANALYTICS_MAX_BYTES,
  SITE_ANALYTICS_MAX_EVENTS,
  SITE_ANALYTICS_OPEN_LABEL_DAILY_LIMIT,
} from "@/lib/site-analytics-config";
import { SITE_ANALYTICS_HOUR_SECONDS } from "@/lib/site-analytics-report";
import { analyticsDatabase, ensureSiteAnalyticsTables } from "@/lib/site-analytics-server";

const BOT_PATTERN = /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|whatsapp|preview|headless|lighthouse|pagespeed/i;

type AnalyticsEvent = { metric: string; label: string };

function validDay(day: unknown): day is string {
  if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const now = new Date();
  const allowed = new Set([-1, 0, 1].map((offset) => {
    const value = new Date(now);
    value.setUTCDate(value.getUTCDate() + offset);
    return value.toISOString().slice(0, 10);
  }));
  return allowed.has(day);
}

function validEvent(event: unknown): event is AnalyticsEvent {
  if (!event || typeof event !== "object" || !("metric" in event) || !("label" in event)) return false;
  if (!isSiteAnalyticsClientMetric(event.metric) || typeof event.label !== "string" || event.label.length > 160) return false;
  switch (event.metric) {
    case "page":
    case "entry_page":
      return isSiteAnalyticsPage(event.label);
    case "language":
      return isSiteAnalyticsLanguage(event.label);
    case "entry_source":
      return isSiteAnalyticsSource(event.label);
    case "action":
      return isSiteAnalyticsAction(event.label);
    case "device":
      return isSiteAnalyticsDevice(event.label);
    case "campaign":
      return isSiteAnalyticsCampaign(event.label);
    case "blog_post":
      return isSiteAnalyticsBlogSlug(event.label);
    case "blog_entry":
      return isSiteAnalyticsBlogSlug(event.label);
  }
  // The remaining metrics pair two values, such as "home:google" or "account_created:phone".
  const [first, second, extra] = event.label.split(":");
  if (extra !== undefined || second === undefined) return false;
  switch (event.metric) {
    case "page_language":
      return isSiteAnalyticsPage(first) && isSiteAnalyticsLanguage(second);
    case "landing_source":
      return isSiteAnalyticsPage(first) && isSiteAnalyticsSource(second);
    case "action_source":
      return isSiteAnalyticsAction(first) && isSiteAnalyticsSource(second);
    case "action_page":
      return isSiteAnalyticsAction(first) && isSiteAnalyticsAttributionPage(second);
    case "action_device":
      return isSiteAnalyticsAction(first) && isSiteAnalyticsDevice(second);
    case "action_campaign":
      return isSiteAnalyticsAction(first) && isSiteAnalyticsCampaign(second);
  }
  return false;
}

function privacyOrAutomationRequest(request: Request): boolean {
  const userAgent = request.headers.get("user-agent") ?? "";
  const purpose = `${request.headers.get("purpose") ?? ""} ${request.headers.get("sec-purpose") ?? ""}`;
  return request.headers.get("sec-gpc") === "1"
    || request.headers.get("dnt") === "1"
    || BOT_PATTERN.test(userAgent)
    || /prefetch/i.test(purpose);
}

/** The site owner's own browsing would otherwise inflate the report she reads. */
async function ownerRequest(request: Request): Promise<boolean> {
  if (!(request.headers.get("cookie") ?? "").includes(`${SESSION_COOKIE}=`)) return false;
  try {
    const account = await getAccount(request);
    return Boolean(account && isAnalyticsOwner(account));
  } catch {
    return false;
  }
}

/** Campaign and blog post names are open-ended, so only a limited number of new names is accepted each day. */
async function withinOpenLabelLimit(database: D1Database, day: string, events: AnalyticsEvent[]): Promise<AnalyticsEvent[]> {
  const accepted: AnalyticsEvent[] = [];
  for (const event of events) {
    if (!isOpenLabelMetric(event.metric)) {
      accepted.push(event);
      continue;
    }
    const row = await database.prepare(
      `SELECT
         EXISTS(SELECT 1 FROM site_analytics_daily WHERE day = ?1 AND metric = ?2 AND label = ?3) AS known,
         (SELECT COUNT(*) FROM site_analytics_daily WHERE day = ?1 AND metric = ?2) AS labels`,
    ).bind(day, event.metric, event.label).first<{ known: number; labels: number }>();
    if (row && (row.known === 1 || row.labels < SITE_ANALYTICS_OPEN_LABEL_DAILY_LIMIT)) accepted.push(event);
  }
  return accepted;
}

export async function POST(request: Request) {
  if (privacyOrAutomationRequest(request)) return new Response(null, { status: 204 });

  const requestUrl = new URL(request.url);
  const origin = request.headers.get("origin");
  if (origin && origin !== requestUrl.origin) return Response.json({ error: "Invalid origin." }, { status: 403 });
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "same-site" && fetchSite !== "none") {
    return Response.json({ error: "Invalid request." }, { status: 403 });
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > SITE_ANALYTICS_MAX_BYTES) return Response.json({ error: "Request too large." }, { status: 413 });

  let body: { day?: unknown; events?: unknown } | null;
  try {
    body = await request.json() as typeof body;
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }
  if (!body || !validDay(body.day) || !Array.isArray(body.events) || body.events.length < 1 || body.events.length > SITE_ANALYTICS_MAX_EVENTS) {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }
  const day = body.day;
  const submitted: unknown[] = body.events;
  if (!submitted.every(validEvent)) return Response.json({ error: "Invalid request." }, { status: 400 });
  if (await ownerRequest(request)) return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });

  await ensureSiteAnalyticsTables();
  const database = analyticsDatabase();
  const events = await withinOpenLabelLimit(database, day, submitted as AnalyticsEvent[]);
  // Country is counted once per visit and once per action, from Cloudflare's network data rather than anything the browser sends.
  const country = countryFromRequest(request);
  if (country) {
    if (events.some((event) => event.metric === "entry_source")) events.push({ metric: "country", label: country });
    for (const event of events.filter((item) => item.metric === "action")) events.push({ metric: "action_country", label: `${event.label}:${country}` });
  }

  const now = new Date();
  const recordedAt = Math.floor(now.getTime() / 1_000);
  const retentionStart = new Date(now);
  retentionStart.setUTCMonth(retentionStart.getUTCMonth() - 13);
  const statements = events.flatMap((event) => [
    database.prepare(
      `INSERT INTO site_analytics_daily (day, metric, label, count)
       VALUES (?, ?, ?, 1)
       ON CONFLICT(day, metric, label) DO UPDATE SET count = count + 1`,
    ).bind(day, event.metric, event.label),
    database.prepare(
      `INSERT INTO site_analytics_recent (recorded_at, metric, label, count)
       VALUES (?, ?, ?, 1)
       ON CONFLICT(recorded_at, metric, label) DO UPDATE SET count = count + 1`,
    ).bind(recordedAt, event.metric, event.label),
  ]);
  statements.push(
    database.prepare("DELETE FROM site_analytics_daily WHERE day < ?").bind(retentionStart.toISOString().slice(0, 10)),
    database.prepare("DELETE FROM site_analytics_recent WHERE recorded_at < ?").bind(recordedAt - 48 * SITE_ANALYTICS_HOUR_SECONDS),
  );
  await database.batch(statements);

  return new Response(null, {
    status: 204,
    headers: { "cache-control": "no-store" },
  });
}
