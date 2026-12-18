"use client";

import { FullPageLink } from "@/components/recovery/full-page-link";
import { dateTimeFormat, isRtlLanguage, languageLocale, languageNames, supportedLanguage } from "@/lib/languages";
import { translateForLanguage } from "@/lib/localization";
import {
  SITE_ANALYTICS_BILLING_KEYS,
  SITE_ANALYTICS_RECENT_HOURS,
  SITE_ANALYTICS_ACCOUNT_AGE_BUCKETS,
  SITE_ANALYTICS_FREE_PERIOD_BUCKETS,
  type SiteAnalyticsPeriod,
  type SiteAnalyticsReportData,
  type SiteAnalyticsStripeReport,
  type SiteAnalyticsTotals,
} from "@/lib/site-analytics-report";
import * as React from "react";
import { ArrowLeft, BarChart3, Download, Eye, Info, MousePointerClick, RefreshCw, ShieldCheck, UserPlus, Users, WalletCards, X } from "lucide-react";
import { LanguageAvailability } from "./language-availability";
import { MemberHeader } from "./member-header";
import { SiteFooter } from "./site-footer";
import { useLanguage } from "./language-provider";
import { COPY, LABELS, type LabelGroup, type ReportCopy } from "./site-analytics-report-copy";

type Counts = Record<string, number>;
type Grouping = "day" | "week" | "month";
type StatKey = keyof SiteAnalyticsTotals;
type ChartMetric = keyof SiteAnalyticsPeriod;

const STATS = [
  { key: "pageViews", icon: Eye },
  { key: "entries", icon: MousePointerClick },
  { key: "demoVisits", icon: BarChart3 },
  { key: "joinVisits", icon: UserPlus },
  { key: "accounts", icon: UserPlus },
  { key: "checkouts", icon: WalletCards },
  { key: "activations", icon: ShieldCheck },
] as const satisfies ReadonlyArray<{ key: StatKey; icon: unknown }>;

const CHART_METRICS: readonly ChartMetric[] = [...STATS.map(({ key }) => key), "newAccounts", "newSubscriptions"];
const EXACT_METRICS = new Set<ChartMetric>(["newAccounts", "newSubscriptions"]);
const FUNNEL: readonly StatKey[] = ["entries", "demoVisits", "joinVisits", "accounts", "checkouts", "activations"];
const RANGES = [SITE_ANALYTICS_RECENT_HOURS, 7, 30, 90, 395] as const;
const LIST_LIMIT = 8;

function localDay(): string {
  const now = new Date();
  return `${now.getFullYear().toString().padStart(4, "0")}-${(now.getMonth() + 1).toString().padStart(2, "0")}-${now.getDate().toString().padStart(2, "0")}`;
}

