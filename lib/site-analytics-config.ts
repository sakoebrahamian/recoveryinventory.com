import { languages } from "./languages";

/** Every public route family. Unknown public paths are counted as "other"; private routes are never counted. */
export const SITE_ANALYTICS_PAGES = [
  "home",
  "pricing",
  "organizations",
  "demo",
  "join",
  "recover",
  "about",
  "contact",
  "learn_hub",
  "learn_step10",
  "learn_step4",
  "learn_honesty",
  "learn_patterns",
  "learn_amends",
  "learn_morning",
  "learn_resources",
  "step10_app",
  "compare_hub",
  "compare_12steps",
  "compare_innerascent",
  "compare_paper",
  "blog_hub",
  "blog_post",
  "privacy",
  "terms",
  "account_deletion",
  "other",
] as const;

export const SITE_ANALYTICS_LANGUAGES = languages;

export const SITE_ANALYTICS_SOURCES = [
  "direct",
  "google",
  "bing",
  "duckduckgo",
  "yahoo",
  "other_search",
  "ai_assistant",
  "facebook",
  "instagram",
  "threads",
  "x",
  "reddit",
  "youtube",
  "linkedin",
  "tiktok",
  "pinterest",
  "email",
  "newsletter",
  "short_link",
  "recovery_partner",
  "other",
] as const;

export const SITE_ANALYTICS_ACTIONS = [
  "demo_open",
  "join_open",
  "membership_view",
  "learn_open",
  "demo_step10",
  "demo_step4",
  "demo_analytics",
  "demo_learning",
  "account_created",
  "checkout_started",
  "membership_activated",
  "contact_sent",
  "language_en",
  "language_es",
  "language_fa",
  "language_fr", "language_pt-BR", "language_ar", "language_de", "language_hy", "language_it", "language_el",
] as const;

export const SITE_ANALYTICS_DEVICES = ["phone", "tablet", "desktop"] as const;

/** Where a visit that led to an action began. "workspace" means it started inside the member area. */
export const SITE_ANALYTICS_ATTRIBUTION_PAGES = [...SITE_ANALYTICS_PAGES, "workspace"] as const;

/** Actions whose visits are broken down by landing page, device, country and campaign in the report. */
export const SITE_ANALYTICS_CONVERSIONS = ["account_created", "checkout_started", "membership_activated"] as const;

/** Metrics a browser may send. Country is added by the server from Cloudflare's network data. */
export const SITE_ANALYTICS_CLIENT_METRICS = [
  "page",
  "language",
  "page_language",
  "entry_source",
  "entry_page",
  "campaign",
  "blog_post",
  "device",
  "landing_source",
  "blog_entry",
  "action",
  "action_source",
  "action_page",
  "action_device",
  "action_campaign",
] as const;
export const SITE_ANALYTICS_METRICS = [...SITE_ANALYTICS_CLIENT_METRICS, "country", "action_country"] as const;

/** Open-ended labels are capped per day so a flood of invented values cannot fill the database. */
export const SITE_ANALYTICS_OPEN_LABEL_DAILY_LIMIT = 200;
export const SITE_ANALYTICS_MAX_EVENTS = 12;
export const SITE_ANALYTICS_MAX_BYTES = 4096;

export type SiteAnalyticsPage = (typeof SITE_ANALYTICS_PAGES)[number];
export type SiteAnalyticsLanguage = (typeof SITE_ANALYTICS_LANGUAGES)[number];
export type SiteAnalyticsSource = (typeof SITE_ANALYTICS_SOURCES)[number];
export type SiteAnalyticsAction = (typeof SITE_ANALYTICS_ACTIONS)[number];
export type SiteAnalyticsDevice = (typeof SITE_ANALYTICS_DEVICES)[number];
export type SiteAnalyticsAttributionPage = (typeof SITE_ANALYTICS_ATTRIBUTION_PAGES)[number];
export type SiteAnalyticsClientMetric = (typeof SITE_ANALYTICS_CLIENT_METRICS)[number];
export type SiteAnalyticsMetric = (typeof SITE_ANALYTICS_METRICS)[number];

function oneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (list as readonly string[]).includes(value);
}

export function isSiteAnalyticsPage(value: unknown): value is SiteAnalyticsPage {
  return oneOf(SITE_ANALYTICS_PAGES, value);
}

export function isSiteAnalyticsLanguage(value: unknown): value is SiteAnalyticsLanguage {
  return oneOf(SITE_ANALYTICS_LANGUAGES, value);
}

export function isSiteAnalyticsSource(value: unknown): value is SiteAnalyticsSource {
  return oneOf(SITE_ANALYTICS_SOURCES, value);
}

export function isSiteAnalyticsAction(value: unknown): value is SiteAnalyticsAction {
  return oneOf(SITE_ANALYTICS_ACTIONS, value);
}

export function isSiteAnalyticsDevice(value: unknown): value is SiteAnalyticsDevice {
  return oneOf(SITE_ANALYTICS_DEVICES, value);
}

export function isSiteAnalyticsAttributionPage(value: unknown): value is SiteAnalyticsAttributionPage {
  return oneOf(SITE_ANALYTICS_ATTRIBUTION_PAGES, value);
}

export function isSiteAnalyticsClientMetric(value: unknown): value is SiteAnalyticsClientMetric {
  return oneOf(SITE_ANALYTICS_CLIENT_METRICS, value);
}

/** Campaign names from tagged links, such as "spring-newsletter" or a one-letter short link. */
export function isSiteAnalyticsCampaign(value: unknown): value is string {
  return typeof value === "string" && /^[a-z0-9][a-z0-9_-]{0,31}$/.test(value);
}

/** Blog post slugs as published in WordPress. Letters may be in any script. */
export function isSiteAnalyticsBlogSlug(value: unknown): value is string {
  return typeof value === "string" && !value.includes(":") && /^[\p{L}\p{M}\p{N}_-]{1,120}$/u.test(value);
}

export function isSiteAnalyticsCountry(value: unknown): value is string {
  return typeof value === "string" && /^[A-Z]{2}$/.test(value) && value !== "XX";
}

export function isOpenLabelMetric(metric: string): boolean {
  return metric === "campaign" || metric === "blog_post" || metric === "blog_entry" || metric === "action_campaign";
}
