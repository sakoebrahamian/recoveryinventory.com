"use client";

import { Table2 } from "lucide-react";
import { DisclosureSummary } from "./disclosure-summary";
import { dateTimeFormat, isRtlLanguage, languageLocale } from "@/lib/languages";

import * as React from "react";
import { formatDisplayDate } from "@/lib/inventory";
import type { Step10AnalyticsData } from "@/lib/step10-analytics";
import type { ReportBounds } from "@/lib/step10-report-period";
import { step10ReflectionLabel } from "@/lib/step10-report";
import { chartPracticeSeries, firstAverageUpturn, fillTemplate, type DailyPracticePoint } from "@/lib/step10-visuals";
import { useLanguage } from "./language-provider";

const width = 720;
const height = 250;
const padStart = 96;
const padEnd = 40;
const padTop = 22;
const padBottom = 38;
const plotWidth = width - padStart - padEnd;
const plotHeight = height - padTop - padBottom;
const detailedLimit = 120;

export function Step10HeroChart({ analytics, bounds }: { analytics: Step10AnalyticsData; bounds: ReportBounds }) {
  const { language, t } = useLanguage();
  const rtl = isRtlLanguage(language);
  const locale = languageLocale(language);
  const points = React.useMemo(() => chartPracticeSeries(analytics.days, bounds), [analytics.days, bounds]);
  const [selected, setSelected] = React.useState<string | null>(null);
  const answeredDays = points.filter((point) => point.rate !== null);
  const showWriting = points.some(p => p.note) && analytics.days.some(day =>
    !Object.keys(day.reflections).length && !Object.values(day.notes).some(note => note?.trim())
  );
  const low = answeredDays.reduce<DailyPracticePoint | null>((best, p) =>
    !best || p.rate! < best.rate! ? p : best, null);
  const turn = firstAverageUpturn(points);
  const detailed = points.length <= detailedLimit;
  const daily = detailed && (Date.parse(bounds.through) - Date.parse(bounds.from)) / 86400000 + 1 === points.length;
  const numbers = new Intl.NumberFormat(locale);
  const percent = new Intl.NumberFormat(locale, { style:"percent", maximumFractionDigits:0 });
  const axisDate = dateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" });

  const step = points.length > 1 ? plotWidth / (points.length - 1) : 0;
  const xFor = (index: number) => {
    const offset = points.length > 1 ? index * step : plotWidth / 2;
    return rtl ? width - padStart - offset : padStart + offset;
  };
  const yFor = (rate: number) => padTop + plotHeight - (rate / 100) * plotHeight;
  const labelX = rtl ? width - padStart + 8 : padStart - 8;
  const labelAnchor = "end";

  const averagePath = points.reduce((path, point, index) => {
    if (point.average === null) return path;
    const previous = index > 0 ? points[index - 1].average : null;
    return `${path}${previous === null ? "M" : "L"}${xFor(index).toFixed(1)},${yFor(point.average).toFixed(1)} `;
  }, "").trim();

  const labelEvery = Math.max(1, Math.ceil(points.length / 4));
  const dayTitle = (point: DailyPracticePoint) => point.rate === null
    ? `${formatDisplayDate(point.date, language)}: ${point.saved ? t("No Practiced or Needs attention answers", "بدون پاسخ «تمرین کردم» یا «نیازمند توجه»") : t("No saved inventory", "بدون ترازنامه ذخیره‌شده")}`
    : fillTemplate(t("{date}: {rate}% Practiced ({practiced} of {answered} answers)", "{date}: {rate}% تمرین کردم ({practiced} از {answered} پاسخ)"), { date: formatDisplayDate(point.date, language), rate: numbers.format(point.rate), practiced: numbers.format(point.practiced), answered: numbers.format(point.answered) });
  const chosen = points.find((point) => point.date === selected && point.note);
  const latestAverage = [...points].reverse().find((point) => point.average !== null)?.average ?? null;
  const savedCount = points.filter(point => point.saved).length;
  const coverage = fillTemplate(t("{scored} of {saved} saved days include scored answers.", "از {saved} روز ذخیره‌شده، {scored} روز پاسخ‌های قابل محاسبه دارند."), {
    scored: numbers.format(answeredDays.length),
    saved: numbers.format(savedCount),
  });
  const summary = [
    t("Practiced share over time", "سهم «تمرین کردم» در طول زمان") + ".",
    coverage,
    latestAverage === null ? null : t("Latest 7-day average", "آخرین میانگین ۷ روزه") + " " + percent.format(latestAverage / 100),
  ].filter(Boolean).join(" ");

  function chooseNote(event: React.KeyboardEvent<SVGGElement>, date: string) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    setSelected((value) => (value === date ? null : date));
  }

  return <section className="analytics-hero-chart analytics-panel" aria-labelledby="analytics-hero-title">
    <div className="analytics-hero-heading">
      <div>
        <h3 id="analytics-hero-title">{t("Practiced share over time", "سهم «تمرین کردم» در طول زمان")}</h3>
        <p>{t("Each dot is one saved day. The line is the 7-day average, so one hard day doesn’t hide the overall direction.", "هر نقطه یک روز ذخیره‌شده است. خط، میانگین ۷ روزه است تا یک روز سخت جهت کلی را پنهان نکند.")}</p>
      </div>
      {latestAverage !== null && <strong className="analytics-hero-latest"><span>{percent.format(latestAverage / 100)}</span><small>{t("Latest 7-day average", "آخرین میانگین ۷ روزه")}</small></strong>}
    </div>
    {answeredDays.length < 2 ? <p className="trend-note">{t("Save inventories on more days to see how your answers change over this period.", "برای دیدن تغییر پاسخ‌هایتان در این بازه، در روزهای بیشتری ترازنامه ذخیره کنید.")}</p> : <>
      {answeredDays.length !== savedCount && <p className="trend-note" aria-hidden="true">{coverage}</p>}
      <div className="analytics-hero-frame">
        <svg viewBox={`0 0 ${width} ${height}`} role={detailed && showWriting && points.some(point => point.note) ? "group" : "img"} aria-label={summary} className="analytics-hero-svg">
          {daily && points.map((point, index) => (point.weekday === 0 || point.weekday === 6) && <rect key={`weekend-${point.date}`} className="hero-weekend" x={xFor(index) - Math.max(step, 6) / 2} y={padTop} width={Math.max(step, 6)} height={plotHeight} />)}
          {[0, 25, 50, 75, 100].map((rate) => <g key={rate}>
            <line className={rate % 50 === 0 ? "hero-grid is-major" : "hero-grid"} x1={rtl ? padEnd : padStart} x2={rtl ? width - padStart : width - padEnd} y1={yFor(rate)} y2={yFor(rate)} />
            {rate % 50 === 0 && <text className="hero-axis" x={labelX} y={yFor(rate) + 4} textAnchor={labelAnchor}>{percent.format(rate / 100)}</text>}
          </g>)}
          {points.map((point, index) => index % labelEvery === 0 && (index === 0 || index < points.length - labelEvery/2) && <text key={`label-${point.date}`} className="hero-axis" x={xFor(index)} y={height - 8} textAnchor="middle">{axisDate.format(new Date(`${point.date}T12:00:00Z`))}</text>)}
          {detailed && points.map((point, index) => point.rate !== null && <circle key={`dot-${point.date}`} className={point.rate >= 50 ? "hero-dot" : "hero-dot is-low"} cx={xFor(index)} cy={yFor(point.rate)} r={3.6}><title>{dayTitle(point)}</title></circle>)}
          {averagePath && <path className="hero-average" d={averagePath} />}
          {low && <circle className="day-low" cx={xFor(points.indexOf(low))} cy={yFor(low.rate!)} r={7} />}
          {turn && <circle className="day-turn" cx={xFor(points.indexOf(turn))} cy={yFor(turn.average!)} r={6} />}
          {detailed && showWriting && points.map((point, index) => point.note && <g key={`note-${point.date}`} className={`hero-note${selected === point.date ? " is-selected" : ""}`} role="button" tabIndex={0} aria-pressed={selected === point.date} aria-label={`${formatDisplayDate(point.date, language)}: ${t("Read what you wrote", "خواندن آنچه نوشتید")}`} onClick={() => setSelected((value) => (value === point.date ? null : point.date))} onKeyDown={(event) => chooseNote(event, point.date)}>
            <title>{`${formatDisplayDate(point.date, language)} · ${step10ReflectionLabel(point.note.field, t)}`}</title>
            <circle cx={xFor(index)} cy={padTop - 9} r={9} className="hero-note-hit" />
            <path d={`M${xFor(index)},${padTop - 15} l5,6 l-5,6 l-5,-6 z`} />
          </g>)}
        </svg>
      </div>
      <div className="chart-annotations">
        {low && <span><i className="day-low" />{t("Lowest day","کمترین سهم روزانه")} · {axisDate.format(new Date(low.date+"T12:00Z"))} · {percent.format(low.rate! / 100)}</span>}
        {turn && <span><i className="day-turn" />{t("7-day average turned upward","میانگین ۷ روزه رو به افزایش رفت")} · {axisDate.format(new Date(turn.date+"T12:00Z"))} · {percent.format(turn.average! / 100)}</span>}
      </div>
      <ul className="analytics-hero-legend" aria-hidden="true">
        <li><i className="legend-dot" />{t("One saved day", "یک روز ذخیره‌شده")}</li>
        <li><i className="legend-line" />{t("7-day average", "میانگین ۷ روزه")}</li>
        {daily && <li><i className="legend-weekend" />{t("Weekend", "آخر هفته")}</li>}
        {detailed && showWriting && <li><i className="legend-note" />{t("Day with writing — select to read", "روز دارای نوشته — برای خواندن انتخاب کنید")}</li>}
      </ul>
      {chosen?.note && <article className="analytics-hero-note" aria-live="polite">
        <time dateTime={chosen.date}>{formatDisplayDate(chosen.date, language)}</time>
        <strong>{step10ReflectionLabel(chosen.note.field, t)}</strong>
        <blockquote dir="auto">{chosen.note.text}</blockquote>
      </article>}
      <details className="analytics-hero-table">
        <DisclosureSummary icon={Table2} expandedLabel={t("Hide table", "پنهان کردن جدول")}>{t("Show as table", "نمایش به صورت جدول")}</DisclosureSummary>
        <div className="analytics-table-scroll"><table className="analytics-data-table">
          <caption>{t("Practiced share over time", "سهم «تمرین کردم» در طول زمان")}</caption>
          <thead><tr><th>{t("Date", "تاریخ")}</th><th>{t("Practiced share", "سهم تمرین‌شده")}</th><th>{t("7-day average", "میانگین ۷ روزه")}</th></tr></thead>
          <tbody>{points.filter((point) => point.saved).map((point) => <tr key={point.date}><th scope="row">{formatDisplayDate(point.date, language)}</th><td>{point.rate === null ? "—" : `${point.rate}% (${point.practiced}/${point.answered})`}</td><td>{point.average === null ? "—" : `${point.average}%`}</td></tr>)}</tbody>
        </table></div>
      </details>
    </>}
  </section>;
}
