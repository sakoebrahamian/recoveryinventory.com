import {
  isSiteAnalyticsBlogSlug,
  isSiteAnalyticsCampaign,
  isSiteAnalyticsCountry,
  isSiteAnalyticsSource,
  type SiteAnalyticsAction,
  type SiteAnalyticsDevice,
  type SiteAnalyticsPage,
  type SiteAnalyticsSource,
} from "./site-analytics-config";

/** Pure helpers shared by the browser tracker, the collection endpoint and the tests. */

const LOCALE_PREFIXES = new Set(["es", "fa", "fr", "pt-br", "ar", "de", "hy", "it", "el"]);

const EXACT_PAGES: Record<string, SiteAnalyticsPage> = {
  "/": "home",
  "/pricing": "pricing",
  "/organizations": "organizations",
  "/demo": "demo",
  "/join": "join",
  "/recover": "recover",
  "/about": "about",
  "/contact": "contact",
  "/learn": "learn_hub",
  "/learn/step-10-daily-inventory": "learn_step10",
  "/learn/step-4-personal-inventory": "learn_step4",
  "/learn/dishonesty-to-honesty": "learn_honesty",
  "/learn/working-with-recurring-patterns": "learn_patterns",
  "/learn/preparing-for-amends": "learn_amends",
  "/learn/morning-reflection-habit": "learn_morning",
  "/learn/fellowship-resources": "learn_resources",
  "/step-10-daily-inventory-app": "step10_app",
  "/vs": "compare_hub",
  "/vs/12steps-online": "compare_12steps",
  "/vs/innerascent": "compare_innerascent",
  "/vs/pen-and-paper": "compare_paper",
  "/blog": "blog_hub",
  "/privacy": "privacy",
  "/terms": "terms",
  "/account-deletion": "account_deletion",
};

/** Pages that exist only in English; a translated prefix in front of them is not a real page. */
const ENGLISH_ONLY = new Set(["/", "/pricing", "/demo", "/join", "/recover", "/privacy", "/terms", "/account-deletion"]);

export type SiteAnalyticsPageMatch = { page: SiteAnalyticsPage; blogPost: boolean };

/**
 * Maps a pathname to a page family. Private routes (the member workspace, APIs and
 * contact reply links) return null and are never counted.
 */
export function pageFromPath(pathname: string): SiteAnalyticsPageMatch | null {
  if (typeof pathname !== "string" || !pathname.startsWith("/")) return null;
  const trimmed = pathname.replace(/\/+$/, "") || "/";
  const segments = trimmed.split("/");
  const localized = LOCALE_PREFIXES.has(segments[1]?.toLowerCase() ?? "");
  const path = localized ? "/" + segments.slice(2).join("/") : trimmed;
  const normalized = path === "/" ? "/" : path.replace(/\/+$/, "");

  if (/^\/(?:app|api)(?:\/|$)/i.test(normalized)) return null;
  if (/^\/contact\/./i.test(normalized)) return null;

  if (/^\/blog\/[^/]+$/.test(normalized)) return { page: "blog_post", blogPost: true };
  const page = EXACT_PAGES[normalized];
  if (!page || (localized && ENGLISH_ONLY.has(normalized))) return { page: "other", blogPost: false };
  return { page, blogPost: false };
}

export function actionFromLink(url: URL, origin: string): SiteAnalyticsAction | null {
  if (url.origin !== origin) return null;
  if (url.pathname === "/demo") return "demo_open";
  if (url.pathname === "/join") return "join_open";
  if (url.pathname === "/pricing" || url.pathname === "/subscribe" || ((url.pathname === "/" || url.pathname === "") && url.hash === "#membership")) return "membership_view";
  if (/^\/(?:(?:es|fa|fr|pt-br|ar|de|hy|it|el)\/)?learn(?:\/|$)/i.test(url.pathname)) return "learn_open";
  return null;
}

const TAG_ALIASES: Record<string, SiteAnalyticsSource> = {
  heycatch: "short_link",
  short: "short_link",
  shortlink: "short_link",
  qr: "short_link",
  fb: "facebook",
  ig: "instagram",
  twitter: "x",
  yt: "youtube",
  li: "linkedin",
  pin: "pinterest",
  mail: "email",
  "e-mail": "email",
  gmail: "email",
  partner: "recovery_partner",
  chatgpt: "ai_assistant",
  openai: "ai_assistant",
  perplexity: "ai_assistant",
  claude: "ai_assistant",
  gemini: "ai_assistant",
  copilot: "ai_assistant",
  ddg: "duckduckgo",
};

/** A source written into a link, such as ?src=newsletter or ?utm_source=instagram. */
export function sourceFromTag(value: string | null | undefined): SiteAnalyticsSource | null {
  if (typeof value !== "string") return null;
  const tag = value.trim().toLowerCase();
  if (!tag || tag === "direct") return null;
  if (isSiteAnalyticsSource(tag)) return tag;
  return TAG_ALIASES[tag] ?? null;
}

/** The campaign of a tagged link. Untagged or malformed values are ignored. */
export function campaignFromSearch(search: URLSearchParams): string | null {
  const value = (search.get("utm_campaign") ?? search.get("campaign") ?? "").trim().toLowerCase();
  return isSiteAnalyticsCampaign(value) ? value : null;
}

