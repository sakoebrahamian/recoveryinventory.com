"use client";

import { DisclosureSummary } from "./disclosure-summary";
import { navigateTabs } from "./tab-keys";
import { dateTimeFormat } from "@/lib/languages";
import { localizedText } from "@/lib/localization";

import { isRtlLanguage, languageLocale } from "@/lib/languages";

import * as React from "react";
import { Share2 } from "lucide-react";
import { formatDisplayDate, principleCategories, principles, step10Questions, type Language } from "@/lib/inventory";
import { buildStep10Trends, type QuestionTrend } from "@/lib/step10-trends";
import type { Step10AnalyticsData } from "@/lib/step10-analytics";
import type { ReportBounds } from "@/lib/step10-report-period";
import { countQuestionDays, type AnswerTotals } from "@/lib/step10-detail";
import { practiceTint, buildStep10Patterns, patternSymbols as symbols, patternToneLabel as toneLabel, type PatternCell, type PrinciplePattern } from "@/lib/step10-patterns";
import { useLanguage } from "./language-provider";

function rangeLabel(cell: { from: string; through: string }, language: Language) {
  return cell.from === cell.through ? formatDisplayDate(cell.from, language) : `${formatDisplayDate(cell.from, language)} – ${formatDisplayDate(cell.through, language)}`;
}

