"use client";

import { useJournalToday } from "./journal-today";

import { dateTimeFormat } from "@/lib/languages";
import { localizedText } from "@/lib/localization";

import { languageLocale } from "@/lib/languages";

import * as React from "react";
import { BarChart3, CalendarCheck2, Copy, FileDown, Flame, RefreshCw, Share2, ShieldCheck, Target, TrendingUp, } from "lucide-react";
import { formatDisplayDate, principleCategories, questionWithPrinciple, step10Questions } from "@/lib/inventory";
import { createDemoAnalytics, dateBefore } from "./demo-analytics";
import { PracticeComparisons } from "./practice-comparisons";
import { step10Trends } from "@/lib/step10-detail";
import { buildStep10Trends } from "@/lib/step10-trends";
import { fillTemplate } from "@/lib/step10-visuals";
import { Step10HeroChart } from "./step10-hero-chart";
import { Step10HowWeCount } from "./step10-how-we-count";
import { Step10WhatChanged } from "./step10-what-changed";
import { formatStep10SponsorReport } from "@/lib/step10-report";
import { copyStep10Report, shareStep10Report } from "@/lib/step10-share";
import { Step10AnalyticsDetail, Step10PeriodComparison } from "./step10-analytics-detail";
import { Step10TrendInsights } from "./step10-trend-insights";
import { useLanguage } from "./language-provider";
import type { Step10Data } from "./step10-inventory";
import { Step10PatternSummary } from "./step10-pattern-summary";
import { Step10PatternVisual } from "./step10-pattern-visual";
import { Step10WeeklyInsights } from "./step10-weekly-insights";
import { ReportPeriodPicker } from "./report-period-picker";
import { Step10ReportChart } from "./step10-report-chart";
import { useReportAnalytics } from "./use-report-analytics";
import { defaultReportPeriod, reportBounds, type ReportPeriod } from "@/lib/step10-report-period";

type Step10AnalyticsProps = {
  demo?: boolean;
  recentPeriod?: ReportPeriod;
  selectedDay?: string;
  onOpenDate?: (date: string) => void;
  refreshKey?: number;
  onOpenStep10?: () => void;
  reportInventory?: Step10Data | null;
  reportPeriod?: ReportPeriod;
  onReportPeriodChange?: (period: ReportPeriod) => void;
  onExportChart?: () => void;
  onExportPattern?: () => void;
  onOpenExport?: () => void;
};