function utcDayOffset(day: string, offset: number): string {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function ranked(values: Counts): Array<[string, number]> {
  return Object.entries(values).filter(([, count]) => count > 0).sort((left, right) => right[1] - left[1]);
}

function reportQuery(range: number): string {
  return range === SITE_ANALYTICS_RECENT_HOURS
    ? `hours=${range}`
    : `days=${range}&through=${localDay()}&offset=${-new Date().getTimezoneOffset()}`;
}

const DEMO_SECTIONS = ["demo_step10", "demo_step4", "demo_analytics", "demo_learning"] as const;
const CONVERSION_ACTIONS = ["account_created", "checkout_started", "membership_activated"] as const;

function defaultGrouping(range: number): Grouping {
  if (range >= 395) return "month";
  if (range >= 90) return "week";
  return "day";
}

function emptyPeriod(): SiteAnalyticsPeriod {
  return { pageViews: 0, entries: 0, demoVisits: 0, joinVisits: 0, accounts: 0, checkouts: 0, activations: 0, newAccounts: 0, newSubscriptions: 0 };
}

type PeriodGroup = { id: string; from: string; through: string; totals: SiteAnalyticsPeriod };

/** Combines calendar days into Monday-start weeks or calendar months. */
function groupDays(daily: Array<SiteAnalyticsPeriod & { day: string }>, grouping: Grouping): PeriodGroup[] {
  const groups: PeriodGroup[] = [];
  for (const { day, ...values } of daily) {
    let id = day;
    if (grouping === "week") {
      const weekday = (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7;
      id = utcDayOffset(day, -weekday);
    } else if (grouping === "month") {
      id = day.slice(0, 7);
    }
    let group = groups.at(-1);
    if (!group || group.id !== id) {
      group = { id, from: day, through: day, totals: emptyPeriod() };
      groups.push(group);
    }
    group.through = day;
    for (const key of CHART_METRICS) group.totals[key] += values[key];
  }
  return groups;
}

type DetailRow = readonly [label: string, value: number | string];
type DetailSection = { title: string; rows: DetailRow[] };
type StripeView = "newSubscriptions" | "checkouts" | "cancellations" | "active";

type Detail = {
  title: string;
  total?: number;
  description?: string;
  sections?: DetailSection[];
  /** Exact Stripe details, loaded when the popup opens. */
  stripe?: StripeView;
};

type StripeState = { key: string; data: SiteAnalyticsStripeReport | null };

type TrendBar = {
  id: string;
  title: string;
  tick: string;
  available: boolean;
  totals: SiteAnalyticsPeriod;
};

function SiteAnalyticsTrend({
  bars, metric, metricLabel, title, unavailable, formatNumber, rtl, select,
}: {
  bars: TrendBar[];
  metric: ChartMetric;
  metricLabel: string;
  title: string;
  unavailable: string;
  formatNumber: (count: number) => string;
  rtl: boolean;
  select: (bar: TrendBar) => void;
}) {
  const [focusIndex, setFocusIndex] = React.useState(0);
  const maximum = Math.max(1, ...bars.map((bar) => bar.totals[metric]));
  const ticks = bars.length ? [...new Set(Array.from({ length: 5 }, (_, index) => Math.round(index * (bars.length - 1) / 4)))] : [];

  function moveFocus(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number;
    switch (event.key) {
      case "ArrowLeft": nextIndex = index + (rtl ? 1 : -1); break;
      case "ArrowRight": nextIndex = index + (rtl ? -1 : 1); break;
      case "Home": nextIndex = 0; break;
      case "End": nextIndex = bars.length - 1; break;
      default: return;
    }
    event.preventDefault();
    const buttons = event.currentTarget.parentElement?.querySelectorAll("button");
    buttons?.[Math.max(0, Math.min(bars.length - 1, nextIndex))]?.focus();
  }

  return (
    <div className="site-report-chart-scroll">
      <div style={{ minWidth: `${Math.max(400, bars.length * 12)}px` }}>
        <div className="site-report-chart" role="group" aria-label={title}>
          {bars.map((bar, index) => {
            const count = bar.totals[metric];
            const label = `${bar.title} · ${bar.available ? `${formatNumber(count)} ${metricLabel}` : unavailable}`;
            return (
              <button
                key={bar.id}
                className="site-report-chart-day"
                type="button"
                aria-haspopup="dialog"
                aria-label={label}
                title={label}
                tabIndex={index === focusIndex ? 0 : -1}
                data-empty={count === 0}
                data-unavailable={!bar.available}
                onFocus={() => setFocusIndex(index)}
                onKeyDown={(event) => moveFocus(event, index)}
                onClick={() => select(bar)}
              >
                <i aria-hidden="true" style={{ height: `${Math.max(1, count / maximum * 100)}%` }} />
              </button>
            );
          })}
        </div>
        <div className="site-report-chart-axis" aria-hidden="true">
          {ticks.map((index) => <span key={index}>{bars[index].tick}</span>)}
        </div>
      </div>
    </div>
  );
}

type UsernamesResult = { usernames: string[] } | { error: "denied" | "usernamesFailed" };

function SiteAnalyticsUsernames({ copy }: { copy: ReportCopy }) {
  const dialog = React.useRef<HTMLDialogElement>(null);
  const title = React.useId();
  const [open, setOpen] = React.useState(false);
  const [result, setResult] = React.useState<UsernamesResult | null>(null);

  React.useEffect(() => {
    if (!open) return;
    const controller = new AbortController();

    async function loadUsernames() {
      try {
        const response = await fetch("/api/site-analytics/usernames", { cache: "no-store", signal: controller.signal });
        if (response.status === 401 || response.status === 403) {
          if (!controller.signal.aborted) setResult({ error: "denied" });
          return;
        }
        if (!response.ok) throw new Error("Username list request failed.");
        const data = await response.json() as { usernames: string[] };
        if (!controller.signal.aborted) setResult(data);
      } catch {
        if (!controller.signal.aborted) setResult({ error: "usernamesFailed" });
      }
    }

    void loadUsernames();
    return () => controller.abort();
  }, [open]);

  const usernames = result && "usernames" in result ? result.usernames : null;

  return (
    <>
      <button className="button button-outline" type="button" aria-haspopup="dialog" onClick={() => {
        dialog.current?.showModal();
        setOpen(true);
      }}><Users size={16} aria-hidden="true" />{copy.viewUsernames}</button>
      <dialog ref={dialog} className="site-report-detail" aria-labelledby={title} onClose={() => {
        setOpen(false);
        setResult(null);
      }} onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}>
        <div className="site-report-detail-content">
          <div className="site-report-detail-heading">
            <h2 id={title}>{copy.usernamesTitle}</h2>
            <button type="button" aria-label={copy.close} onClick={() => dialog.current?.close()}><X size={21} aria-hidden="true" /></button>
          </div>
          {open && !result && <p className="site-report-empty" role="status">{copy.usernamesLoading}</p>}
          {open && result && "error" in result && <p className="site-report-error" role="alert">{copy[result.error]}</p>}
          {open && usernames && (usernames.length === 0 ? (
            <p className="site-report-empty" role="status">{copy.usernamesEmpty}</p>
          ) : (
            <ul className="site-report-username-list" role="list">
              {usernames.map((username) => <li key={username}><bdi>{username}</bdi></li>)}
            </ul>
          ))}
        </div>
      </dialog>
    </>
  );
}

function Change({ current, previous, copy, format }: {
  current: number;
  previous: number | null | undefined;
  copy: ReportCopy;
  format: (ratio: number) => string;
}) {
  if (previous === null || previous === undefined) return null;
  if (previous === 0) {
    return current === 0
      ? <small className="site-report-change" data-trend="flat">{copy.noChange}</small>
      : <small className="site-report-change" data-trend="up">{copy.newThisPeriod}</small>;
  }
  const ratio = (current - previous) / previous;
  if (ratio === 0) return <small className="site-report-change" data-trend="flat">{copy.noChange}</small>;
  return <small className="site-report-change" data-trend={ratio > 0 ? "up" : "down"}>{format(ratio)} {copy.vsPrevious}</small>;
}

type ListRow = { key: string; label: string; count: number };

function BreakdownList({ title, rows, copy, formatNumber, select, selectable, showAll, className = "dashboard-card site-report-list", extra }: {
  title: string;
  rows: ListRow[];
  copy: ReportCopy;
  formatNumber: (count: number) => string;
  select?: (row: ListRow) => void;
  selectable?: (row: ListRow) => boolean;
  showAll: (title: string, rows: ListRow[]) => void;
  className?: string;
  extra?: (row: ListRow) => React.ReactNode;
}) {
  const visible = rows.slice(0, LIST_LIMIT);
  return (
    <section className={className}>
      <h2>{title}</h2>
      {rows.length === 0 ? <p className="site-report-empty">{copy.noData}</p> : (
        <>
          <ol>{visible.map((row) => {
            const note = extra?.(row);
            const clickable = select && (selectable?.(row) ?? true);
            const content = (
              <>
                {note ? <span className="site-report-row-label"><bdi>{row.label}</bdi>{note}</span> : <span><bdi>{row.label}</bdi></span>}
                <strong>{formatNumber(row.count)}</strong>
                {clickable && <Info size={15} aria-hidden="true" />}
              </>
            );
            return (
              <li key={row.key}>
                {clickable
                  ? <button type="button" aria-haspopup="dialog" onClick={() => select(row)}>{content}</button>
                  : <div className="site-report-row">{content}</div>}
              </li>
            );
          })}</ol>
          {rows.length > LIST_LIMIT && (
            <button className="site-report-show-all" type="button" aria-haspopup="dialog" onClick={() => showAll(title, rows)}>
              {copy.showAll.replace("{count}", formatNumber(rows.length))}
            </button>
          )}
        </>
      )}
    </section>
  );
}

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll("\"", "\"\"")}"` : text;
}

