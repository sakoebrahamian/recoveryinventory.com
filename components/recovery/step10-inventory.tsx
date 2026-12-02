"use client";

import { localizedText } from "@/lib/localization";

import * as React from "react";
import { BarChart3, BookOpenText, Copy, FileDown, MoreHorizontal, RotateCcw, Save, Share2 } from "lucide-react";
import {
  formatDisplayDate,
  principleCategories,
  principleQuestion,
  questionPrincipleName,
  reflectionPrincipleNames,
  step10Questions,
  step10QuestionSetVersion,
  type PrincipleState,
  todayIso,
} from "@/lib/inventory";
import { calculateStep10Analytics } from "@/lib/step10-analytics";
import { formatStep10SponsorReport } from "@/lib/step10-report";
import { copyStep10Report, shareStep10Report } from "@/lib/step10-share";
import { defaultReportPeriod, reportBounds, type ReportPeriod } from "@/lib/step10-report-period";
import { step10PracticeGuidance } from "@/lib/recovery-guidance";
import { reflectionText } from "@/lib/reflection-copy";
import { useLanguage } from "./language-provider";
import { MorningIntention } from "./reflection-journal";
import { ReportPeriodPicker } from "./report-period-picker";
import { Step10ReportChart } from "./step10-report-chart";
import { createDemoAnalytics } from "./step10-analytics";
import { useReportAnalytics } from "./use-report-analytics";

type Step10Data = {
  questionSetVersion?: number;
  date: string;
  mood: string;
  states: Record<string, PrincipleState | undefined>;
  attentionNotes: Record<string, string | undefined>;
  highlights: string;
  attention: string;
  patternAction: string;
  familyContext: string;
  amends: string;
  tomorrow: string;
  gratitude: string;
};

type Step10InventoryProps = {
  demo?: boolean;
  initialData?: Partial<Step10Data>;
  onSave?: (data: Step10Data) => Promise<void> | void;
  onExport?: () => void;
  onExportChart?: () => void;
  onExportPattern?: () => void;
  onOpenLearning?: () => void;
  onChange?: (data: Step10Data) => void;
  onDirtyChange?: (dirty: boolean) => void;
  reportPeriod?: ReportPeriod;
  onReportPeriodChange?: (period: ReportPeriod) => void;
  refreshKey?: number;
  onOpenMorning?: (date: string) => void;
};

const demoStates: Record<string, PrincipleState> = {
  honesty: "practiced",
  "honesty-motives": "attention",
  "open-mindedness": "practiced",
  "open-mindedness-being-mistaken": "practiced",
  willingness: "practiced",
  "willingness-accepting-help": "practiced",
  humility: "attention",
  "humility-asking-for-help": "practiced",
  responsibility: "practiced",
  acceptance: "attention",
  patience: "attention",
  "patience-pausing": "practiced",
  courage: "practiced",
  kindness: "practiced",
  boundaries: "na",
  integrity: "practiced",
  gratitude: "practiced",
  mindfulness: "practiced",
};

export function createDemoStep10Data(t: (english: string, farsi: string) => string): Step10Data {
  return {
    questionSetVersion: step10QuestionSetVersion,
    date: todayIso(),
    mood: "steady",
    states: { ...demoStates },
    attentionNotes: {
      patience: t("I became impatient when plans changed.", "وقتی برنامه‌ها تغییر کرد بی‌صبر شدم."),
      "honesty-motives": t("I wanted approval and did not admit that to myself at first.", "در ابتدا به خودم نگفتم که به دنبال تأیید دیگران بودم."),
    },
    highlights: t("I paused before answering a difficult message and asked for help when I needed it.", "پیش از پاسخ به یک پیام دشوار مکث کردم و وقتی نیاز داشتم کمک خواستم."),
    attention: t("I became impatient when plans changed.", "وقتی برنامه‌ها تغییر کرد بی‌صبر شدم."),
    patternAction: "",
    familyContext: "",
    amends: "",
    tomorrow: t("Pause, breathe, and listen before responding.", "پیش از پاسخ دادن مکث کنم، نفس بکشم و گوش بدهم."),
    gratitude: t("A clear conversation and a quiet walk.", "یک گفت‌وگوی روشن و یک پیاده‌روی آرام."),
  };
}