export function Step10PatternVisual({ analytics, bounds, onOpenDate, onExportPattern, print = false }: { analytics: Step10AnalyticsData; bounds: ReportBounds; onOpenDate?: (date: string) => void; onExportPattern?: () => void; print?: boolean }) {
  const { language, t } = useLanguage();
  const [view, setView] = React.useState<"overview" | "map">("map");
  const [sort, setSort] = React.useState<"attention" | "practiced" | "principle">("attention");
  const [showAll, setShowAll] = React.useState(false);
  const [selected, setSelected] = React.useState<{ id: string; index: number } | null>(null);
  const data = React.useMemo(() => buildStep10Patterns(analytics, bounds), [analytics, bounds]);
  const bucketLabels = React.useMemo(() => data.buckets.map((bucket) => rangeLabel(bucket, language)), [data.buckets, language]);
  const headingDate = dateTimeFormat(languageLocale(language), { ...(data.interval === "month" ? { year: "2-digit" as const } : { day: "numeric" as const }), month: "short", timeZone: "UTC" });
  const columnClass = (from: string) => {
    if (data.interval !== "day") return undefined;
    const weekday = new Date(`${from}T12:00:00Z`).getUTCDay();
    return [weekday === 0 || weekday === 6 ? "is-weekend" : "", weekday === 1 ? "is-week-start" : ""].filter(Boolean).join(" ") || undefined;
  };
  const name = (id: string) => (() => { const item = principles.find((item) => item.id === id); return item ? localizedText(item, language) : id; })();
  const categoryOf = (id: string) => principles.find((item) => item.id === id)?.category;
  const categoryName = (id: string) => { const area = principleCategories.find((item) => item.id === id); return area ? localizedText(area, language) : id; };
  const ordered = [...data.rows].sort((a, b) => sort === "principle" ? name(a.id).localeCompare(name(b.id), language) : b[sort] - a[sort] || b.scoredDays - a.scoredDays || name(a.id).localeCompare(name(b.id), language));
  const selectedRow = selected ? data.rows.find((row) => row.id === selected.id) : undefined;
  const selectedCell = selectedRow && selected ? selectedRow.cells[selected.index] : undefined;
  const selectionTitle = (row: PrinciplePattern, cell: PatternCell, index: number) => `${name(row.id)} · ${bucketLabels[index]} · ${toneLabel(cell.tone, t)} · ${t("Saved days", "روزهای ذخیره‌شده")}: ${cell.savedDays} · ${t("Practiced", "تمرین کردم")}: ${cell.practiced}, ${t("Needs attention", "نیازمند توجه")}: ${cell.attention}, ${t("Didn’t come up today", "امروز پیش نیامد")}: ${cell.na}, ${t("Not answered", "پاسخ داده نشده")}: ${cell.unanswered}`;
  const printTrends = print ? buildStep10Trends(analytics.days.filter(day => day.date >= bounds.from && day.date <= bounds.through)) : null;
  const miniList = (rows: QuestionTrend[], kind: "practiced" | "attention") => rows.length ? <ul>{rows.map(row =>
    <li key={row.id}>
      <strong>{name(row.principleId)}{row.id !== row.principleId && " · " + t("Follow-up question","پرسش تکمیلی")}</strong>
      <span>{row.overall[kind]}/{row.overall.answered} {kind === "practiced" ? t("answers marked Practiced", "پاسخ با برچسب تمرین کردم") : t("recorded answers marked Needs attention", "پاسخ ثبت‌شده با برچسب «نیازمند توجه»")}</span>
    </li>)}</ul> : <p>{t("Nothing here yet for this period.","هنوز موردی در این بازه نیست.")}</p>;
  function moveCell(event: React.KeyboardEvent<HTMLButtonElement>, id: string, index: number) {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    let row = data.rows.findIndex((item) => item.id === id);
    let column = index;

    if (event.key === "ArrowUp") { row -= 1; }
    if (event.key === "ArrowDown") { row += 1; }
    if (event.key === "ArrowLeft") column += isRtlLanguage(language) ? 1 : -1;
    if (event.key === "ArrowRight") column += isRtlLanguage(language) ? -1 : 1;
    if (event.key === "Home") column = 0;
    if (event.key === "End") column = data.buckets.length - 1;
    row = Math.max(0, Math.min(data.rows.length - 1, row));
    column = Math.max(0, Math.min(data.buckets.length - 1, column));
    setSelected({ id: data.rows[row].id, index: column });
    event.currentTarget.closest("table")?.querySelectorAll("tbody tr[data-pattern-row]")[row]?.querySelectorAll("button")[column]?.focus();
  }
  const bars = <div className="pattern-principle-bars">{(showAll || print ? ordered : ordered.slice(0, 8)).map((row) => {
    const total = row.answered + row.na + row.unanswered;
    return <div className="pattern-principle-bar-row" key={row.id}>
      <strong>{name(row.id)}</strong><div className="pattern-stacked-bar" role="img" aria-label={`${name(row.id)}: ${row.practiced} ${t("Practiced", "تمرین کردم")}, ${row.attention} ${t("Needs attention", "نیازمند توجه")}, ${row.na} ${t("Didn’t come up today", "امروز پیش نیامد")}, ${row.unanswered} ${t("Not answered", "پاسخ داده نشده")}`}>
        {(["practiced", "attention", "na", "unanswered"] as const).map((kind) => row[kind] > 0 && <span key={kind} className={`pattern-tone-${kind}`} style={{ width: `${row[kind] / total * 100}%` }}>{row[kind]}</span>)}
      </div><small>{row.practiced}/{row.answered} {t("Practiced", "تمرین کردم")}{!row.answered && <span> · {t("No answered opportunities", "بدون فرصت پاسخ‌داده‌شده")}</span>}</small>
    </div>;
  })}</div>;
  const selectedDays = selectedCell ? analytics.days.filter((day) => day.date >= selectedCell.from && day.date <= selectedCell.through) : [];
  const selectedInventoryTotals = countQuestionDays(selectedDays, step10Questions.map(({ id }) => id));
  const answerCounts = (counts: AnswerTotals) => <dl className="pattern-answer-counts">
    <div><dt>{t("Practiced", "تمرین کردم")}</dt><dd>{counts.practiced}</dd></div>
    <div><dt>{t("Needs attention", "نیازمند توجه")}</dt><dd>{counts.attention}</dd></div>
    <div><dt>{t("Didn’t come up today", "امروز پیش نیامد")}</dt><dd>{counts.na}</dd></div>
    <div><dt>{t("Not answered", "پاسخ داده نشده")}</dt><dd>{counts.unanswered}</dd></div>
  </dl>;
  const selectedDetail = !print && selectedCell && selectedRow ? <article className="pattern-cell-detail" aria-live="polite">
    <h4>{name(selectedRow.id)} · {rangeLabel(selectedCell, language)}</h4>
    <p><strong>{t("Saved days", "روزهای ذخیره‌شده")}: {selectedCell.savedDays}</strong> · {toneLabel(selectedCell.tone, t)}</p>
    <section className="pattern-principle-counts">
      <h5>{t("Selected principle", "اصل انتخاب‌شده")}: {name(selectedRow.id)}</h5>
      {answerCounts(selectedCell)}
    </section>
    <section className="pattern-inventory-counts">
      <h5>{t("Whole inventory", "کل ترازنامه")}</h5>
      <p className="pattern-method-note">{t("All principles for these dates, including follow-up questions. These totals can differ from the selected principle above.", "همه اصول در این تاریخ‌ها، شامل پرسش‌های تکمیلی. این مجموع‌ها ممکن است با اصل انتخاب‌شده در بالا متفاوت باشند.")}</p>
      {answerCounts(selectedInventoryTotals)}
    </section>
    {selectedDays.map((day) => <div className="pattern-evidence-day" key={day.date}>
      <strong>{formatDisplayDate(day.date, language)}</strong>
      <ul>{step10Questions.filter((question) => question.principleId === selectedRow.id && day.questionIds.includes(question.id)).map((question) => <li key={question.id}>
        <span>{localizedText(question, language)}</span>
        <strong>{day.states[question.id] === "practiced" ? t("Practiced", "تمرین کردم") : day.states[question.id] === "attention" ? t("Needs attention", "نیازمند توجه") : day.states[question.id] === "na" ? t("Didn’t come up today", "امروز پیش نیامد") : t("Not answered", "پاسخ داده نشده")}</strong>
        {day.states[question.id] === "attention" && day.notes[question.id] && <blockquote dir="auto">{day.notes[question.id]}</blockquote>}
      </li>)}</ul>
      {onOpenDate && <button type="button" className="button button-outline button-small" onClick={() => onOpenDate(day.date)}>{t("Open this inventory", "باز کردن این ترازنامه")}</button>}
    </div>)}
  </article> : null;
  const columnsPerTable = print ? 14 : Math.max(1, data.buckets.length);
  const columnGroups = Array.from({ length: Math.ceil(data.buckets.length / columnsPerTable) }, (_, index) => ({
    start: index * columnsPerTable,
    end: (index + 1) * columnsPerTable,
  }));
  const map = (view === "map" || print) ? <>
    {onExportPattern && !print && <button className="button button-outline button-small" type="button" onClick={onExportPattern}><Share2 size={16} aria-hidden="true" />{t("Export pattern map", "خروجی نقشه الگوها")}</button>}
    {!print && selectedDetail && <div className="pattern-map-detail">{selectedDetail}</div>}
    <div className="pattern-map-scroll" tabIndex={print ? undefined : 0} role="region" aria-label={t("Patterns across the selected dates", "الگوها در تاریخ‌های انتخاب‌شده")}>
      {columnGroups.map(({ start, end }) => (
        <table key={start} className="pattern-map">
          <caption>{t("Patterns across the selected dates", "الگوها در تاریخ‌های انتخاب‌شده")}</caption>
          <thead>
            <tr>
              <th scope="col">{t("Principle", "اصل")}</th>
              {data.buckets.slice(start, end).map((bucket, index) => (
                <th scope="col" key={bucket.from} className={columnClass(bucket.from)} title={bucketLabels[start + index]}>
                  <span>{headingDate.format(new Date(bucket.from + "T12:00:00Z"))}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row, rowIndex) => {
              const area = categoryOf(row.id);
              const startsArea = area && area !== (rowIndex > 0 ? categoryOf(data.rows[rowIndex - 1].id) : undefined);
              return <React.Fragment key={row.id}>
              {startsArea && <tr className="pattern-group-row"><th scope="rowgroup" colSpan={Math.min(end, data.buckets.length) - start + 1}><span>{categoryName(area ?? "")}</span></th></tr>}
              <tr data-pattern-row="">
                <th scope="row">{name(row.id)}</th>
                {row.cells.slice(start, end).map((cell, offset) => {
                  const index = start + offset;
                  const label = selectionTitle(row, cell, index) + (cell.rate === null ? "" : " · " + cell.rate + "% " + t("Practiced","تمرین کردم"));
                  const tint = cell.rate == null ? undefined : { background: practiceTint(cell.rate), color: cell.rate < 13 || cell.rate > 87 ? "#fff" : "#173f3a" };
                  const className = "pattern-square pattern-tone-" + cell.tone;
                  return (
                    <td key={cell.from} className={columnClass(cell.from)}>
                      {print ? <span className={className} style={tint} title={label}>{symbols[cell.tone]}</span> : (
                        <button
                          type="button"
                          className={className}
                          style={tint}
                          title={label}
                          aria-label={label}
                          aria-pressed={selected?.id === row.id && selected.index === index}
                          tabIndex={(selectedCell ? selected?.id === row.id && selected.index === index : rowIndex === 0 && index === 0) ? 0 : -1}
                          onKeyDown={(event) => moveCell(event, row.id, index)}
                          onClick={() => setSelected({ id: row.id, index })}
                        >
                          <span aria-hidden="true">{cell.rate == null ? symbols[cell.tone] : cell.tone === "mixed" ? "•" : symbols[cell.tone]}</span>
                        </button>
                      )}
                    </td>
                  );
                })}
              </tr>
              </React.Fragment>;
            })}
          </tbody>
        </table>
      ))}
    </div>
  </> : null;
  return <section className={`analytics-pattern-visual${print ? " pattern-visual-print" : ""}`} aria-label={t("Visual pattern overview", "نمای تصویری الگوها")}>
    <h3>{t("Your patterns at a glance", "الگوهای شما در یک نگاه")}</h3>{print && <p>{t("See what you practice consistently and where Needs attention repeats. These visuals use the same selected dates as your detailed information.", "ببینید چه اصولی را پیوسته تمرین می‌کنید و کجا «نیازمند توجه» تکرار می‌شود. این نمودارها از همان تاریخ‌های انتخاب‌شده در اطلاعات جزئی استفاده می‌کنند.")}</p>}
    {printTrends && <div className="pattern-summary-grid"><article className="pattern-summary-strength"><h4>{t("Consistent practice", "تمرین پیوسته")}</h4>{miniList(printTrends.strengths, "practiced")}</article><article className="pattern-summary-focus"><h4>{t("Ongoing focus","نیاز به توجه مستمر")}</h4>{miniList(printTrends.focus, "attention")}</article></div>}
    {print && <p className="pattern-method-note">{t("First half compared with second half","مقایسه نیمه اول با نیمه دوم")}</p>}
    {!print && <div className="pattern-view-tabs" role="tablist" onKeyDown={navigateTabs} aria-label={t("Choose a pattern view", "انتخاب نمای الگوها")}><button id="pattern-overview-tab" type="button" role="tab" aria-selected={view === "overview"} tabIndex={view === "overview" ? 0 : -1} aria-controls="pattern-overview-panel" onClick={() => setView("overview")}>{t("Principle overview", "نمای کلی اصول")}</button><button id="pattern-map-tab" type="button" role="tab" aria-selected={view === "map"} tabIndex={view === "map" ? 0 : -1} aria-controls="pattern-map-panel" onClick={() => setView("map")}>{t("Pattern map", "نقشه الگوها")}</button></div>}
    {view === "map" && !print && <div className="practice-scale">
      <span>{t("Practiced share","سهم تمرین")}</span>
      {[0,25,50,75,100].map(n=><span key={n}><i style={{background:practiceTint(n)}}/>{n}%</span>)}
    </div>}
    <details className="pattern-key" open={print || view === "overview"}>
      <DisclosureSummary>{t("Patterns across the selected dates","الگوها در تاریخ‌های انتخاب‌شده")}</DisclosureSummary>
    <div className="pattern-legend">{(["practiced", "attention", "mixed", "na", "unanswered", "no-entry"] as const).map((tone) => <span key={tone}><i className={`pattern-square pattern-tone-${tone}`} aria-hidden="true">{tone === "mixed" && !print ? "•" : symbols[tone]}</i>{tone === "practiced" ? t("Practiced", "تمرین کردم") : tone === "attention" ? t("Needs attention", "نیازمند توجه") : tone === "na" ? t("Didn’t come up today · saved answer", "امروز پیش نیامد · پاسخ ذخیره‌شده") : toneLabel(tone, t)}</span>)}</div>
    <p className="pattern-method-note">{print ? t("Green and orange summarize answered questions only. Didn’t come up today, unanswered questions, and missing inventories stay separate. Mixed means both Practiced and Needs attention were recorded in that square.", "سبز و نارنجی فقط پرسش‌های پاسخ‌داده‌شده را خلاصه می‌کنند. «امروز پیش نیامد»، پرسش‌های بی‌پاسخ و روزهای بدون ترازنامه جدا می‌مانند. ترکیبی یعنی در آن خانه هم «تمرین کردم» و هم «نیازمند توجه» ثبت شده است.") : <>{t("Mixed means both Practiced and Needs attention were recorded in that square.", "ترکیبی یعنی در آن خانه هم «تمرین کردم» و هم «نیازمند توجه» ثبت شده است.")}</>}</p>
    <p>{data.interval === "day" ? t("Each square is one principle on one day. Look across a row for repeated colors. Select a square to inspect the actual answers.", "هر خانه یک اصل در یک روز است. تکرار رنگ‌ها را در هر ردیف ببینید. برای بررسی پاسخ‌های واقعی، یک خانه را انتخاب کنید.") : data.interval === "week" ? t("For longer ranges, each square groups one calendar week. Select a square to see its dates and answers.", "برای بازه‌های طولانی‌تر، هر خانه یک هفته تقویمی را نشان می‌دهد. برای دیدن تاریخ‌ها و پاسخ‌ها، یک خانه را انتخاب کنید.") : t("For ranges longer than a year, each square groups one calendar month. Select a square to see its dates and answers.", "برای بازه‌های طولانی‌تر از یک سال، هر خانه یک ماه تقویمی را نشان می‌دهد. برای دیدن تاریخ‌ها و پاسخ‌ها، یک خانه را انتخاب کنید.")}</p>
    <p className="pattern-method-note">{t("Purple squares are saved answers marked Didn’t come up today. Only dotted white squares mean no saved inventory.", "خانه‌های بنفش، پاسخ‌های ذخیره‌شده با گزینه «امروز پیش نیامد» هستند. فقط خانه‌های سفید نقطه‌چین یعنی ترازنامه‌ای ذخیره نشده است.")}</p>
    {!print && <p className="pattern-method-note">{t("Keyboard: use arrow keys to move between squares; Home and End move to the first and last date.", "صفحه‌کلید: با کلیدهای جهت‌نما بین خانه‌ها حرکت کنید؛ Home و End به نخستین و آخرین تاریخ می‌روند.")}</p>}
    </details>
    {(view === "overview" || print) && <div id={print ? undefined : "pattern-overview-panel"} role={print ? undefined : "tabpanel"} aria-labelledby={print ? undefined : "pattern-overview-tab"}>{!print && <label className="pattern-sort">{t("Sort principles by", "مرتب‌سازی اصول بر اساس")}<select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="attention">{t("Needs attention most often", "بیشترین پاسخ نیازمند توجه")}</option><option value="practiced">{t("Practiced most often", "بیشترین تمرین")}</option><option value="principle">{t("Principle name", "نام اصل")}</option></select></label>}{bars}{!print && <button type="button" className="button button-outline button-small" aria-expanded={showAll} onClick={() => setShowAll((value) => !value)}>{showAll ? t("Show fewer principles", "نمایش اصول کمتر") : t("Show all 24 principles", "نمایش هر ۲۴ اصل")}</button>}</div>}
    {(view === "map" || print) && <div id={print ? undefined : "pattern-map-panel"} role={print ? undefined : "tabpanel"} aria-labelledby={print ? undefined : "pattern-map-tab"}>{map}</div>}
  </section>;
}
