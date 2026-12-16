"use client";

import { DisclosureSummary } from "./disclosure-summary";
import { navigateTabs } from "./tab-keys";
import * as React from "react";
import { BarChart3, BookOpenText, MoonStar, ShieldCheck } from "lucide-react";
import { createDemoAnalytics, dateBefore } from "./demo-analytics";
const Step10Analytics = React.lazy(() => import("./step10-analytics").then(m => ({default:m.Step10Analytics})));
import { Step10Inventory, createDemoStep10Data, type Step10Data } from "./step10-inventory";
const Step4Inventory = React.lazy(() => import("./step4-inventory").then(m => ({default: m.Step4Inventory})));
const RecoveryLearningCenter = React.lazy(() => import("./recovery-learning-center").then(m=>({default:m.RecoveryLearningCenter})));
import { useLanguage } from "./language-provider";
import { useSerenityJournal } from "./serenity";
import { recordSiteAction } from "@/lib/site-analytics";
import type { SiteAnalyticsAction } from "@/lib/site-analytics-config";
import { defaultReportPeriod } from "@/lib/step10-report-period";
import { todayIso } from "@/lib/inventory";

declare global {
  interface Document {
    modelContext?: {
      registerTool: (tool: unknown, options?: { signal?: AbortSignal }) => void | Promise<void>;
    };
  }
}

export function DemoWorkspace() {
  const { ready } = useLanguage();
  return ready ? <ReadyDemoWorkspace /> : <p role="status">Recovery Inventory…</p>;
}

