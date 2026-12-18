"use client";

import { supportedLanguage } from "./languages";

import type { Language } from "@/lib/inventory";
import {
  campaignFromSearch,
  deviceFromBrowser,
  sourceFromReferrer,
  sourceFromTag,
} from "@/lib/site-analytics-classify";
import {
  isSiteAnalyticsSource,
  type SiteAnalyticsAction,
  type SiteAnalyticsClientMetric,
  type SiteAnalyticsLanguage,
  type SiteAnalyticsPage,
  type SiteAnalyticsSource,
} from "@/lib/site-analytics-config";

type SiteAnalyticsEvent = {
  metric: SiteAnalyticsClientMetric;
  label: string;
};

const SOURCE_KEY = "ri-analytics-source";
const ENTRY_KEY = "ri-analytics-entry-recorded";
/** Holds only a broad category, such as "google", so a later signup credits the source that brought someone here. */
const REMEMBERED_SOURCE_KEY = "ri-analytics-remembered-source";
const REMEMBER_MILLISECONDS = 30 * 24 * 60 * 60 * 1_000;

function privacySignalEnabled(): boolean {
  if (typeof navigator === "undefined") return true;
  const browserNavigator = navigator as Navigator & { globalPrivacyControl?: boolean };
  const browserWindow = window as Window & { doNotTrack?: string };
  return browserNavigator.globalPrivacyControl === true
    || navigator.doNotTrack === "1"
    || browserWindow.doNotTrack === "1"
    || navigator.webdriver === true;
}

function storage(kind: "sessionStorage" | "localStorage"): Storage | null {
  try {
    return window[kind];
  } catch {
    return null;
  }
}

function read(kind: "sessionStorage" | "localStorage", key: string): string | null {
  try {
    return storage(kind)?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function write(kind: "sessionStorage" | "localStorage", key: string, value: string | null): void {
  try {
    if (value === null) storage(kind)?.removeItem(key);
    else storage(kind)?.setItem(key, value);
  } catch {
    // Counting continues without storage; attribution simply falls back to this page.
  }
}

function localDay(): string {
  const now = new Date();
  return `${now.getFullYear().toString().padStart(4, "0")}-${(now.getMonth() + 1).toString().padStart(2, "0")}-${now.getDate().toString().padStart(2, "0")}`;
}

function rememberedSource(): SiteAnalyticsSource | null {
  const raw = read("localStorage", REMEMBERED_SOURCE_KEY);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as { source?: unknown; expires?: unknown };
    if (isSiteAnalyticsSource(value.source) && value.source !== "direct" && typeof value.expires === "number" && value.expires > Date.now()) {
      return value.source;
    }
  } catch {
    // An unreadable value is replaced below.
  }
  write("localStorage", REMEMBERED_SOURCE_KEY, null);
  return null;
}

/** The broad source of this tab's visit, decided once on the first public page. */
function sessionSource(): SiteAnalyticsSource {
  const stored = read("sessionStorage", SOURCE_KEY);
  if (isSiteAnalyticsSource(stored)) return stored;

  const search = new URLSearchParams(window.location.search);
  const source = sourceFromTag(search.get("src"))
    ?? sourceFromTag(search.get("utm_source"))
    ?? sourceFromReferrer(document.referrer, window.location.hostname);
  write("sessionStorage", SOURCE_KEY, source);
  if (source !== "direct") {
    write("localStorage", REMEMBERED_SOURCE_KEY, JSON.stringify({ source, expires: Date.now() + REMEMBER_MILLISECONDS }));
  }
  return source;
}

/** Actions credit the most recent non-direct source from the last 30 days. */
function attributionSource(): SiteAnalyticsSource {
  const current = sessionSource();
  return current === "direct" ? rememberedSource() ?? "direct" : current;
}

function sendEvents(events: SiteAnalyticsEvent[]): void {
  if (typeof window === "undefined" || events.length === 0 || privacySignalEnabled()) return;
  const body = JSON.stringify({ day: localDay(), events });
  void fetch("/api/site-analytics", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
    credentials: "same-origin",
    keepalive: true,
  }).catch(() => undefined);
}

export function recordSitePage(page: SiteAnalyticsPage, language: SiteAnalyticsLanguage, blogSlug?: string | null): void {
  if (typeof window === "undefined" || privacySignalEnabled()) return;
  const source = sessionSource();
  const events: SiteAnalyticsEvent[] = [
    { metric: "page", label: page },
    { metric: "language", label: language },
    { metric: "page_language", label: `${page}:${language}` },
  ];
  if (blogSlug) events.push({ metric: "blog_post", label: blogSlug });
  if (read("sessionStorage", ENTRY_KEY) !== "1") {
    events.push({ metric: "entry_source", label: source });
    events.push({ metric: "entry_page", label: page });
    events.push({ metric: "device", label: deviceFromBrowser(navigator.userAgent, navigator.maxTouchPoints ?? 0) });
    const campaign = campaignFromSearch(new URLSearchParams(window.location.search));
    if (campaign) events.push({ metric: "campaign", label: campaign });
    write("sessionStorage", ENTRY_KEY, "1");
  }
  sendEvents(events);
}

export function recordSiteAction(action: SiteAnalyticsAction): void {
  if (typeof window === "undefined" || privacySignalEnabled()) return;
  const source = attributionSource();
  sendEvents([
    { metric: "action", label: action },
    { metric: "action_source", label: `${action}:${source}` },
  ]);
}

export function analyticsLanguage(language: Language): SiteAnalyticsLanguage {
  return supportedLanguage(language) ?? "en";
}