/** Unsaved answers live only in this browser tab (sessionStorage) and are removed once saved. */
function readStep10Draft(key: string, date: string): Step10Data | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    const draft = raw ? JSON.parse(raw) as Step10Data : null;
    return draft && typeof draft === "object" && draft.date === date && draft.states && typeof draft.states === "object" ? draft : null;
  } catch {
    return null;
  }
}

export function Step10Inventory({ demo = false, initialData, onSave, onExport, onExportChart, onExportPattern, onOpenLearning, onChange, onDirtyChange, reportPeriod, onReportPeriodChange, refreshKey = 0, onOpenMorning }: Step10InventoryProps) {
  const { language, t } = useLanguage();
  const [mode, setMode] = React.useState<"quick" | "full">("full");
  React.useEffect(() => {
    if (!demo || new URLSearchParams(window.location.search).get("mode") !== "quick") return;
    const timer = window.setTimeout(() => setMode("quick"), 0);
    return () => window.clearTimeout(timer);
  }, [demo]);
  const [baseline] = React.useState<Step10Data>(() => {
    const sample = demo ? createDemoStep10Data(t) : null;
    return {
      questionSetVersion: step10QuestionSetVersion,
      date: initialData?.date ?? sample?.date ?? todayIso(),
      mood: initialData?.mood ?? "steady",
      states: initialData?.states ?? sample?.states ?? {},
      attentionNotes: initialData?.attentionNotes ?? sample?.attentionNotes ?? {},
      highlights: initialData?.highlights ?? sample?.highlights ?? "",
      attention: initialData?.attention ?? sample?.attention ?? "",
      patternAction: initialData?.patternAction ?? "",
      familyContext: initialData?.familyContext ?? "",
      amends: initialData?.amends ?? "",
      tomorrow: initialData?.tomorrow ?? sample?.tomorrow ?? "",
      gratitude: initialData?.gratitude ?? sample?.gratitude ?? "",
    };
  });
  const draftKey = `ri-step10-draft:${baseline.date}`;
  const [data, setData] = React.useState<Step10Data>(() => (!demo && onSave ? readStep10Draft(draftKey, baseline.date) : null) ?? baseline);
  const [restoredDraft, setRestoredDraft] = React.useState(() => data !== baseline);
  const [message, setMessage] = React.useState("");
  const [savedSnapshot, setSavedSnapshot] = React.useState(() => JSON.stringify(baseline));
  const dirty = JSON.stringify(data) !== savedSnapshot;
  const [saving, setSaving] = React.useState(false);
  const [mobileActionsOpen, setMobileActionsOpen] = React.useState(false);
  const [chartOpen, setChartOpen] = React.useState(true);
  const [editing, setEditing] = React.useState(false);
  const [localReportPeriod, setLocalReportPeriod] = React.useState<ReportPeriod>(() => defaultReportPeriod(initialData?.date ?? todayIso()));
  const floatingActionsRef = React.useRef<HTMLDivElement>(null);
  const mobileActionsButtonRef = React.useRef<HTMLButtonElement>(null);
  const mobileMenuRef = React.useRef<HTMLDivElement>(null);
  const chartRef = React.useRef<HTMLDetailsElement>(null);
  const period = reportPeriod ?? localReportPeriod;
  const setPeriod = onReportPeriodChange ?? setLocalReportPeriod;
  const choosePeriod = (next: ReportPeriod) => { setPeriod(next); setChartOpen(true); };
  const bounds = reportBounds(period, data.date);
  const draftDay = period.mode === "day" || (period.mode === "today" && data.date === bounds?.from);
  const rangeReport = useReportAnalytics(bounds, !demo && !draftDay, refreshKey);
  const reportAnalytics = bounds
    ? draftDay
      ? calculateStep10Analytics([{ date: data.date, payload: data }], bounds.through, bounds.from)
      : demo ? createDemoAnalytics(data, t, bounds.from, bounds.through) : rangeReport.analytics
    : null;

  React.useEffect(() => { onChange?.(data); }, [data, onChange]);
  React.useEffect(() => { onDirtyChange?.(dirty); }, [dirty, onDirtyChange]);
  React.useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);
  React.useEffect(() => {
    if (demo || !onSave) return;
    const timer = window.setTimeout(() => {
      try {
        if (dirty) window.sessionStorage.setItem(draftKey, JSON.stringify(data));
        else window.sessionStorage.removeItem(draftKey);
      } catch { /* storage unavailable: the unsaved-changes warning still protects the entry */ }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [data, dirty, draftKey, demo, onSave]);

  React.useEffect(() => {
    if (!mobileActionsOpen) return;
    mobileMenuRef.current?.querySelector("button")?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileActionsOpen(false);
        mobileActionsButtonRef.current?.focus();
      }
    }

    function onPointerDown(event: PointerEvent) {
      if (!floatingActionsRef.current?.contains(event.target as Node)) setMobileActionsOpen(false);
    }

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [mobileActionsOpen]);

  const counts = React.useMemo(() => {
    const values = step10Questions.map((question) => data.states[question.id]);
    return {
      answered: values.filter(Boolean).length,
      practiced: values.filter((value) => value === "practiced").length,
      attention: values.filter((value) => value === "attention").length,
    };
  }, [data.states]);

  function setQuestion(id: string, state: PrincipleState) {
    setData((current) => {
      const attentionNotes = { ...current.attentionNotes };
      if (state !== "attention") delete attentionNotes[id];
      return {
        ...current,
        states: { ...current.states, [id]: state },
        attentionNotes,
      };
    });
  }

  function setAttentionNote(id: string, value: string) {
    setData((current) => ({
      ...current,
      attentionNotes: { ...current.attentionNotes, [id]: value },
    }));
  }

  function updateField<K extends keyof Step10Data>(key: K, value: Step10Data[K]) {
    setData((current) => ({ ...current, [key]: value }));
  }

  async function shareInventory() {
    if (!bounds || !reportAnalytics) {
      setMessage(rangeReport.error
        ? t("Analytics could not load. Try again before sharing.", "تحلیل بارگذاری نشد. پیش از اشتراک دوباره تلاش کنید.")
        : t("Analytics are loading. Try again in a moment.", "تحلیل در حال بارگذاری است. کمی بعد دوباره تلاش کنید."));
      return;
    }
    const text = formatStep10SponsorReport(data, reportAnalytics, bounds, language, t, demo);
    try {
      const result = await shareStep10Report(text, reportAnalytics, bounds, language, t);
      setMessage(result === "image" ? t("Share menu opened with the chart image and full report.", "منوی اشتراک با تصویر نمودار و گزارش کامل باز شد.")
        : result === "rich-copy" ? t("Full report and visual chart copied. Paste into a rich-text app to see the chart.", "گزارش کامل و نمودار تصویری کپی شد. برای دیدن نمودار آن را در برنامه‌ای با پشتیبانی از متن غنی جای‌گذاری کنید.")
          : t("Full report shared or copied with a text chart. Use Print / PDF for a visual chart.", "گزارش کامل با نمودار متنی به اشتراک گذاشته یا کپی شد. برای نمودار تصویری از چاپ / PDF استفاده کنید."));
    } catch (error) {
      if ((error as Error).name !== "AbortError") {
        try {
          const copied = await copyStep10Report(text, reportAnalytics, bounds, language, t);
          setMessage(copied === "rich" ? t("Sharing was unavailable; full report and visual chart copied.", "اشتراک در دسترس نبود؛ گزارش کامل و نمودار تصویری کپی شد.") : t("Sharing was unavailable, so the full report was copied with a text chart.", "اشتراک در دسترس نبود؛ گزارش کامل با نمودار متنی کپی شد."));
        } catch {
          setMessage(t("Sharing was not available. Try Print / PDF.", "اشتراک در دسترس نبود. از چاپ یا PDF استفاده کنید."));
        }
      }
    }
  }

  async function copyInventory() {
    if (!bounds || !reportAnalytics) {
      setMessage(t("Choose a valid analytics period and wait for the report to load.", "بازه تحلیل معتبری انتخاب کنید و منتظر بارگذاری گزارش بمانید."));
      return;
    }
    try {
      const text = formatStep10SponsorReport(data, reportAnalytics, bounds, language, t, demo);
      const copied = await copyStep10Report(text, reportAnalytics, bounds, language, t);
      setMessage(copied === "rich" ? t("Full inventory, period analytics, and visual chart copied.", "ترازنامه کامل، تحلیل بازه و نمودار تصویری کپی شد.") : t("Full inventory and analytics copied with a text chart.", "ترازنامه کامل و تحلیل همراه با نمودار متنی کپی شد."));
    } catch {
      setMessage(t("Copy was not available. Try Share or Print / PDF.", "کپی در دسترس نبود. از اشتراک یا چاپ / PDF استفاده کنید."));
    }
  }

  async function saveInventory() {
    if (!onSave) {
      setMessage(t("Demo complete. Join to save this inventory privately.", "نسخه آزمایشی کامل شد. برای ذخیره خصوصی عضو شوید."));
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      await onSave(data);
      setSavedSnapshot(JSON.stringify(data));
      setRestoredDraft(false);
      setMessage(t("Inventory saved privately.", "ترازنامه به‌صورت خصوصی ذخیره شد."));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("Could not save. Please try again.", "ذخیره انجام نشد. دوباره تلاش کنید."));
    } finally {
      setSaving(false);
    }
  }

  function resetInventory() {
    setData({
      questionSetVersion: step10QuestionSetVersion,
      date: todayIso(),
      mood: "steady",
      states: {},
      attentionNotes: {},
      highlights: "",
      attention: "",
      patternAction: "",
      familyContext: "",
      amends: "",
      tomorrow: "",
      gratitude: "",
    });
    setMessage("");
  }

  function discardDraft() {
    setData(baseline);
    setRestoredDraft(false);
    try { window.sessionStorage.removeItem(draftKey); } catch { /* nothing stored */ }
  }

  function viewChart() {
    setChartOpen(true);
    setMobileActionsOpen(false);
    window.requestAnimationFrame(() => chartRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function exportInventory() {
    setMobileActionsOpen(false);
    if (onExport) onExport();
    else window.print();
  }

  const exportLabel = onExport
    ? t("Export saved inventory", "خروجی از ترازنامه ذخیره‌شده")
    : t("Print / Save PDF", "چاپ / ذخیره PDF");

  return (
    <div
      className="inventory-layout"
      data-inventory="step10"
      onFocusCapture={(event) => {
        if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
          setEditing(true);
          setMobileActionsOpen(false);
        }
      }}
      onBlurCapture={(event) => {
        if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) setEditing(false);
      }}
    >
      <section className="inventory-main">
        <header className="inventory-header">
          <div className="inventory-title-block">
            <span className="step-badge">10</span>
            <div>
              <h2>{t("Daily inventory", "ترازنامه روزانه")}</h2>
              <p>{t("Notice. Own it. Choose the next right action.", "ببینید، بپذیرید و اقدام درست بعدی را انتخاب کنید.")}</p>
              <p>{step10PracticeGuidance(t)}</p>
            </div>
          </div>
          <input
            className="date-input"
            type="date"
            value={data.date}
            onChange={(event) => updateField("date", event.target.value)}
            aria-label={t("Inventory date", "تاریخ ترازنامه")}
          />
        </header>

        <div className="inventory-content">
          {!demo && onSave && (restoredDraft || dirty) && <p className="step10-draft-status" role="status">
            <span>{restoredDraft ? t("Restored your unsaved draft for this date.", "پیش‌نویس ذخیره‌نشده این تاریخ بازیابی شد.") : t("Unsaved changes are kept in this browser tab until you save.", "تغییرات ذخیره‌نشده تا زمان ذخیره در همین برگه مرورگر نگه داشته می‌شوند.")}</span>
            {restoredDraft && <button type="button" onClick={discardDraft}>{t("Discard draft", "حذف پیش‌نویس")}</button>}
          </p>}
          <div className="ri-inventory-mode" role="group" aria-label={t("Choose an inventory", "انتخاب ترازنامه")}>
            <button type="button" className="button button-outline" aria-pressed={mode === "quick"} onClick={() => setMode("quick")}>{reflectionText(language, "quick")}</button>
            <button type="button" className="button button-outline" aria-pressed={mode === "full"} onClick={() => setMode("full")}>{reflectionText(language, "full")}</button>
          </div>
          {onOpenMorning && <MorningIntention date={data.date} onOpen={() => onOpenMorning(data.date)} />}
          {mode === "quick" ? (
            <section className="ri-quick-check-in">
              {([
                ["highlights", reflectionText(language, "wentWell")],
                ["attention", reflectionText(language, "needsAttention")],
                ["tomorrow", t("What is one helpful action I can take tomorrow?", "فردا چه اقدام مفیدی می‌توانم انجام دهم؟")],
              ] as const).map(([field, label]) => (
                <label className="form-field" key={field}>
                  <span>{label}</span>
                  <textarea className="form-textarea" rows={3} dir="auto" value={data[field]} onChange={(event) => updateField(field, event.target.value)} />
                </label>
              ))}
              <div className="ri-reflection-actions">
                <button className="button button-primary" type="button" onClick={saveInventory} disabled={saving}>
                  <Save size={17} aria-hidden="true" />{saving ? t("Saving…", "در حال ذخیره…") : t("Save inventory", "ذخیره ترازنامه")}
                </button>
                {message && <p className="toast-note step10-quick-message" role="status">{message}</p>}
              </div>
            </section>
          ) : <>
          <div className="inventory-intro-row">
            <div>
              <h3>{t("Reflect on each daily question", "به هر پرسش روزانه فکر کنید")}</h3>
              <p>{t("39 questions explore 24 principles. Answer each question, including follow-ups, separately with Practiced, Needs attention, or Didn’t come up today. Each shows its principle. There is no score to earn.", "۳۹ پرسش به ۲۴ اصل می‌پردازند. هر پرسش، از جمله پرسش‌های تکمیلی، را جداگانه با «تمرین کردم»، «نیاز به توجه» یا «امروز پیش نیامد» پاسخ دهید. اصل هر پرسش نمایش داده می‌شود. اینجا نمره‌ای در کار نیست.")}</p>
            <p className="inventory-answer-help" id="inventory-na-help">{t("Choose “Didn’t come up today” when you did not encounter this situation or have an opportunity to practice it today.", "وقتی امروز با این موقعیت روبه‌رو نشدید یا فرصتی برای تمرین آن نداشتید، «امروز پیش نیامد» را انتخاب کنید.")}</p></div>
            <div className="inventory-intro-actions">
              {onOpenLearning && <button className="button button-outline button-small" type="button" onClick={onOpenLearning}><BookOpenText size={16} />{t("Learn these principles", "یادگیری این اصول")}</button>}
              <div className="progress-ring" aria-label={`${counts.answered} ${t("of", "از")} ${step10Questions.length} ${t("answered", "پاسخ داده‌شده")}`}>
                {counts.answered}/{step10Questions.length}
              </div>
            </div>
          </div>

          {principleCategories.map((category) => (
            <section className="principle-category" key={category.id}>
              <div className="principle-category-heading">
                {localizedText(category, language)}
              </div>
              <div className="principle-grid">
                {step10Questions.filter((item) => item.category === category.id).map((item) => {
                  const state = data.states[item.id];
                  const question = principleQuestion(item.id, language);
                  return (
                    <article className={`principle-card${state ? ` is-${state}` : ""}`} key={item.id}>
                      <div className="principle-name">
                        <strong>{question}</strong>
                        <span className="question-principle">{t("Principle", "اصل")}: {questionPrincipleName(item.id, language)}{item.followUp && <> · {t("Follow-up question", "پرسش تکمیلی")}</>}</span>
                      </div>
                      <div className="state-picker" role="group" aria-label={question}>
                        <button className="practiced" type="button" aria-pressed={state === "practiced"} onClick={() => setQuestion(item.id, "practiced")}>
                          {t("Practiced", "تمرین کردم")}
                        </button>
                        <button className="attention" type="button" aria-pressed={state === "attention"} onClick={() => setQuestion(item.id, "attention")}>
                          {t("Needs attention", "نیاز به توجه")}
                        </button>
                        <button className="na" type="button" aria-pressed={state === "na"} onClick={() => setQuestion(item.id, "na")} aria-label={t("Didn’t come up today", "امروز پیش نیامد")} aria-describedby="inventory-na-help">
                          {t("Didn’t come up today", "امروز پیش نیامد")}
                        </button>
                      </div>
                      {state === "attention" && (
                        <div className="principle-attention-note">
                          <label htmlFor={`attention-note-${item.id}`}>
                            {t("What happened today that needs attention?", "امروز چه اتفاقی افتاد که نیاز به توجه دارد؟")}
                          </label>
                          <textarea
                            id={`attention-note-${item.id}`}
                            className="form-textarea"
                            value={data.attentionNotes[item.id] ?? ""}
                            onChange={(event) => setAttentionNote(item.id, event.target.value)}
                            placeholder={t("Briefly describe what needs attention in your answer.", "کوتاه توضیح دهید چه چیزی در پاسخ شما نیاز به توجه دارد.")}
                            rows={3}
                          />
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          ))}

          <section className="reflection-prompts">
            <h3>{t("Close the day with clarity", "روز را با روشنی به پایان برسانید")}</h3>
            <div className="prompt-grid">
              <div className="form-field">
                <label htmlFor="step10-highlights">{t("Where did I live my principles?", "کجا بر اساس اصولم زندگی کردم؟")}</label>
                <small className="question-principle">{t("Related principles", "اصول مرتبط")}: {reflectionPrincipleNames("highlights", language)}</small>
                <textarea id="step10-highlights" className="form-textarea" value={data.highlights} onChange={(event) => updateField("highlights", event.target.value)} />
              </div>
              <div className="form-field">
                <label htmlFor="step10-attention">{t("Where do I still need to work?", "کجا هنوز نیاز به کار دارم؟")}</label>
                <small className="question-principle">{t("Related principles", "اصول مرتبط")}: {reflectionPrincipleNames("attention", language)}</small>
                <textarea id="step10-attention" className="form-textarea" value={data.attention} onChange={(event) => updateField("attention", event.target.value)} />
              </div>
              <div className="form-field">
                <label htmlFor="step10-pattern-action">{t("What character pattern, including self-pity, did I notice, and how did I work on it?", "چه الگوی رفتاری، از جمله ترحم به خود، را دیدم و چگونه روی آن کار کردم؟")}</label>
                <small className="question-principle">{t("Related principles", "اصول مرتبط")}: {reflectionPrincipleNames("patternAction", language)}</small>
                <textarea id="step10-pattern-action" className="form-textarea" value={data.patternAction} onChange={(event) => updateField("patternAction", event.target.value)} />
              </div>
              <div className="form-field">
                <label htmlFor="step10-family-context">{t("If another person's drinking or substance use affected me or my family today, what happened and what could I control?", "اگر مصرف الکل یا موادِ فرد دیگری امروز بر من یا خانواده‌ام اثر گذاشت، چه اتفاقی افتاد و چه چیزی در اختیار من بود؟")}</label>
                <small className="question-principle">{t("Related principles", "اصول مرتبط")}: {reflectionPrincipleNames("familyContext", language)}</small>
                <textarea id="step10-family-context" className="form-textarea" value={data.familyContext} onChange={(event) => updateField("familyContext", event.target.value)} />
                <small>{t("Optional. If another person's behavior felt unpredictable, focus on your choices and what was outside your control.", "اختیاری است. اگر رفتار فرد دیگری پیش‌بینی‌ناپذیر بود، به انتخاب‌های خود و آنچه خارج از اختیار شما بود توجه کنید.")}</small>
              </div>
              <div className="form-field">
                <label htmlFor="step10-amends">{t("Do I owe an apology or amends?", "آیا به کسی عذرخواهی یا جبران بدهکارم؟")}</label>
                <small className="question-principle">{t("Related principles", "اصول مرتبط")}: {reflectionPrincipleNames("amends", language)}</small>
                <textarea id="step10-amends" className="form-textarea" value={data.amends} onChange={(event) => updateField("amends", event.target.value)} />
              </div>
              <div className="form-field">
                <label htmlFor="step10-tomorrow">{t("What is one helpful action I can take tomorrow?", "فردا چه اقدام مفیدی می‌توانم انجام دهم؟")}</label>
                <small className="question-principle">{t("Related principles", "اصول مرتبط")}: {reflectionPrincipleNames("tomorrow", language)}</small>
                <textarea id="step10-tomorrow" className="form-textarea" value={data.tomorrow} onChange={(event) => updateField("tomorrow", event.target.value)} />
              </div>
              <div className="form-field full">
                <label htmlFor="step10-gratitude">{t("What am I grateful for?", "برای چه چیزی سپاسگزارم؟")}</label>
                <small className="question-principle">{t("Related principles", "اصول مرتبط")}: {reflectionPrincipleNames("gratitude", language)}</small>
                <textarea id="step10-gratitude" className="form-textarea" value={data.gratitude} onChange={(event) => updateField("gratitude", event.target.value)} />
              </div>
            </div>
          </section>
          </>}
        </div>
      </section>

      <aside className="inventory-sidebar">
        <section className="inventory-sidebar-card">
          <h3>{t("Selected day at a glance", "نگاهی به روز انتخاب‌شده")}</h3>
          <p>{formatDisplayDate(data.date, language)}</p>
          <div className="summary-stats">
            <div className="summary-stat"><strong>{counts.practiced}</strong><span>{t("Practiced", "تمرین‌شده")}</span></div>
            <div className="summary-stat"><strong>{counts.attention}</strong><span>{t("Needs attention", "نیازمند توجه")}</span></div>
          </div>
        </section>
        <section className="inventory-sidebar-card">
          <h3>{t("Keep or share", "ذخیره یا اشتراک")}</h3>
          <p>{t("Nothing leaves this page unless you choose an action.", "هیچ‌چیز بدون انتخاب شما از این صفحه خارج نمی‌شود.")}</p>
          <p>{t("Share and Copy include this full inventory and a chart. Choose Today, the selected day, a week, month, year, or custom range for the chart and analytics.", "اشتراک و کپی، این ترازنامه کامل و نمودار را در بر می‌گیرند. برای نمودار و تحلیل، امروز، روز انتخاب‌شده، هفته، ماه، سال یا بازه دلخواه را انتخاب کنید.")}</p>
          <ReportPeriodPicker period={period} onChange={choosePeriod} selectedDay={data.date} id="step10-report-period" />
          <p>{t("Ask your sponsor or someone with time in recovery to help you understand the patterns and choose the next step together.", "از حامی یا فردی باتجربه در بهبودی بخواهید در فهم الگوها و انتخاب گام بعدی همراه شما باشد.")}</p>
          {!demo && !draftDay && <p>{t("This period counts saved entries only. Save today's changes first if you want them counted.", "این بازه فقط نوشته‌های ذخیره‌شده را می‌شمارد. اگر می‌خواهید تغییرات امروز محاسبه شوند، ابتدا آن‌ها را ذخیره کنید.")}</p>}
          {rangeReport.loading && <p>{t("Preparing analytics for sharing…", "در حال آماده‌سازی تحلیل برای اشتراک…")}</p>}
          {bounds && reportAnalytics && <details className="step10-report-preview" ref={chartRef} open={chartOpen} onToggle={(event) => setChartOpen(event.currentTarget.open)}><summary>{t("Preview inventory chart", "پیش‌نمایش نمودار ترازنامه")}</summary><Step10ReportChart analytics={reportAnalytics} bounds={bounds} /></details>}
          <div className="sidebar-actions">
            {mode === "full" && <button className="button button-primary" type="button" onClick={saveInventory} disabled={saving}>
              <Save size={17} />{saving ? t("Saving…", "در حال ذخیره…") : t("Save inventory", "ذخیره ترازنامه")}
            </button>}
            <button className="button button-outline" type="button" onClick={shareInventory}><Share2 size={17} />{t("Share with sponsor", "اشتراک با حامی")}</button>
            {onExportPattern && <button className="button button-outline" type="button" onClick={onExportPattern}><Share2 size={17} />{t("Share pattern map", "اشتراک نقشه الگوها")}</button>}
            {rangeReport.error && <button className="button button-outline" type="button" onClick={rangeReport.retry}><Share2 size={17} />{t("Retry analytics", "تلاش دوباره برای تحلیل")}</button>}
            <button className="button button-outline" type="button" onClick={copyInventory}><Copy size={17} />{t("Copy full inventory", "کپی ترازنامه کامل")}</button>
            <button className="button button-outline" type="button" onClick={exportInventory}><FileDown size={17} />{exportLabel}</button>
            {onExportChart && <button className="button button-outline" type="button" onClick={onExportChart}><FileDown size={17} />{t("Export chart only", "خروجی فقط نمودار")}</button>}
            <button className="button button-danger" type="button" onClick={resetInventory}><RotateCcw size={17} />{t("Clear this page", "پاک کردن صفحه")}</button>
          </div>
        </section>
      </aside>

      <div className={`step10-floating-actions${editing ? " is-editing" : ""}${mode === "quick" ? " is-quick" : ""}`} ref={floatingActionsRef}>
        {message && <p className="step10-floating-message" role="status">{message}</p>}
        <div className="step10-mobile-menu" id="step10-mobile-menu" ref={mobileMenuRef} hidden={!mobileActionsOpen} role="group" aria-label={t("Inventory actions", "گزینه‌های ترازنامه")}>
          <ReportPeriodPicker period={period} onChange={choosePeriod} selectedDay={data.date} id="step10-report-period-mobile" />
          <button className="button button-outline" type="button" onClick={viewChart}><BarChart3 size={17} />{t("View inventory chart", "مشاهده نمودار ترازنامه")}</button>
          <button className="button button-outline" type="button" onClick={() => { setMobileActionsOpen(false); void shareInventory(); }}><Share2 size={17} />{t("Share with sponsor", "اشتراک با حامی")}</button>
          {onExportPattern && <button className="button button-outline" type="button" onClick={() => { setMobileActionsOpen(false); onExportPattern(); }}><Share2 size={17} />{t("Share pattern map", "اشتراک نقشه الگوها")}</button>}
          {rangeReport.error && <button className="button button-outline" type="button" onClick={() => { setMobileActionsOpen(false); rangeReport.retry(); }}><Share2 size={17} />{t("Retry analytics", "تلاش دوباره برای تحلیل")}</button>}
          <button className="button button-outline" type="button" onClick={() => { setMobileActionsOpen(false); void copyInventory(); }}><Copy size={17} />{t("Copy full inventory", "کپی ترازنامه کامل")}</button>
          <button className="button button-outline" type="button" onClick={exportInventory}><FileDown size={17} />{exportLabel}</button>
          {onExportChart && <button className="button button-outline" type="button" onClick={() => { setMobileActionsOpen(false); onExportChart(); }}><FileDown size={17} />{t("Export chart only", "خروجی فقط نمودار")}</button>}
          <button className="button button-danger" type="button" onClick={() => { setMobileActionsOpen(false); resetInventory(); }}><RotateCcw size={17} />{t("Clear this page", "پاک کردن صفحه")}</button>
        </div>
        <div className="step10-floating-bar">
          <button className="button button-primary step10-floating-save" type="button" onClick={() => { setMobileActionsOpen(false); void saveInventory(); }} disabled={saving}>
            <Save size={17} />{saving ? t("Saving…", "در حال ذخیره…") : t("Save inventory", "ذخیره ترازنامه")}
          </button>
          <button className="button button-outline step10-desktop-export" type="button" onClick={exportInventory}>
            <FileDown size={17} />{exportLabel}
          </button>
          <button className="button button-outline step10-mobile-more" type="button" ref={mobileActionsButtonRef} aria-controls="step10-mobile-menu" aria-expanded={mobileActionsOpen} onClick={() => setMobileActionsOpen((open) => !open)}>
            <MoreHorizontal size={18} />{t("More actions", "گزینه‌های بیشتر")}
          </button>
        </div>
      </div>
    </div>
  );
}

export type { Step10Data };