function under(host: string, domains: readonly string[]): boolean {
  return domains.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

const AI_ASSISTANTS = [
  "chatgpt.com", "chat.openai.com", "openai.com", "perplexity.ai", "claude.ai", "gemini.google.com", "bard.google.com",
  "copilot.microsoft.com", "copilot.cloud.microsoft", "you.com", "poe.com", "deepseek.com", "meta.ai", "grok.com", "chat.mistral.ai", "phind.com",
] as const;
const EMAIL_CLIENTS = [
  "mail.google.com", "inbox.google.com", "outlook.live.com", "outlook.office.com", "outlook.office365.com", "mail.yahoo.com", "mail.aol.com",
  "mail.proton.me", "mail.protonmail.com", "mail.zoho.com", "mail.yandex.ru", "mail.ru", "fastmail.com", "icloud.com",
] as const;
const OTHER_SEARCH = [
  "ecosia.org", "search.brave.com", "ya.ru", "baidu.com", "startpage.com", "qwant.com", "naver.com", "seznam.cz",
  "ask.com", "sogou.com", "so.com", "kagi.com", "mojeek.com", "search.aol.com", "aol.com",
] as const;
const ANDROID_APPS: Record<string, SiteAnalyticsSource> = {
  "com.google.android.googlequicksearchbox": "google",
  "com.google.android.gm": "email",
  "com.microsoft.office.outlook": "email",
  "com.facebook.katana": "facebook",
  "com.facebook.orca": "facebook",
  "com.instagram.android": "instagram",
  "com.instagram.barcelona": "threads",
  "com.twitter.android": "x",
  "com.reddit.frontpage": "reddit",
  "com.google.android.youtube": "youtube",
  "com.linkedin.android": "linkedin",
  "com.zhiliaoapp.musically": "tiktok",
  "com.pinterest": "pinterest",
  "com.openai.chatgpt": "ai_assistant",
  "com.anthropic.claude": "ai_assistant",
  "com.duckduckgo.mobile.android": "duckduckgo",
};

export function sourceFromHost(hostname: string): SiteAnalyticsSource {
  const host = hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  // Checked before search engines so gemini.google.com and mail.google.com are not counted as Google Search.
  if (under(host, AI_ASSISTANTS)) return "ai_assistant";
  if (under(host, EMAIL_CLIENTS)) return "email";
  if (/(?:^|\.)google\.(?:[a-z]{2,3}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(host)) return "google";
  if (under(host, ["bing.com"])) return "bing";
  if (under(host, ["duckduckgo.com"])) return "duckduckgo";
  if (/(?:^|\.)yahoo\.(?:[a-z]{2,3}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(host)) return "yahoo";
  if (under(host, OTHER_SEARCH) || /(?:^|\.)yandex\.[a-z.]+$/.test(host)) return "other_search";
  if (under(host, ["facebook.com", "fb.com", "fb.me", "messenger.com"])) return "facebook";
  if (under(host, ["instagram.com"])) return "instagram";
  if (under(host, ["threads.net", "threads.com"])) return "threads";
  if (under(host, ["x.com", "twitter.com", "t.co"])) return "x";
  if (under(host, ["reddit.com", "redd.it"])) return "reddit";
  if (under(host, ["youtube.com", "youtu.be"])) return "youtube";
  if (under(host, ["linkedin.com", "lnkd.in"])) return "linkedin";
  if (under(host, ["tiktok.com"])) return "tiktok";
  if (under(host, ["pin.it"]) || /(?:^|\.)pinterest\.[a-z.]+$/.test(host)) return "pinterest";
  return "other";
}

function sameSite(host: string, ownHost: string): boolean {
  const strip = (value: string) => value.toLowerCase().replace(/^www\./, "");
  const visited = strip(host);
  const own = strip(ownHost);
  return visited === own || visited.endsWith(`.${own}`);
}

/** Pages a member passes through while paying. Coming back from them is part of the same visit. */
const PAYMENT_PAGES = ["stripe.com", "stripe.network", "link.com", "paypal.com", "pay.google.com"] as const;

/** Only a broad category is kept; the referring address itself is never stored. */
export function sourceFromReferrer(referrer: string, ownHost: string): SiteAnalyticsSource {
  if (!referrer) return "direct";
  let url: URL;
  try {
    url = new URL(referrer);
  } catch {
    return "other";
  }
  if (url.protocol === "android-app:") return ANDROID_APPS[url.hostname.toLowerCase()] ?? "other";
  if (url.protocol !== "http:" && url.protocol !== "https:") return "other";
  if (sameSite(url.hostname, ownHost)) return "direct";
  if (under(url.hostname.toLowerCase(), PAYMENT_PAGES)) return "direct";
  return sourceFromHost(url.hostname);
}

export function deviceFromBrowser(userAgent: string, touchPoints = 0): SiteAnalyticsDevice {
  // iPadOS reports a Mac user agent; touch support tells them apart.
  if (/Macintosh/i.test(userAgent) && touchPoints > 1) return "tablet";
  if (/iPad|Tablet|PlayBook|Silk|Kindle/i.test(userAgent) || (/Android/i.test(userAgent) && !/Mobile/i.test(userAgent))) return "tablet";
  if (/Mobi|iPhone|iPod|Android|Windows Phone/i.test(userAgent)) return "phone";
  return "desktop";
}

/** Country code from Cloudflare's network data. The IP address is never read or stored. */
export function countryFromRequest(request: Request): string | null {
  const cf = (request as Request & { cf?: { country?: unknown } }).cf;
  const value = typeof cf?.country === "string" ? cf.country : request.headers.get("cf-ipcountry");
  const country = value?.trim().toUpperCase() ?? "";
  return isSiteAnalyticsCountry(country) ? country : null;
}

export function blogSlugFromMarker(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const slug = value.trim().toLowerCase();
  return isSiteAnalyticsBlogSlug(slug) ? slug : null;
}
