"use client";

import { DisclosureSummary } from "./disclosure-summary";
import { useState } from "react";
import { dateTimeFormat, isRtlLanguage, languageLocale } from "@/lib/languages";
import { principles, todayIso, step10QuestionSetVersion } from "@/lib/inventory";
import { calculateStep10PeriodAnalytics } from "@/lib/step10-analytics";
import { reflectionEntries } from "@/lib/step10-detail";
import { formatStep10FocusedReport } from "@/lib/step10-report";
import { reflectionText } from "@/lib/reflection-copy";
import type { ReportBounds } from "@/lib/step10-report-period";
import { useLanguage } from "./language-provider";
import { createDemoAnalytics, dateBefore } from "./demo-analytics";
import { dailyPracticeSeries } from "@/lib/step10-visuals";
import { buildStep10Patterns, practiceTint } from "@/lib/step10-patterns";
import { localizedText } from "@/lib/localization";
import { MemberTestimonial } from "./member-testimonials";

const week = [
  { date: "2026-11-16", state: "na" },
  { date: "2026-11-17", state: "attention" },
  { date: "2026-11-18", state: "practiced" },
  { date: "2026-11-19", state: "na" },
  { date: "2026-11-20", state: "attention" },
  { date: "2026-11-21", state: "practiced" },
  { date: "2026-11-22", state: "na" },
] as const;
const bounds: ReportBounds = { mode: "week", from: week[0].date, through: week[6].date };

export function PatternHistoryExample() {
  const { language, t } = useLanguage();
  const [selected, setSelected] = useState<string[]>([]);
  const through = todayIso();
  const period = { mode: "range" as const, from:dateBefore(through,29), through };
  const sample = createDemoAnalytics(undefined,t,period.from,period.through);
  const points = dailyPracticeSeries(sample.days,period);
  const patterns = buildStep10Patterns(sample,period);
  const axis = dateTimeFormat(languageLocale(language),{day:"numeric",month:"short", timeZone:"UTC"});
  const x = (index: number) => 10 + (isRtlLanguage(language) ? 29-index : index)*18;
  const y = (rate: number) => 154 - rate * 1.44;
  const average = points.flatMap((point,index)=>point.average == null ? [] : [x(index)+","+y(point.average)]).join(" ");
  const analytics = calculateStep10PeriodAnalytics(week.map(({ date, state }) => ({
    date,
    payload: {
      questionSetVersion: step10QuestionSetVersion,
      states: { patience: state },
      attentionNotes: date === "2026-11-17" ? { patience: t("I became impatient when plans changed.", "وقتی برنامه‌ها تغییر کرد بی‌صبر شدم.") } : {},
      highlights: date === "2026-11-21" ? reflectionText(language, "secondNote") : "",
    },
  })), bounds);
  const notes = reflectionEntries(analytics);
  const report = formatStep10FocusedReport(analytics, bounds, ["patience"], selected, language, t, true);

  return (
    <section className="ri-section pattern-history-example" aria-labelledby="pattern-history-title">
      <div className="ri-section-heading">
        <h2 id="pattern-history-title">{t("Step 10 analytics","تحلیل قدم ۱۰")}</h2>
        <p>{t("Sample data","داده‌های نمونه")} · {t("Last 30 saved days","۳۰ روز ذخیره‌شده اخیر")}</p>
      </div>
      <div className="pattern-history-layout">
        <div className="pattern-history-panel">
          <h3>{t("Practiced share over time","سهم تمرین در طول زمان")}</h3>
          <div className="mini-trend">
            <strong>{sample.practiceRate}%</strong>
            <span>{t("Practiced share","سهم تمرین")} · {t("7-day average","میانگین ۷ روزه")}</span>
            <svg role="img" viewBox="0 0 542 164" aria-label={t("Practiced share over time","سهم تمرین در طول زمان")}>
              {[0,25,50,75,100].map(value=><line key={value} x1="8" x2="534" y1={y(value)} y2={y(value)} stroke="currentColor" opacity=".14"/>)}
              {points.map((point,i)=>point.rate!=null && <circle key={point.date} cx={x(i)} cy={y(point.rate)} r="4" fill="currentColor"><title>{axis.format(new Date(point.date+"T12:00Z"))} · {point.rate}%</title></circle>)}
              <polyline points={average} stroke="var(--theme-accent,#ae5535)" strokeWidth="4" fill="none" strokeLinejoin="round" strokeLinecap="round"/>
            </svg>
            <div>{[period.from,through].map(date=><time dateTime={date} key={date}>{axis.format(new Date(date+"T12:00Z"))}</time>)}</div>
          </div>
          <div className="mini-heat">{patterns.rows.slice(0,4).map((row,i)=><div key={row.id}>
            <span>{localizedText(principles[i], language)}</span>
            <div>{row.cells.map(cell=><i key={cell.from} title={cell.from+" · "+(cell.rate==null?"—":cell.rate+"%")} style={{background:cell.rate == null ? "#aa99cb" : practiceTint(cell.rate)}} />)}</div>
          </div>)}</div>
          <details className="ri-sponsor-example">
            <DisclosureSummary expandedLabel={t("Hide sponsor summary", "پنهان کردن خلاصه برای راهنما")}>{reflectionText(language, "previewSponsor")}</DisclosureSummary>
            <p>{reflectionText(language, "weekCaption")} · {reflectionText(language, "chooseSample")}</p>
            <div className="ri-sponsor-samples">
              {notes.map((note) => (
                <label key={note.id}>
                  <input type="checkbox" checked={selected.includes(note.id)} onChange={(event) => {
                    const checked = event.target.checked;
                    setSelected((current) => checked ? [...current, note.id] : current.filter((id) => id !== note.id));
                  }} />
                  <span>{note.text}</span>
                </label>
              ))}
            </div>
            <pre className="ri-sponsor-preview" aria-label={reflectionText(language, "previewSponsor")}>{report}</pre>
          </details>
          <a className="text-link pattern-history-demo" href={"/demo?step=analytics&lang=" + language}>
            {t("Explore the interactive analytics demo", "مشاهده نمونه تعاملی تحلیل")}
          </a>
        </div>
        <MemberTestimonial memberId="nancy" />
      </div>
    </section>
  );
}