function ReadyDemoWorkspace() {
  const { language, t } = useLanguage();
  const [activeStep, setActiveStep] = React.useState<"10" | "4" | "analytics" | "learning">("10");
  const [demoDraft, setDemoDraft] = React.useState<Step10Data>(() => createDemoStep10Data(t));
  const [reportPeriod, setReportPeriod] = React.useState(() => defaultReportPeriod(todayIso()));
  useSerenityJournal(activeStep === "4" ? "step4" : activeStep === "10" ? "step10" : null, demoDraft.date);

  const chooseStep = React.useCallback((next: "10" | "4" | "analytics" | "learning") => {
    const actions: Record<typeof next, SiteAnalyticsAction> = {
      "10": "demo_step10",
      "4": "demo_step4",
      analytics: "demo_analytics",
      learning: "demo_learning",
    };
    setActiveStep(next);
    if (next === "analytics") setReportPeriod({ mode:"range", from:dateBefore(todayIso(),29), through:todayIso() });
    recordSiteAction(actions[next]);
  }, []);

  React.useEffect(() => {
    const step = new URLSearchParams(window.location.search).get("step");
    if (step === "4" || step === "10" || step === "analytics" || step === "learning") {
      const timer = window.setTimeout(() => chooseStep(step), 0);
      return () => window.clearTimeout(timer);
    }
  }, [chooseStep]);

  React.useEffect(() => {
    const context = document.modelContext;
    if (!context?.registerTool) return;
    const lifecycle = new AbortController();
    try {
      void Promise.resolve(context.registerTool({
        name: "open_inventory_demo",
        title: "Open inventory demo",
        description: "Open the Step 10, Step 4, Step 10 analytics, or recovery learning demo on this page.",
        inputSchema: {
          type: "object",
          properties: { step: { type: "string", enum: ["10", "4", "analytics", "learning"] } },
          required: ["step"],
          additionalProperties: false,
        },
        annotations: { readOnlyHint: false, untrustedContentHint: false },
        execute(input: unknown) {
          const value = input as { step?: string };
          if (value.step !== "10" && value.step !== "4" && value.step !== "analytics" && value.step !== "learning") throw new Error("step must be 10, 4, analytics, or learning");
          chooseStep(value.step);
          window.requestAnimationFrame(() => document.querySelector("[data-inventory]")?.scrollIntoView({ behavior: "smooth", block: "start" }));
          return { opened: `step_${value.step}` };
        },
      }, { signal: lifecycle.signal })).catch(() => undefined);
    } catch {
      // The page works normally when WebMCP is unavailable.
    }
    return () => lifecycle.abort();
  }, [chooseStep]);

  return (
    <div className="workspace-shell">
      <div className="workspace-tabs" role="tablist" onKeyDown={navigateTabs} aria-label={t("Choose an inventory", "انتخاب ترازنامه")}>
        <button className={`workspace-tab${activeStep === "10" ? " is-active" : ""}`} type="button" onClick={() => chooseStep("10")} role="tab" aria-selected={activeStep === "10"} tabIndex={activeStep === "10" ? 0 : -1}>
          <MoonStar size={17} /><span>{t("Step 10 Daily Inventory", "ترازنامه روزانه قدم دهم")}</span>
        </button>
        <button className={`workspace-tab${activeStep === "4" ? " is-active" : ""}`} type="button" onClick={() => chooseStep("4")} role="tab" aria-selected={activeStep === "4"} tabIndex={activeStep === "4" ? 0 : -1}>
          <BookOpenText size={17} /><span>{t("Step 4 Personal Inventory", "ترازنامه شخصی قدم چهارم")}</span>
        </button>
        <button className={`workspace-tab${activeStep === "analytics" ? " is-active" : ""}`} type="button" onClick={() => chooseStep("analytics")} role="tab" aria-selected={activeStep === "analytics"} tabIndex={activeStep === "analytics" ? 0 : -1}>
          <BarChart3 size={17} />{t("Step 10 analytics", "تحلیل قدم ۱۰")}
        </button>
        <button className={`workspace-tab${activeStep === "learning" ? " is-active" : ""}`} type="button" onClick={() => chooseStep("learning")} role="tab" aria-selected={activeStep === "learning"} tabIndex={activeStep === "learning" ? 0 : -1}>
          <BookOpenText size={17} />{t("Learning center", "مرکز آموزش")}
        </button>
      </div>
      <React.Suspense fallback={<p role="status">…</p>}>
      {activeStep === "10" ? <Step10Inventory demo initialData={demoDraft} onChange={setDemoDraft} onOpenLearning={() => chooseStep("learning")} reportPeriod={reportPeriod} onReportPeriodChange={setReportPeriod} /> : activeStep === "4" ? <Step4Inventory demo onOpenLearning={() => chooseStep("learning")} /> : activeStep === "analytics" ? <Step10Analytics demo selectedDay={demoDraft.date} onOpenDate={(date) => { const day = createDemoAnalytics(demoDraft, t).days.find((item) => item.date === date); if (day) setDemoDraft({ ...createDemoStep10Data(t), date, states: day.states as Step10Data["states"], attentionNotes: day.notes as Step10Data["attentionNotes"], ...day.reflections }); chooseStep("10"); }} reportInventory={demoDraft} reportPeriod={reportPeriod} onReportPeriodChange={setReportPeriod} /> : <RecoveryLearningCenter demo />}
      </React.Suspense>
      {activeStep === "analytics" && <details className="demo-report-choices audit-disclosure" aria-labelledby="demo-report-choices-title">
        <DisclosureSummary variant="row" icon={BarChart3} id="demo-report-choices-title">{t("Member report choices", "گزینه‌های گزارش اعضا")}</DisclosureSummary>
        <div className="demo-report-choice-grid">
          <article><h3>{t("Sponsor summary", "خلاصه برای راهنما")}</h3><p>{t("Selected-day counts and an inventory chart by default; choose a week, month, year, or custom range for a broader report.", "شمارش‌ها و نمودار ترازنامه به‌طور پیش‌فرض برای روز انتخاب‌شده‌اند؛ برای گزارشی گسترده‌تر هفته، ماه، سال یا بازه دلخواه را انتخاب کنید.")}</p></article>
          <article><h3>{t("Chart only", "فقط نمودار")}</h3><p>{t("A printable inventory chart for one day or a chosen range, without inventory pages or written reflections.", "نمودار ترازنامه قابل چاپ برای یک روز یا بازه انتخاب‌شده، بدون صفحه ترازنامه یا بازتاب‌های نوشته‌شده.")}</p></article>
          <article><h3>{t("Full journal", "دفتر کامل")}</h3><p>{t("Complete daily entries for selected dates, with an option to include analytics and an inventory chart for those same dates.", "نوشته‌های کامل روزانه برای تاریخ‌های انتخاب‌شده، همراه با گزینه افزودن تحلیل و نمودار ترازنامه برای همان تاریخ‌ها.")}</p></article>
          <article><h3>{t("Pattern map", "نقشه الگوها")}</h3><p>{t("Saved answers only. Written reflections and notes stay private.", "فقط پاسخ‌های ذخیره‌شده. نوشته‌ها و یادداشت‌ها خصوصی می‌مانند.")}</p></article>
        </div>
      </details>}
      <section className="public-learning-cta demo-membership-cta" aria-labelledby="demo-membership-title">
        <div aria-hidden="true"><ShieldCheck size={25} /></div>
        <header>
          <h2 id="demo-membership-title">{t("Keep a private journal", "دفتر خصوصی خودتان را داشته باشید")}</h2>
          <p>{t("Create a free account to save up to 30 daily Step 10 entries in your first 30 days. Review your own patterns, export your entries, and upgrade the same account whenever you choose.", "حساب رایگان بسازید تا در ۳۰ روز اول تا ۳۰ ترازنامه روزانه قدم ۱۰ ذخیره کنید. الگوهای خود را مرور کنید، خروجی بگیرید و هر زمان خواستید همان حساب را ارتقا دهید.")}</p>
          <p><small>{t("Paid plans renew monthly or yearly, according to your choice. Cancel anytime.", "طرح‌های پولی بر اساس انتخاب شما ماهانه یا سالانه تمدید می‌شوند. هر زمان می‌توانید لغو کنید.")}</small></p>
        </header>
        <nav aria-labelledby="demo-membership-title">
          <a className="button button-primary" href={`/join?lang=${language}`}>{t("Start my free month", "شروع ماه رایگان من")}</a>
        </nav>
      </section>
    </div>
  );
}
