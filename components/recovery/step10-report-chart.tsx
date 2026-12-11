"use client";

import { principleQuestion, questionPrincipleName } from "@/lib/inventory";
import { BarChart3 } from "lucide-react";
import type { Step10AnalyticsData } from "@/lib/step10-analytics";
import type { ReportBounds } from "@/lib/step10-report-period";
import { useLanguage } from "./language-provider";
import { DisclosureSummary } from "./disclosure-summary";

type ChartProps = { analytics: Step10AnalyticsData; bounds: ReportBounds };

export function Step10ChartPreview({ analytics, bounds, open, onOpenChange }: ChartProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useLanguage();
  return (
    <details className="step10-report-preview" open={open} onToggle={event => onOpenChange(event.currentTarget.open)}>
      <DisclosureSummary icon={BarChart3} expandedLabel={t("Hide inventory chart", "پنهان کردن نمودار ترازنامه")}>
        {t("Preview inventory chart", "پیش‌نمایش نمودار ترازنامه")}
      </DisclosureSummary>
      {open && <Step10ReportChart analytics={analytics} bounds={bounds} />}
    </details>
  );
}

export function Step10ReportChart({ analytics, bounds }: ChartProps) {
  const { language, t } = useLanguage();
  const daily = bounds.mode === "day" || bounds.mode === "today";
  const total = analytics.principles.reduce((sum, item) => sum + item.practiced + item.attention + item.na + item.unanswered, 0);
  const unanswered = Math.max(0, total - analytics.totalPracticed - analytics.totalAttention - analytics.totalNA);
  const groups = [
    { label: t("Practiced", "تمرین کردم"), count: analytics.totalPracticed, kind: "practiced" },
    { label: t("Needs attention", "نیازمند توجه"), count: analytics.totalAttention, kind: "attention" },
    { label: t("Didn’t come up today", "امروز پیش نیامد"), count: analytics.totalNA, kind: "na" },
    { label: t("Not answered", "پاسخ داده نشده"), count: unanswered, kind: "unanswered" },
  ] as const;
  return (
    <section className="step10-report-chart" aria-label={t("Visual summary by inventory question", "خلاصه تصویری بر اساس پرسش ترازنامه")}>
      <h3>{t("Daily questions at a glance", "پرسش‌های روزانه در یک نگاه")}</h3>
      {analytics.totalEntries === 0 ? <p>{t("No saved Step 10 inventories in this period.", "هیچ ترازنامه ذخیره‌شده گام ۱۰ در این بازه وجود ندارد.")}</p> : <>
      <div className="step10-report-chart-total" role="img" aria-label={groups.map((group) => `${group.label}: ${group.count}`).join("; ")}>
        {groups.map((group) => group.count > 0 && <span key={group.kind} className={`is-${group.kind}`} style={{ width: `${total ? group.count / total * 100 : 0}%` }} />)}
      </div>
      <div className="step10-report-chart-legend">{groups.map((group) => <span key={group.kind} className={`is-${group.kind}`}>{group.label} <strong>{group.count}</strong></span>)}</div>
      <p>{daily
        ? t("One day shows the recorded choice for each question. It is not a trend.", "یک روز انتخاب ثبت‌شده هر پرسش را نشان می‌دهد، نه یک روند را.")
        : t("Each bar shows Practiced, Needs attention, Didn’t come up today, and unanswered across saved days. Didn’t come up today and unanswered do not affect the Practiced percentage.", "هر نوار «تمرین کردم»، «نیازمند توجه»، «امروز پیش نیامد» و پاسخ‌های خالی را در روزهای ذخیره‌شده نشان می‌دهد. «امروز پیش نیامد» و پاسخ‌های خالی بر درصد «تمرین کردم» تأثیری ندارند.")}</p>
      <div className="step10-report-chart-rows">
        {analytics.principles.map((item) => {
          const name = principleQuestion(item.id, language);
          const rowTotal = item.practiced + item.attention + item.na + item.unanswered;
          const state = item.practiced ? "practiced" : item.attention ? "attention" : item.na ? "na" : "unanswered";
          return <div className={`step10-report-chart-row${daily ? " is-daily" : ""}`} key={item.id}>
            <strong>{name}<small className="question-principle">{t("Principle", "اصل")}: {questionPrincipleName(item.id, language)}</small></strong>
            <div className="step10-report-chart-bar" role="img" aria-label={daily
              ? `${name}: ${groups.find((group) => group.kind === state)?.label}`
              : `${name}: ${item.practiced} ${t("Practiced", "تمرین کردم")}, ${item.attention} ${t("Needs attention", "نیازمند توجه")}, ${item.na} ${t("Didn’t come up today", "امروز پیش نیامد")}, ${item.unanswered} ${t("Not answered", "پاسخ داده نشده")}`}>
              {groups.map((group) => {
                const count = item[group.kind];
                return count > 0 && <span key={group.kind} className={`is-${group.kind}`} style={{ width: `${rowTotal ? count / rowTotal * 100 : 0}%` }} />;
              })}
            </div>
            {daily
              ? <span className={`step10-report-chart-state is-${state}`}>{groups.find((group) => group.kind === state)?.label}</span>
              : <span className="step10-report-chart-count">{item.practiced}/{item.answered} {t("Practiced", "تمرین کردم")}{item.na ? ` · ${item.na} ${t("Didn’t come up today", "امروز پیش نیامد")}` : ""}</span>}
          </div>;
        })}
      </div>
      </>}
    </section>
  );
}