export function SiteAnalyticsReport() {
  const { language } = useLanguage();
  const copy = COPY[language];
  const labels = LABELS[language];
  const [range, setRange] = React.useState(30);
  const [groupingChoice, setGroupingChoice] = React.useState<Grouping | null>(null);
  const [metric, setMetric] = React.useState<ChartMetric>("pageViews");
  const [report, setReport] = React.useState<SiteAnalyticsReportData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [refreshVersion, setRefreshVersion] = React.useState(0);
  const [detail, setDetail] = React.useState<Detail | null>(null);
  const dialog = React.useRef<HTMLDialogElement>(null);
  const detailTitle = React.useId();
  const metricId = React.useId();
  const grouping = groupingChoice ?? defaultGrouping(range);

  React.useEffect(() => {
    const controller = new AbortController();

    fetch(`/api/site-analytics/report?${reportQuery(range)}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const result = await response.json() as SiteAnalyticsReportData & { error?: string };
        if (!response.ok) {
          throw new Error(response.status === 401 || response.status === 403
            ? copy.denied
            : result.error ? translateForLanguage(language, result.error, copy.failed) : copy.failed);
        }
        if (!controller.signal.aborted) {
          setReport(result);
          setError("");
        }
      })
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : copy.failed);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [copy.denied, copy.failed, language, range, refreshVersion]);

  // Stripe details load only when a billing popup needs them, once per period and refresh.
  const [stripe, setStripe] = React.useState<StripeState | null>(null);
  const stripeKey = `${range}:${refreshVersion}`;
  const needsStripe = Boolean(detail?.stripe) && stripe?.key !== stripeKey;
  React.useEffect(() => {
    if (!needsStripe) return;
    const controller = new AbortController();
    fetch(`/api/site-analytics/stripe?${reportQuery(range)}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Stripe details request failed.");
        const data = await response.json() as SiteAnalyticsStripeReport;
        if (!controller.signal.aborted) setStripe({ key: stripeKey, data });
      })
      .catch(() => {
        if (!controller.signal.aborted) setStripe({ key: stripeKey, data: { available: false, reason: "failed" } });
      });
    return () => controller.abort();
  }, [needsStripe, range, stripeKey]);

  React.useEffect(() => {
    if (detail && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [detail]);

  function chooseRange(nextRange: number) {
    if (nextRange === range) return;
    setLoading(true);
    setError("");
    setReport(null);
    setGroupingChoice(null);
    setRange(nextRange);
  }

  function refreshReport() {
    setLoading(true);
    setError("");
    setRefreshVersion((value) => value + 1);
  }

  const formats = React.useMemo(() => {
    const locale = languageLocale(language);
    let regions: Intl.DisplayNames | null = null;
    let languageDisplay: Intl.DisplayNames | null = null;
    try {
      regions = new Intl.DisplayNames([locale], { type: "region" });
      languageDisplay = new Intl.DisplayNames([locale], { type: "language" });
    } catch {
      // Older browsers fall back to codes and native language names.
    }
    return {
      day: dateTimeFormat(locale, { month: "short", day: "numeric", timeZone: "UTC" }),
      fullDay: dateTimeFormat(locale, { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" }),
      month: dateTimeFormat(locale, { year: "numeric", month: "long", timeZone: "UTC" }),
      shortMonth: dateTimeFormat(locale, { month: "short", timeZone: "UTC" }),
      time: dateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }),
      dateTime: dateTimeFormat(locale, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }),
      number: new Intl.NumberFormat(locale),
      percent: new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1, minimumFractionDigits: 1 }),
      decimal: new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }),
      change: new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0, signDisplay: "exceptZero" }),
      regions,
      languageDisplay,
    };
  }, [language]);

  const formatNumber = (count: number) => formats.number.format(count);
  const formatChange = (ratio: number) => formats.change.format(ratio);
  const formatDay = (day: string, year = false) => (year ? formats.fullDay : formats.day).format(new Date(`${day}T12:00:00Z`));
  const formatTime = (time: string) => formats.dateTime.format(new Date(time));

  function labelFor(group: LabelGroup, key: string): string {
    return labels[group][key] ?? key;
  }

  function languageLabel(code: string): string {
    const supported = supportedLanguage(code);
    if (!supported) return code;
    try {
      return formats.languageDisplay?.of(supported) ?? languageNames[supported];
    } catch {
      return languageNames[supported];
    }
  }

  function actionLabel(key: string): string {
    if (labels.actions[key]) return labels.actions[key];
    const selected = key.startsWith("language_") ? supportedLanguage(key.slice("language_".length)) : null;
    return selected ? copy.languageSelected.replace("{language}", languageLabel(selected)) : key;
  }

  function countryLabel(code: string): string {
    try {
      return formats.regions?.of(code) ?? code;
    } catch {
      return code;
    }
  }

  function metricLabel(key: ChartMetric): string {
    if (key === "newAccounts") return copy.newAccountsExact;
    if (key === "newSubscriptions") return copy.newSubscriptionsExact;
    return copy[key];
  }

  function rowsOf(values: Counts | undefined, label: (key: string) => string): ListRow[] {
    return ranked(values ?? {}).map(([key, count]) => ({ key, label: label(key), count }));
  }

  function section(title: string, values: Counts | undefined, label: (key: string) => string): DetailSection {
    return { title, rows: rowsOf(values, label).map((row) => [row.label, row.count] as const) };
  }

  function showRows(title: string, rows: ListRow[]) {
    setDetail({ title, sections: [{ title, rows: rows.map((row) => [row.label, row.count] as const) }] });
  }

  const sourceLabel = (key: string) => labelFor("sources", key);
  const pageLabel = (key: string) => labelFor("pages", key);
  const deviceLabel = (key: string) => labelFor("devices", key);
  const campaignLabel = (key: string) => key.length === 1 ? `recoveryinventory.com/${key}` : key;
  const accountTypeLabel = (key: string) => labelFor("accountTypes", key);
  const memberLanguageLabel = (key: string) => key === "unknown" ? copy.unknown : languageLabel(key);

  const hourly = report && "hourly" in report ? report : null;
  const daily = report && "daily" in report ? report : null;

  const bars: TrendBar[] = hourly
    ? hourly.hourly.map((period) => ({
        id: period.from,
        title: `${formatTime(period.from)} – ${formatTime(period.through)}`,
        tick: formats.time.format(new Date(period.from)),
        available: EXACT_METRICS.has(metric) || period.through > hourly.range.collectedFrom,
        totals: period,
      }))
    : daily
      ? groupDays(daily.daily, grouping).map((group) => ({
          id: group.id,
          title: grouping === "day"
            ? formatDay(group.from, true)
            : grouping === "week"
              ? copy.weekOf.replace("{date}", `${formatDay(group.from)} – ${formatDay(group.through, true)}`)
              : formats.month.format(new Date(`${group.from}T12:00:00Z`)),
          tick: grouping === "month" ? formats.shortMonth.format(new Date(`${group.from}T12:00:00Z`)) : formatDay(group.from),
          available: true,
          totals: group.totals,
        }))
      : [];

  const chartTitle = hourly ? copy.hourlyTrend : copy.trend;
  const coverageNote = hourly && hourly.range.collectedFrom > hourly.range.from
    ? copy.hourlyStarted.replace("{time}", formatTime(hourly.range.collectedFrom))
    : undefined;
  const rangeText = report
    ? hourly ? `${formatTime(hourly.range.from)} – ${formatTime(hourly.range.through)}` : `${formatDay(report.range.from, true)} – ${formatDay(report.range.through, true)}`
    : "";
  const previous = report?.previous ?? null;
  const previousText = previous
    ? copy.comparedWith.replace("{range}", hourly ? `${formatTime(previous.from)} – ${formatTime(previous.through)}` : `${formatDay(previous.from, true)} – ${formatDay(previous.through, true)}`)
    : copy.noComparison;

  function showChartDetail(bar: TrendBar) {
    setDetail(bar.available || EXACT_METRICS.has(metric)
      ? { title: bar.title, sections: [{ title: chartTitle, rows: CHART_METRICS.map((key) => [metricLabel(key), bar.totals[key]] as const) }] }
      : { title: bar.title, description: copy.hourlyUnavailable });
  }

  const visibleSources = report
    ? Object.keys(report.sources)
      .filter((source) => report.sources[source] > 0 || Object.values(report.actionSources).some((counts) => counts[source] > 0))
      .sort((left, right) => report.sources[right] - report.sources[left])
    : [];

  /** Where the visits behind an action came from, by source, landing page, device, country and campaign. */
  function actionSections(action: string): DetailSection[] {
    if (!report) return [];
    const detail = report.actionDetails[action];
    return [
      section(copy.source, report.actionSources[action], sourceLabel),
      section(copy.landingPage, detail?.pages, pageLabel),
      section(copy.devices, detail?.devices, deviceLabel),
      section(copy.countries, detail?.countries, countryLabel),
      section(copy.campaigns, detail?.campaigns, campaignLabel),
    ];
  }

  function newAccountSections(): DetailSection[] {
    if (!business) return [];
    return [
      { title: copy.exactFromRecords, rows: [[copy.newAccounts, business.newAccounts], [copy.haveSubscribed, business.newAccountsSubscribed]] },
      section(copy.accountTypes, business.newAccountTypes, accountTypeLabel),
      section(copy.memberLanguages, business.newAccountLanguages, memberLanguageLabel),
    ];
  }

  function openAction(action: string, title = actionLabel(action)) {
    if (!report) return;
    const conversion = (CONVERSION_ACTIONS as readonly string[]).includes(action);
    const notes = [
      conversion ? copy.sourceAttribution : null,
      conversion ? copy.visitDetailsNote : null,
      action === "membership_activated" ? copy.promoNote : null,
    ].filter(Boolean).join(" ");
    setDetail({
      title,
      total: report.actions[action] ?? 0,
      description: notes || undefined,
      sections: [...actionSections(action), ...(action === "account_created" ? newAccountSections() : [])],
      stripe: action === "checkout_started" ? "checkouts" : action === "membership_activated" ? "newSubscriptions" : undefined,
    });
  }

  function openStat(key: StatKey) {
    if (!report) return;
    const total = report.totals[key];
    if (key === "pageViews") {
      setDetail({
        title: copy.pageViews,
        total,
        description: report.totals.entries > 0 ? copy.pagesPerEntry.replace("{value}", formats.decimal.format(total / report.totals.entries)) : undefined,
        sections: [section(copy.pages, report.pages, pageLabel), section(copy.languages, report.languages, languageLabel)],
      });
    } else if (key === "entries") {
      setDetail({
        title: copy.entries,
        total,
        description: copy.entriesHelp,
        sections: [
          section(copy.source, report.sources, sourceLabel),
          section(copy.landingPages, report.entryPages, pageLabel),
          section(copy.devices, report.devices, deviceLabel),
          section(copy.countries, report.countries, countryLabel),
          section(copy.campaigns, report.campaigns, campaignLabel),
        ],
      });
    } else if (key === "demoVisits") {
      setDetail({
        title: copy.demoVisits,
        total,
        sections: [
          section(copy.languages, report.pageLanguages.demo, languageLabel),
          section(copy.demoSections, Object.fromEntries(DEMO_SECTIONS.map((action) => [action, report.actions[action] ?? 0])), actionLabel),
          section(copy.demoClickSources, report.actionSources.demo_open, sourceLabel),
        ],
      });
    } else if (key === "joinVisits") {
      setDetail({
        title: copy.joinVisits,
        total,
        sections: [
          section(copy.languages, report.pageLanguages.join, languageLabel),
          section(copy.joinClickSources, report.actionSources.join_open, sourceLabel),
          section(copy.landingPage, report.actionDetails.join_open?.pages, pageLabel),
        ],
      });
    } else {
      const action = key === "accounts" ? "account_created" : key === "checkouts" ? "checkout_started" : "membership_activated";
      openAction(action, copy[key]);
    }
  }

  /** Entries and actions for one device, country or campaign. */
  function openSegment(title: string, entries: number, pick: (action: string) => number) {
    if (!report) return;
    const actions = Object.fromEntries(Object.keys(report.actionDetails).map((action) => [action, pick(action)]));
    setDetail({
      title,
      description: copy.visitDetailsNote,
      sections: [
        { title: copy.visits, rows: [[copy.entries, entries]] },
        section(copy.actions, actions, actionLabel),
      ],
    });
  }

  function openSource(source: string) {
    if (!report) return;
    const trackedActions = Object.fromEntries(Object.entries(report.actionSources).map(([action, counts]) => [action, counts[source]]));
    const landing = Object.fromEntries(Object.entries(report.landingSources).map(([page, counts]) => [page, counts[source] ?? 0]));
    setDetail({
      title: sourceLabel(source),
      total: report.sources[source],
      description: copy.sourceAttribution,
      sections: [section(copy.landingPages, landing, pageLabel), section(copy.actions, trackedActions, actionLabel)],
    });
  }

  const breakdownLists = report && [
    {
      title: copy.pages,
      rows: rowsOf(report.pages, pageLabel),
      select: (row: ListRow) => setDetail({
        title: row.label,
        total: row.count,
        sections: [
          section(copy.languages, report.pageLanguages[row.key], languageLabel),
          section(copy.startedHereBySource, report.landingSources[row.key], sourceLabel),
        ],
      }),
    },
    {
      title: copy.landingPages,
      rows: rowsOf(report.entryPages, pageLabel),
      select: (row: ListRow) => setDetail({ title: row.label, total: row.count, sections: [section(copy.startedHereBySource, report.landingSources[row.key], sourceLabel)] }),
    },
    {
      title: copy.languages,
      rows: rowsOf(report.languages, languageLabel),
      select: (row: ListRow) => {
        const switches = report.actions[`language_${row.key}`] ?? 0;
        setDetail({
          title: row.label,
          total: row.count,
          description: switches > 0 ? copy.switchedTo.replace("{count}", formatNumber(switches)) : undefined,
          sections: [section(copy.pages, Object.fromEntries(Object.entries(report.pageLanguages).map(([page, counts]) => [page, counts[row.key]])), pageLabel)],
        });
      },
    },
    { title: copy.actions, rows: rowsOf(report.actions, actionLabel), select: (row: ListRow) => openAction(row.key) },
    {
      title: copy.devices,
      rows: rowsOf(report.devices, deviceLabel),
      select: (row: ListRow) => openSegment(row.label, row.count, (action) => report.actionDetails[action]?.devices[row.key] ?? 0),
    },
    {
      title: copy.countries,
      rows: rowsOf(report.countries, countryLabel),
      select: (row: ListRow) => openSegment(row.label, row.count, (action) => report.actionDetails[action]?.countries[row.key] ?? 0),
    },
    {
      // One-letter campaigns come from short links such as recoveryinventory.com/a.
      title: copy.campaigns,
      rows: rowsOf(report.campaigns, campaignLabel),
      select: (row: ListRow) => openSegment(row.label, row.count, (action) => report.actionDetails[action]?.campaigns[row.key] ?? 0),
    },
    {
      title: copy.blogPosts,
      rows: rowsOf(report.blogPosts, (key) => key.replaceAll("-", " ")),
      select: (row: ListRow) => setDetail({
        title: row.label,
        sections: [{ title: copy.blogPosts, rows: [[copy.views, row.count], [copy.visitsStartedHere, report.blogEntries[row.key] ?? 0]] }],
      }),
    },
  ];

  const business = report?.business;
  const stripeBilling: Partial<Record<string, StripeView>> = { newSubscriptions: "newSubscriptions", cancellations: "cancellations" };
  const businessLists = report && business && [
    {
      title: copy.billing,
      rows: SITE_ANALYTICS_BILLING_KEYS.map((key) => ({ key, label: labelFor("billing", key), count: business.billing[key] })),
      extra: (row: ListRow) => <Change current={row.count} previous={previous?.billing[row.key as keyof typeof business.billing]} copy={copy} format={formatChange} />,
      select: (row: ListRow) => setDetail({ title: row.label, total: row.count, stripe: stripeBilling[row.key] }),
      selectable: (row: ListRow) => Boolean(stripeBilling[row.key]),
    },
    { title: copy.subscriptionStatus, rows: rowsOf(business.subscriptionStatuses, (key) => labelFor("statuses", key)) },
    { title: copy.accountTypes, rows: rowsOf(business.accountTypes, accountTypeLabel) },
    { title: copy.memberLanguages, rows: rowsOf(business.memberLanguages, memberLanguageLabel) },
  ];

  const businessTiles = business && [
    {
      label: copy.accountsTotal,
      value: business.accountsTotal,
      earlier: null,
      open: () => {
        const share = business.accountsTotal > 0 ? ` (${formats.percent.format(business.everSubscribed / business.accountsTotal)})` : "";
        const history: DetailRow[] = [[copy.everSubscribed, `${formatNumber(business.everSubscribed)}${share}`]];
        if (business.pendingDeletion !== null) history.push([copy.pendingDeletion, business.pendingDeletion]);
        setDetail({
          title: copy.accountsTotal,
          total: business.accountsTotal,
          description: copy.accountsTotalHelp,
          sections: [
            {
              title: copy.accountAge,
              rows: SITE_ANALYTICS_ACCOUNT_AGE_BUCKETS.map((key) => [labelFor("accountAges", key), business.accountAges[key] ?? 0] as const),
            },
            { title: copy.accountHistory, rows: history },
            section(copy.subscriptionStatus, business.subscriptionStatuses, (key) => labelFor("statuses", key)),
            section(copy.accountTypes, business.accountTypes, accountTypeLabel),
            section(copy.memberLanguages, business.memberLanguages, memberLanguageLabel),
          ],
        });
      },
    },
    {
      label: copy.newAccounts,
      value: business.newAccounts,
      earlier: previous?.newAccounts,
      open: () => setDetail({ title: copy.newAccounts, total: business.newAccounts, sections: newAccountSections() }),
    },
    {
      label: copy.activeSubscribers,
      value: business.activeSubscribers,
      earlier: null,
      open: () => setDetail({ title: copy.activeSubscribers, total: business.activeSubscribers, stripe: "active" }),
    },
    {
      label: copy.freePeriod,
      value: business.freePeriod,
      earlier: null,
      open: () => setDetail({
        title: copy.freePeriod,
        total: business.freePeriod,
        sections: [{
          title: copy.daysSinceSignup,
          rows: SITE_ANALYTICS_FREE_PERIOD_BUCKETS.map((key) => [labelFor("freeAges", key), business.freePeriodAges[key] ?? 0] as const),
        }],
      }),
    },
  ];

  function renderSections(sections: DetailSection[], showEmpty: boolean) {
    const filled = sections.filter((item) => item.rows.length > 0);
    if (filled.length === 0) return showEmpty ? <p className="site-report-empty">{copy.noData}</p> : null;
    return filled.map((item, index) => (
      <section className="site-report-detail-section" key={`${item.title}:${index}`}>
        <h3>{item.title}</h3>
        <dl>{item.rows.map(([label, value], row) => (
          <div key={`${label}:${row}`}><dt><bdi>{label}</bdi></dt><dd>{typeof value === "number" ? formatNumber(value) : value}</dd></div>
        ))}</dl>
      </section>
    ));
  }

  function renderStripe(view: StripeView) {
    const current = stripe?.key === stripeKey ? stripe.data : null;
    if (!current) return <p className="site-report-empty" role="status">{copy.stripeLoading}</p>;
    if (!current.available) {
      return <p className="site-report-empty">{current.reason === "not_configured" ? copy.stripeNotConfigured : copy.stripeFailed}</p>;
    }
    let money = (cents: number) => formatNumber(cents / 100);
    try {
      const currency = new Intl.NumberFormat(languageLocale(language), { style: "currency", currency: current.currency.toUpperCase() });
      money = (cents: number) => currency.format(cents / 100);
    } catch {
      // An unknown currency code falls back to a plain number.
    }
    const plans = (values: Counts) => section(copy.plan, values, (key) => labelFor("plans", key));
    let sections: DetailSection[];
    if (view === "newSubscriptions") {
      const data = current.newSubscriptions;
      sections = [
        { title: copy.fromStripe, rows: [[copy.stripeNewSubscriptions, data.total], [copy.yearlyValue, money(data.yearlyValue)]] },
        section(copy.paidOrFree, data.kinds, (key) => labelFor("kinds", key)),
        plans(data.plans),
        section(copy.promotionCodes, data.promotionCodes, (key) => labelFor("promotions", key)),
        section(copy.timeToSubscribe, data.timeToSubscribe, (key) => labelFor("timing", key)),
        section(copy.statusNow, data.statuses, (key) => labelFor("statuses", key)),
        section(copy.memberLanguages, data.languages, memberLanguageLabel),
        section(copy.accountTypes, data.accountTypes, accountTypeLabel),
      ];
    } else if (view === "checkouts") {
      const data = current.checkouts;
      sections = [
        { title: copy.fromStripe, rows: [[copy.checkoutsOpened, data.total]] },
        section(copy.outcome, data.outcomes, (key) => labelFor("outcomes", key)),
        plans(data.plans),
      ];
    } else if (view === "cancellations") {
      const data = current.cancellations;
      sections = [
        { title: copy.fromStripe, rows: [[copy.stripeCancellations, data.total]] },
        plans(data.plans),
        section(copy.tenure, data.tenure, (key) => labelFor("tenure", key)),
        section(copy.reasons, data.reasons, (key) => labelFor("reasons", key)),
      ];
    } else {
      const data = current.active;
      sections = [
        { title: copy.fromStripe, rows: [[copy.stripeActive, data.total], [copy.monthlyValue, money(data.monthlyValue)], [copy.setToCancel, data.setToCancel]] },
        plans(data.plans),
        section(copy.paidOrFree, data.kinds, (key) => labelFor("kinds", key)),
        section(copy.statusNow, data.statuses, (key) => labelFor("statuses", key)),
      ];
    }
    return (
      <>
        {current.partial && <p className="site-report-detail-description">{copy.stripePartial}</p>}
        {renderSections(sections, true)}
      </>
    );
  }

  function downloadCsv() {
    if (!report || !business || !breakdownLists || !businessLists) return;
    const lines: Array<Array<string | number>> = [
      [copy.csvRange, rangeText],
      [],
      [copy.csvRange, ...CHART_METRICS.map(metricLabel)],
      ...bars.map((bar) => [bar.title, ...CHART_METRICS.map((key) => bar.totals[key])]),
      [],
      [copy.csvSection, copy.csvItem, copy.csvCount],
      ...STATS.map(({ key }) => [copy.title, copy[key], report.totals[key]]),
      [copy.business, copy.accountsTotal, business.accountsTotal],
      [copy.business, copy.newAccounts, business.newAccounts],
      [copy.business, copy.activeSubscribers, business.activeSubscribers],
      [copy.business, copy.freePeriod, business.freePeriod],
      ...businessLists.flatMap(({ title, rows }) => rows.map((row) => [title, row.label, row.count])),
      ...rowsOf(report.sources, sourceLabel).map((row) => [copy.sourceQuality, row.label, row.count]),
      ...breakdownLists.flatMap(({ title, rows }) => rows.map((row) => [title, row.label, row.count])),
    ];
    const csv = "\uFEFF" + lines.map((line) => line.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `recoveryinventory-audience-${report.range.from.slice(0, 10)}-to-${report.range.through.slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const showAll = (title: string, rows: ListRow[]) => showRows(title, rows);
  const funnelSteps = report ? FUNNEL.map((key) => ({ key, count: report.totals[key] })) : [];
  const funnelBase = report?.totals.entries ?? 0;

  return (
    <main className="member-page site-analytics-page">
      <MemberHeader canSignOut={Boolean(report)} />
      <LanguageAvailability />
      <div className="site-report-shell">
        <FullPageLink className="site-report-back" href="/app"><ArrowLeft size={16} />{copy.back}</FullPageLink>
        <div className="site-report-heading">
          <div><span>{copy.eyebrow}</span><h1>{copy.title}</h1><p>{copy.intro}</p></div>
          <div className="dashboard-heading-actions">
            {report && !error && <SiteAnalyticsUsernames copy={copy} />}
            {report && !error && <button className="button button-outline" type="button" onClick={downloadCsv}><Download size={16} aria-hidden="true" />{copy.downloadCsv}</button>}
            <button className="button button-outline" type="button" onClick={refreshReport} disabled={loading}><RefreshCw size={16} />{copy.refresh}</button>
          </div>
        </div>
        <div className="site-report-ranges" role="group" aria-label={copy.title}>
          {RANGES.map((value) => {
            const label = value === SITE_ANALYTICS_RECENT_HOURS ? copy.last24 : value === 7 ? copy.days7 : value === 30 ? copy.days30 : value === 90 ? copy.days90 : copy.months13;
            return <button key={value} type="button" aria-pressed={range === value} onClick={() => chooseRange(value)}>{label}</button>;
          })}
        </div>

        {loading && !report ? (
          <div className="loading-panel" role="status"><div><div className="spinner" /><p>{copy.loading}</p></div></div>
        ) : error ? (
          <div className="site-report-error" role="alert">{error}</div>
        ) : report && breakdownLists && business && businessLists && businessTiles && (
          <div aria-busy={loading}>
            <div className="site-report-meta">
              <p>{rangeText}</p>
              <p>{previousText}</p>
              <p>{copy.detailHelp}</p>
            </div>
            {coverageNote && <p className="site-report-coverage"><Info size={17} aria-hidden="true" />{coverageNote}</p>}

            <section className="site-report-stats" aria-label={copy.title}>
              {STATS.map(({ key, icon: Icon }) => {
                return (
                  <button key={key} type="button" aria-haspopup="dialog" onClick={() => openStat(key)}>
                    <Icon size={19} aria-hidden="true" />
                    <Info className="site-report-card-info" size={16} aria-hidden="true" />
                    <strong>{formatNumber(report.totals[key])}</strong>
                    <span>{copy[key]}</span>
                    <Change current={report.totals[key]} previous={previous?.totals?.[key]} copy={copy} format={formatChange} />
                  </button>
                );
              })}
            </section>

            <section className="dashboard-card site-report-trend">
              <div className="site-report-section-heading">
                <div><h2>{chartTitle}</h2><p>{copy.activityHelp}</p></div>
              </div>
              <div className="site-report-controls">
                <label htmlFor={metricId}>
                  <span>{copy.chartMetric}</span>
                  <select id={metricId} value={metric} onChange={(event) => setMetric(event.target.value as ChartMetric)}>
                    {CHART_METRICS.map((key) => <option key={key} value={key}>{metricLabel(key)}</option>)}
                  </select>
                </label>
                {daily && (
                  <div className="site-report-ranges site-report-grouping" role="group" aria-label={copy.groupBy}>
                    {([["day", copy.groupDay], ["week", copy.groupWeek], ["month", copy.groupMonth]] as const).map(([value, label]) => (
                      <button key={value} type="button" aria-pressed={grouping === value} onClick={() => setGroupingChoice(value)}>{label}</button>
                    ))}
                  </div>
                )}
              </div>
              {bars.every((bar) => bar.totals[metric] === 0) && <p className="site-report-empty">{copy.noData}</p>}
              <SiteAnalyticsTrend
                key={`${report.range.from}:${grouping}`}
                bars={bars}
                metric={metric}
                metricLabel={metricLabel(metric)}
                title={chartTitle}
                unavailable={copy.hourlyUnavailable}
                formatNumber={formatNumber}
                rtl={isRtlLanguage(language)}
                select={showChartDetail}
              />
            </section>

            <section className="dashboard-card site-report-funnel">
              <div className="site-report-section-heading"><div><h2>{copy.funnel}</h2><p>{copy.funnelHelp}</p></div></div>
              <ol>
                {funnelSteps.map(({ key, count }, index) => {
                  const before = index > 0 ? funnelSteps[index - 1].count : 0;
                  const width = funnelBase > 0 ? Math.min(100, count / funnelBase * 100) : 0;
                  const shares = [
                    index > 0 && funnelBase > 0 ? copy.ofEntries.replace("{percent}", formats.percent.format(count / funnelBase)) : null,
                    index > 1 && before > 0 ? copy.ofPrevious.replace("{percent}", formats.percent.format(count / before)) : null,
                  ].filter(Boolean).join(" · ");
                  return (
                    <li key={key}>
                      <div className="site-report-funnel-label"><span>{copy[key]}</span><strong>{formatNumber(count)}</strong></div>
                      <div className="site-report-funnel-bar" aria-hidden="true"><i style={{ inlineSize: `${count > 0 ? Math.max(1, width) : 0}%` }} /></div>
                      {shares && <p>{shares}</p>}
                    </li>
                  );
                })}
              </ol>
            </section>

            <section className="dashboard-card site-report-business">
              <div className="site-report-section-heading"><div><h2>{copy.business}</h2><p>{copy.businessHelp}</p></div></div>
              <div className="site-report-business-stats">
                {businessTiles.map(({ label, value, earlier, open }) => (
                  <button key={label} type="button" aria-haspopup="dialog" onClick={open}>
                    <strong>{formatNumber(value)}</strong>
                    <span>{label}</span>
                    {earlier !== null && <Change current={value} previous={earlier} copy={copy} format={formatChange} />}
                    <Info className="site-report-card-info" size={16} aria-hidden="true" />
                  </button>
                ))}
              </div>
              <div className="site-report-business-lists">
                {businessLists.map(({ title, rows, extra, select, selectable }) => (
                  <BreakdownList
                    key={title}
                    className="site-report-list site-report-sublist"
                    title={title}
                    rows={extra ? rows : rows.filter((row) => row.count > 0)}
                    copy={copy}
                    formatNumber={formatNumber}
                    select={select}
                    selectable={selectable}
                    showAll={showAll}
                    extra={extra}
                  />
                ))}
              </div>
            </section>

            <div className="site-report-breakdowns">
              {breakdownLists.map(({ title, rows, select }) => (
                <BreakdownList key={title} title={title} rows={rows} copy={copy} formatNumber={formatNumber} select={select} showAll={showAll} />
              ))}
            </div>

            <section className="dashboard-card site-report-sources">
              <div className="site-report-section-heading"><div><h2>{copy.sourceQuality}</h2><p>{copy.sourceHelp} {copy.sourceAttribution}</p></div></div>
              {visibleSources.length === 0 ? <p className="site-report-empty">{copy.noData}</p> : (
                <div className="site-report-table-scroll">
                  <table>
                    <thead><tr><th scope="col">{copy.source}</th><th scope="col">{copy.visits}</th><th scope="col">{copy.demo}</th><th scope="col">{copy.created}</th><th scope="col">{copy.checkoutsColumn}</th><th scope="col">{copy.active}</th><th scope="col">{copy.rate}</th></tr></thead>
                    <tbody>{visibleSources.map((source) => {
                      const entries = report.sources[source];
                      const activations = report.actionSources.membership_activated[source];
                      return (
                        <tr key={source}>
                          <th scope="row">
                            <button type="button" aria-haspopup="dialog" onClick={() => openSource(source)}>{sourceLabel(source)}<Info size={15} aria-hidden="true" /></button>
                          </th>
                          <td>{formatNumber(entries)}</td>
                          <td>{formatNumber(report.actionSources.demo_open[source])}</td>
                          <td>{formatNumber(report.actionSources.account_created[source])}</td>
                          <td>{formatNumber(report.actionSources.checkout_started[source])}</td>
                          <td>{formatNumber(activations)}</td>
                          <td>{entries > 0 ? formats.percent.format(activations / entries) : "—"}</td>
                        </tr>
                      );
                    })}</tbody>
                  </table>
                </div>
              )}
            </section>

            <aside className="site-report-privacy"><ShieldCheck size={21} aria-hidden="true" /><div><strong>{copy.privateNote}</strong><p>{copy.privateText}</p></div></aside>
          </div>
        )}
      </div>

      <dialog ref={dialog} className="site-report-detail" aria-labelledby={detailTitle} onClose={() => setDetail(null)} onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}>
        {detail && (
          <div className="site-report-detail-content">
            <div className="site-report-detail-heading">
              <h2 id={detailTitle}>{detail.title}</h2>
              <button type="button" aria-label={copy.close} onClick={() => dialog.current?.close()}><X size={21} aria-hidden="true" /></button>
            </div>
            {detail.total !== undefined && <p className="site-report-detail-total">{formatNumber(detail.total)}</p>}
            {detail.description && <p className="site-report-detail-description">{detail.description}</p>}
            {detail.sections && renderSections(detail.sections, !detail.stripe)}
            {detail.stripe && renderStripe(detail.stripe)}
          </div>
        )}
      </dialog>
      <SiteFooter />
    </main>
  );
}
