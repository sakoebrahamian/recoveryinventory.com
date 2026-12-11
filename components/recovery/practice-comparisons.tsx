"use client";

import * as React from "react";
import { questionWithPrinciple, step10Questions } from "@/lib/inventory";
import type { AnalyticsDay } from "@/lib/step10-analytics";
import { countQuestionDays } from "@/lib/step10-detail";
import { dateTimeFormat, languageLocale } from "@/lib/languages";
import { useLanguage } from "./language-provider";

export function PracticeComparisons({ days }: { days: AnalyticsDay[] }) {
  const { language,t } = useLanguage();
  const [question, setQuestion] = React.useState("");
  const locale = languageLocale(language);
  const fmt = dateTimeFormat(locale,{weekday:"short",timeZone:"UTC"});
  const numbers = new Intl.NumberFormat(locale);
  const percent = new Intl.NumberFormat(locale,{style:"percent",maximumFractionDigits:0});
  const ids = question ? [question] : step10Questions.map(q => q.id);
  const family = (day: AnalyticsDay) => Boolean(day.reflections.familyContext?.trim());
  const totals = (slice: AnalyticsDay[]) => {
    const { practiced, answered } = countQuestionDays(slice, ids);
    const value = answered ? practiced / answered : null;
    return { label: value == null ? "—" : percent.format(value), extent: (value ?? 0) * 100 + "%", count: numbers.format(practiced) + "/" + numbers.format(answered) };
  };
  if (!days.length) return null;
  return <section className="analytics-panel practice-comparisons">
    <div className="practice-filter">
      <h3>{t("When patterns show up","چه زمانی الگوها ظاهر می‌شوند")}</h3>
      <label>{t("Practiced share","سهم تمرین")}
        <select value={question} onChange={e=>setQuestion(e.target.value)}>
          <option value="">{t("All questions","همه پرسش‌ها")}</option>
          {step10Questions.map(q=><option key={q.id} value={q.id}>{questionWithPrinciple(q.id,language)}</option>)}
        </select>
      </label>
    </div>
    <div className="practice-visuals">
      <div className="weekday-strip">{Array.from({length:7}, (_,i) => {
        const day = (i+1)%7;
        const result = totals(days.filter(d=>new Date(d.date+"T12:00:00Z").getUTCDay()===day));
        return <div key={day} title={result.count}>
          <strong>{result.label}</strong><span><i style={{height:result.extent}} /></span>
          <b>{fmt.format(new Date(Date.UTC(2026,10,1+day)))}</b>
          <span className="sr-only">{result.count}</span>
        </div>;
      })}</div>
      <div className="family-bars">{[true,false].map(hasNote=>{
        const result = totals(days.filter(d=>family(d)===hasNote));
        return <div key={String(hasNote)}>
          <span>{hasNote ? t("With a family note","همراه یادداشت خانوادگی") : t("Without a family note","بدون یادداشت خانوادگی")}</span>
          <span><strong>{result.label}</strong> <bdi>{result.count}</bdi></span>
          <div><i style={{width:result.extent}} /></div>
        </div>;
      })}</div>
    </div>
    <p>{t("These are observations from your own answers, not causes or a recovery grade.","این‌ها مشاهداتی از پاسخ‌های شما هستند و علت یا نمره بهبودی نیستند.")}</p>
  </section>;
}