export function Step10Analytics({ demo = false, recentPeriod, selectedDay, onOpenDate, refreshKey = 0, onOpenStep10, reportInventory, reportPeriod, onReportPeriodChange, onExportChart, onExportPattern, onOpenExport }: Step10AnalyticsProps) {
  const today = useJournalToday();
  const { language, t } = useLanguage();
  const [shareMessage, setShareMessage] = React.useState("");
  const [chartOpen, setChartOpen] = React.useState(false);
  const anchorDay = selectedDay ?? reportInventory?.date ?? today;
  const [localReportPeriod, setLocalReportPeriod] = React.useState<ReportPeriod>(() => ({ ...defaultReportPeriod(anchorDay), mode: "month" }));
  const period = reportPeriod ?? localReportPeriod;
  const setPeriod = onReportPeriodChange ?? setLocalReportPeriod;
  const choosePeriod = (next: ReportPeriod) => { setPeriod(next); setShareMessage(""); };
  const { mode, from, through } = period;
  const bounds = React.useMemo(() => reportBounds({ mode, from, through }, anchorDay, today),
    [mode, from, through, anchorDay, today]);
  const scoped = useReportAnalytics(bounds, !demo && Boolean(bounds), refreshKey);
  const reportAnalytics = React.useMemo(() => demo && bounds ? createDemoAnalytics(reportInventory ?? undefined, t, bounds.from, bounds.through, bounds.mode) : scoped.analytics, [demo, reportInventory, t, bounds, scoped.analytics]);
  const analytics = reportAnalytics;
  const loading = !demo && scoped.loading;
  const error = scoped.error;
  const draftDay = false;
  const locale = languageLocale(language, true);
  const trends = React.useMemo(() => buildStep10Trends(analytics?.days ?? []), [analytics?.days]);

  async function shareCombinedReport() {
    if (!reportAnalytics || !reportInventory || !bounds) { setShareMessage(t("Choose a valid analytics period and wait for the report to load.", "بازه تحلیل معتبری انتخاب کنید و منتظر بارگذاری گزارش بمانید.")); return; }
    const text = formatStep10SponsorReport(reportInventory, reportAnalytics, bounds, language, t, demo);
    try {
      const result = await shareStep10Report(text, reportAnalytics, bounds, language, t);
      setShareMessage(result === "image" ? t("Share menu opened with the chart image and full report.", "منوی اشتراک با تصویر نمودار و گزارش کامل باز شد.")
        : result === "rich-copy" ? t("Full report and visual chart copied. Paste into a rich-text app to see the chart.", "گزارش کامل و نمودار تصویری کپی شد. برای دیدن نمودار آن را در برنامه‌ای با پشتیبانی از متن غنی جای‌گذاری کنید.")
          : t("Full report shared or copied with a text chart. Use Print / PDF for a visual chart.", "گزارش کامل با نمودار متنی به اشتراک گذاشته یا کپی شد. برای نمودار تصویری از چاپ / PDF استفاده کنید."));
    } catch (shareError) {
      if ((shareError as Error).name !== "AbortError") {
        try {
          const copied = await copyStep10Report(text, reportAnalytics, bounds, language, t);
          setShareMessage(copied === "rich" ? t("Sharing was unavailable; full report and visual chart copied.", "اشتراک در دسترس نبود؛ گزارش کامل و نمودار تصویری کپی شد.") : t("Sharing was unavailable, so the full report was copied with a text chart.", "اشتراک در دسترس نبود؛ گزارش کامل با نمودار متنی کپی شد."));
        } catch {
          setShareMessage(t("Sharing was not available. Try copying the report.", "اشتراک در دسترس نبود. گزارش را کپی کنید."));
        }
      }
    }
  }

  async function copyCombinedReport() {
    if (!reportAnalytics || !reportInventory || !bounds) { setShareMessage(t("Choose a valid analytics period and wait for the report to load.", "بازه تحلیل معتبری انتخاب کنید و منتظر بارگذاری گزارش بمانید.")); return; }
    try {
      const text = formatStep10SponsorReport(reportInventory, reportAnalytics, bounds, language, t, demo);
      const copied = await copyStep10Report(text, reportAnalytics, bounds, language, t);
      setShareMessage(copied === "rich" ? t("Full inventory, period analytics, and visual chart copied.", "ترازنامه کامل، تحلیل بازه و نمودار تصویری کپی شد.") : t("Full inventory and analytics copied with a text chart.", "ترازنامه کامل و تحلیل همراه با نمودار متنی کپی شد."));
    } catch {
      setShareMessage(t("Copy was not available. Try Share.", "کپی در دسترس نبود. از اشتراک استفاده کنید."));
    }
  }

  const recent = recentPeriod ?? { mode: "range" as const, from: dateBefore(today,29), through: today };
  const controls = <ReportPeriodPicker period={period} onChange={choosePeriod} selectedDay={anchorDay} id="analytics-report-period" />;
  if (!bounds || loading || error || !analytics) return <section className="analytics-shell analytics-empty" data-inventory="analytics">
    <h2>{t("Step 10 analytics", "تحلیل گام ۱۰")}</h2>{controls}
    <p role={error ? "alert" : "status"}>{error ? t("We could not load your analytics.", "نتوانستیم تحلیل شما را بارگذاری کنیم.") : loading ? t("Refreshing your analytics…", "در حال به‌روزرسانی تحلیل شما…") : t("Choose a valid date range ending today or earlier.", "بازه تاریخی معتبری انتخاب کنید که تا امروز یا پیش از آن پایان یابد.")}</p>
    {error && <button className="button button-outline" type="button" onClick={scoped.retry}>{t("Try again", "تلاش دوباره")}</button>}
  </section>;

  const maxMonthlyEntries = Math.max(...analytics.months.map((month) => month.entries), 1);
  const halves = trends.halves;
  const halfChange = halves && halves.earlier.rate !== null && halves.recent.rate !== null ? halves.recent.rate - halves.earlier.rate : null;
  const weeklyRates = step10Trends(analytics.days, bounds, step10Questions.map(({ id }) => id), "week").flatMap((week) => (week.rate === null ? [] : [week.rate]));
  const sparkline = weeklyRates.length >= 2 ? weeklyRates.map((rate, index) => `${((index / (weeklyRates.length - 1)) * 100).toFixed(1)},${(26 - (rate / 100) * 24).toFixed(1)}`).join(" ") : "";
  const topImproved = trends.improving[0];
  const writingDays = analytics.days.filter((day) => Object.keys(day.reflections).length > 0 || day.questionIds.some((id) => day.states[id] === "attention" && day.notes[id]?.trim())).length;

  return (
    <section className="analytics-shell" data-inventory="analytics">
      <header className="analytics-header">
        <div>
          <span className="analytics-eyebrow"><BarChart3 size={15} />{t("Private pattern summary", "خلاصه خصوصی الگوها")}</span>
          <h2>{t("Step 10 analytics", "تحلیل گام ۱۰")}</h2>
          <p>{t("Every summary below follows the selected dates and saved inventories only.", "همه خلاصه‌های زیر فقط از تاریخ‌های انتخاب‌شده و ترازنامه‌های ذخیره‌شده استفاده می‌کنند.")}</p>
        </div>
        <div className="analytics-header-actions">
          <details className="period-options">
            <summary>{period.mode === "range" && period.from === recent.from && period.through === recent.through
              ? t("Last 30 saved days","۳۰ روز ذخیره‌شده اخیر") : t("Analytics period", "بازه تحلیل")}
              <small>{formatDisplayDate(bounds.from,language)} – {formatDisplayDate(bounds.through,language)}</small>
            </summary>
            {controls}
          <button type="button" className="button button-outline button-small" aria-pressed={period.mode === "range" && period.from === recent.from && period.through === recent.through} onClick={() => choosePeriod(recent)}>{t("Last 30 saved days","۳۰ روز ذخیره‌شده اخیر")}</button>
          <button type="button" className="button button-outline button-small" onClick={() => choosePeriod({ mode: "range", from: dateBefore(today, 29), through: today })}>{t("Last 30 days", "۳۰ روز گذشته")}</button>
          </details>
          {demo && <span className="analytics-sample-badge">{t("Sample data", "داده نمونه")}</span>}
          {onOpenExport ? (
            analytics.totalEntries > 0 && <div className="analytics-share-actions">
              <button className="button button-primary" type="button" onClick={onOpenExport}><Share2 size={16} />{t("Share and export", "اشتراک و خروجی")}</button>
            </div>
          ) : reportInventory ? (
            <>

              {!draftDay && !demo && <p className="analytics-share-context">{t("Range analytics count saved entries only. Save changes before sharing if you want them counted.", "تحلیل بازه فقط نوشته‌های ذخیره‌شده را می‌شمارد. اگر می‌خواهید تغییرات محاسبه شوند، پیش از اشتراک ذخیره کنید.")}</p>}
              {scoped.loading && <p className="analytics-share-context">{t("Preparing analytics for sharing…", "در حال آماده‌سازی تحلیل برای اشتراک…")}</p>}
              {scoped.error && <button className="button button-outline button-small" type="button" onClick={scoped.retry}><RefreshCw size={16} />{t("Retry analytics", "تلاش دوباره برای تحلیل")}</button>}
              <div className="analytics-share-actions">
                <button className="button button-primary" type="button" onClick={() => void shareCombinedReport()}><Share2 size={16} />{t("Share with sponsor", "اشتراک با حامی")}</button>
                <button className="button button-outline" type="button" onClick={() => void copyCombinedReport()}><Copy size={16} />{t("Copy inventory and analytics", "کپی ترازنامه و تحلیل")}</button>
              </div>
              <p className="analytics-share-context">{t("Includes the inventory for", "شامل ترازنامه روز")} {formatDisplayDate(reportInventory.date, language)}. {t("The chart and analytics use the chosen period.", "نمودار و تحلیل از بازه انتخاب‌شده استفاده می‌کنند.")} <span dir="auto">({bounds.from === bounds.through ? formatDisplayDate(bounds.from, language) : `${formatDisplayDate(bounds.from, language)} – ${formatDisplayDate(bounds.through, language)}`})</span></p>
            </>
          ) : (
            <>
              <p className="analytics-share-context">{t("Choose a saved Step 10 day to share it with analytics.", "برای اشتراک همراه با تحلیل، یک روز ذخیره‌شده گام دهم را انتخاب کنید.")}</p>
              {onOpenStep10 && <button className="button button-outline button-small" type="button" onClick={onOpenStep10}>{t("Open Step 10", "باز کردن گام ۱۰")}</button>}
            </>
          )}
          {!onOpenExport && analytics.totalEntries > 0 && (onExportChart || onExportPattern) && <div className="analytics-share-actions">
            {onExportChart && <button className="button button-outline" type="button" onClick={onExportChart}><FileDown size={16} />{t("Export chart only", "خروجی فقط نمودار")}</button>}
            {onExportPattern && <button className="button button-outline" type="button" onClick={onExportPattern}><Share2 size={16} />{t("Share pattern map", "اشتراک نقشه الگوها")}</button>}
          </div>}
          {shareMessage && <p className="analytics-share-message" role="status">{shareMessage}</p>}
        </div>
      </header>

      <Step10HeroChart key={`hero:${bounds.from}:${bounds.through}`} analytics={analytics} bounds={bounds} />
      <Step10HowWeCount />
      <Step10PatternVisual key={`patterns:${bounds.from}:${bounds.through}`} analytics={analytics} bounds={bounds} onOpenDate={onOpenDate} onExportPattern={!onOpenExport && analytics.totalEntries ? onExportPattern : undefined} />
      <div className="analytics-kpis">
        <article>
          <span><Target size={18} />{t("Practiced share", "سهم تمرین‌شده")}</span>
          <strong>{analytics.totalAnswered ? `${analytics.practiceRate}%` : "—"}</strong>
          {halfChange !== null && <em className={`kpi-delta ${halfChange > 0 ? "is-up" : halfChange < 0 ? "is-down" : "is-flat"}`}><span aria-hidden="true">{halfChange > 0 ? "▲" : halfChange < 0 ? "▼" : "="}</span> {halfChange > 0 ? fillTemplate(t("Up {change} points from the first half", "{change} واحد بالاتر از نیمه اول"), { change: halfChange }) : halfChange < 0 ? fillTemplate(t("Down {change} points from the first half", "{change} واحد پایین‌تر از نیمه اول"), { change: -halfChange }) : t("Same as the first half", "برابر با نیمه اول")}</em>}
          <small>{analytics.totalPracticed}/{analytics.totalAnswered} {t("answers marked Practiced", "پاسخ با برچسب تمرین کردم")}</small>
          {sparkline && <svg className="kpi-sparkline" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><polyline points={sparkline} /></svg>}
        </article>
        <article>
          <span><CalendarCheck2 size={18} />{t("Saved inventories", "ترازنامه‌های ذخیره‌شده")}</span>
          <strong>{analytics.totalEntries}</strong>
          <small>{t("in selected period", "در بازه انتخاب‌شده")} · {fillTemplate(t("{count} days with writing", "{count} روز دارای نوشته"), { count: writingDays })}</small>
        </article>
        <article>
          <span><Flame size={18} />{t("Streak at period end", "روزهای متوالی در پایان بازه")}</span>
          <strong>{analytics.currentStreak} <small>{t("days", "روز")}</small></strong>
          <small>{fillTemplate(t("Longest in this period: {count} days in a row", "طولانی‌ترین در این بازه: {count} روز پشت سر هم"), { count: analytics.longestStreak })}</small>
        </article>
        <article>
          <span><TrendingUp size={18} />{t("Most improved", "بیشترین پیشرفت")}</span>
          <strong>{topImproved?.change ? `+${topImproved.change}` : "—"}</strong>
          <small>{topImproved ? <>{t("percentage points", "واحد درصد")} · <span dir="auto">{questionWithPrinciple(topImproved.id, language)}</span></> : t("Nothing here yet for this period.", "هنوز موردی برای این بازه نیست.")}</small>
        </article>
      </div>

      <PracticeComparisons days={analytics.days} />
      <details className="audit-disclosure"><summary>{t("This period at a glance", "مروری بر این بازه")}</summary>
      <Step10TrendInsights analytics={analytics} />
      <Step10WhatChanged analytics={analytics} />
      <Step10PeriodComparison analytics={analytics} bounds={bounds} />
      </details>
      {bounds && reportAnalytics && <div className="analytics-report-preview">
        <details className="step10-report-preview" open={chartOpen} onToggle={(event) => setChartOpen(event.currentTarget.open)}><summary>{t("Preview inventory chart", "پیش‌نمایش نمودار ترازنامه")}</summary><Step10ReportChart analytics={reportAnalytics} bounds={bounds} /></details>
      </div>}

      {demo && analytics.totalEntries > 0 && <Step10PatternSummary analytics={analytics} bounds={bounds} view="map" demo />}
      {!analytics.totalEntries && <p className="analytics-data-note">{t("No saved Step 10 inventories in this period.", "هیچ ترازنامه ذخیره‌شده گام ۱۰ در این بازه وجود ندارد.")}</p>}

      <Step10AnalyticsDetail key={`${bounds.from}:${bounds.through}:${bounds.mode}`} analytics={analytics} bounds={bounds} demo={demo} onOpenDate={onOpenDate} />

      <details className="analytics-weekly-details">
        <summary>{t("View recent weekly writing", "نمایش نوشته‌های هفتگی اخیر")} <span>({analytics.weekly.length})</span></summary>
        <Step10WeeklyInsights analytics={analytics} />
      </details>

      <Step10PatternSummary key={`summary:${bounds.from}:${bounds.through}`} analytics={analytics} bounds={bounds} demo={demo} />

      <details className="audit-disclosure"><summary>{t("Practice by area", "تمرین بر اساس حوزه")} · {t("Activity over time", "فعالیت در طول زمان")}</summary>
      <div className="analytics-detail-grid">
        <article className="analytics-panel">
          <div className="analytics-panel-heading">
            <div><h3>{t("Practice by area", "تمرین بر اساس حوزه")}</h3><p>{t("Practiced as a share of Practiced and Needs attention selections.", "سهم تمرین‌شده از مجموع انتخاب‌های تمرین‌شده و نیازمند توجه.")}</p></div>
          </div>
          <div className="analytics-category-list">
            {analytics.categories.map((category) => {
              const definition = principleCategories.find((candidate) => candidate.id === category.id);
              return (
                <div key={category.id}>
                  <div><strong>{definition ? localizedText(definition, language) : category.id}</strong><span>{category.answered ? `${category.practiceRate}%` : "—"}</span></div>
                  <div className="analytics-progress" role="progressbar" aria-label={definition ? localizedText(definition, language) : category.id} aria-valuemin={0} aria-valuemax={100} aria-valuenow={category.practiceRate}>
                    <i style={{ width: `${category.answered ? `${category.practiceRate}%` : "—"}` }} />
                  </div>
                  <small>{category.answered} {t("scored selections", "انتخاب امتیازدار")}</small>
                </div>
              );
            })}
          </div>
        </article>

        <article className="analytics-panel analytics-activity-panel">
          <div className="analytics-panel-heading"><div><h3>{t("Activity over time", "فعالیت در طول زمان")}</h3><p>{t("Saved Step 10 inventories by month.", "ترازنامه‌های ذخیره‌شده گام ۱۰ بر اساس ماه.")}</p></div></div>
          <div className="analytics-months">
            {analytics.months.map((month) => {
              const monthLabel = dateTimeFormat(locale, { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${month.month}-01T12:00:00Z`));
              const height = Math.max(12, Math.round((month.entries / maxMonthlyEntries) * 100));
              return (
                <div key={month.month} title={`${monthLabel}: ${month.entries}`}>
                  <span>{month.entries}</span>
                  <div><i style={{ height: `${height}%` }} /></div>
                  <small>{monthLabel}</small>
                </div>
              );
            })}
          </div>
        </article>
      </div>

      </details>

      <footer className="analytics-privacy-note">
        <ShieldCheck size={20} />
        <div><strong>{t("Private and non-clinical", "خصوصی و غیرپزشکی")}</strong><p>{t("This private summary counts saved Step 10 selections within the selected dates and shows your own writing. It does not interpret every nuance of your words, analyze Step 4, or provide a diagnosis or clinical assessment.", "این خلاصه خصوصی انتخاب‌های ذخیره‌شده گام ۱۰ در تاریخ‌های انتخاب‌شده و نوشته‌های خودتان را نشان می‌دهد. همه ظرافت‌های نوشته‌های شما را تفسیر نمی‌کند، گام ۴ را تحلیل نمی‌کند و تشخیص یا ارزیابی بالینی ارائه نمی‌دهد.")} {t("Future-dated inventories are not included.", "ترازنامه‌های دارای تاریخ آینده محاسبه نمی‌شوند.")}</p></div>
      </footer>
    </section>
  );
}
