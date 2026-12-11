"use client";

import * as React from "react";
import { questionWithPrinciple, step10Questions } from "@/lib/inventory";
import type { AnalyticsDay } from "@/lib/step10-analytics";
import { countQuestionDays } from "@/lib/step10-detail";
import { familyReflectionGroups } from "@/lib/step10-trends";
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
  const family = familyReflectionGroups(days);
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
    </div>
    <p>{t("These are observations from your own answers, not causes or a recovery grade.","این‌ها مشاهداتی از پاسخ‌های شما هستند و علت یا نمره بهبودی نیستند.")}</p>
    {family && <section className="family-comparison" aria-labelledby="family-comparison-title">
      <h4 id="family-comparison-title">{t("Family Circumstances and Your Daily Practice", "شرایط خانواده و تمرین روزانه شما")}</h4>
      <p>{t("In your Step 10 Daily Inventory, you have the option to reflect on how another person’s drinking or substance use affected you or your family. This chart compares how often you practiced your principles on days you completed that reflection and days you left it blank.", "در ترازنامه روزانه گام دهم، می‌توانید درباره تأثیر مصرف الکل یا مواد فرد دیگری بر خود یا خانواده‌تان بنویسید. این نمودار نشان می‌دهد در روزهایی که به این پرسش پاسخ دادید و روزهایی که آن را خالی گذاشتید، چند وقت یک‌بار اصولتان را به کار بستید.")}</p>
      <p>{t("Use these patterns to explore how family circumstances may influence your thoughts, feelings, and actions.", "از این الگوها کمک بگیرید تا ببینید شرایط خانواده چگونه می‌تواند بر افکار، احساسات و رفتار شما اثر بگذارد.")}</p>
      <div className="family-bars">
        {(["completed", "blank"] as const).map(group => {
          const result = totals(family[group]);
          return <div key={group}>
            <span>{group === "completed"
              ? t("Days you completed the family reflection", "روزهایی که به پرسش مربوط به خانواده پاسخ دادید")
              : t("Days you left the family reflection blank", "روزهایی که پرسش مربوط به خانواده را بی‌پاسخ گذاشتید")}</span>
            <span><strong>{result.label}</strong> <bdi dir="ltr">{result.count}</bdi></span>
            <div aria-hidden="true"><i style={{width: result.extent}} /></div>
          </div>;
        })}
      </div>
      <p className="family-explanation">{t("Percentages are based on your “Practiced” and “Needs attention” responses. Leaving the reflection blank does not necessarily mean there were no family challenges. These patterns are meant to encourage self-awareness, without judgment or blame.", "درصدها بر اساس پاسخ‌های «تمرین کردم» و «نیاز به توجه» محاسبه می‌شوند. خالی گذاشتن این بخش لزوماً به این معنا نیست که در خانواده چالشی نداشته‌اید. هدف از نمایش این الگوها، کمک به خودآگاهی بیشتر، بدون قضاوت یا سرزنش است.")}</p>
    </section>}
  </section>;
}
