"use client";

import { dateTimeFormat } from "@/lib/languages";

import { localizedText } from "@/lib/localization";

import { isRtlLanguage, languageLocale } from "@/lib/languages";

import * as React from "react";
import { createPortal, flushSync } from "react-dom";
import { BookOpenText, CheckCircle2, Clock3, Plus } from "lucide-react";
import { formatDisplayDate, resentmentAffects, resentmentMyPart, step4PrivateType, step4Types, todayIso } from "@/lib/inventory";
import { openPrintPreview } from "@/lib/print-preview";
import { Step4Inventory, type Step4Data, type Step4Entry } from "./step4-inventory";
import { originalFrameworkGuidance, step4WorkbookGuidance } from "@/lib/recovery-guidance";
import { useLanguage } from "./language-provider";
import { Step4ThenAndNow } from "./then-and-now";

type Step4WorkbookRecord = {
  id: string;
  payload: Partial<Step4Data>;
  createdAt: number;
  updatedAt: number;
};

type Step4WorkspaceProps = {
  onOpenLearning: () => void;
  onDirtyChange?: (dirty: boolean) => void;
};

const subscribeToDom = () => () => undefined;
const getClientDomSnapshot = () => true;
const getServerDomSnapshot = () => false;

function workbookTitle(record: Step4WorkbookRecord, fallback: string) {
  return record.payload.title?.trim() || fallback;
}

function Step4PrintDocument({ data }: { data: Step4Data | null }) {
  const { language, t } = useLanguage();
  if (!data) return <div className="inventory-print-root" aria-hidden="true" />;

  const reviewFields = [
    [t("Purpose for this inventory", "هدف این ترازنامه"), data.intention],
    [t("Patterns I can now see", "الگوهایی که اکنون می‌بینم"), data.patternsSummary],
    [t("Strengths and assets I want to keep building", "نقاط قوت و توانایی‌هایی که می‌خواهم تقویت کنم"), data.strengthsSummary],
    [t("Principles I will practice", "اصولی که تمرین خواهم کرد"), data.principlesPlan],
    [t("Support and guidance I need", "حمایت و راهنمایی مورد نیاز"), data.supportPlan],
    [t("Additional private notes", "یادداشت‌های خصوصی بیشتر"), data.notes],
  ] as const;

  const choiceNames = (options: readonly { id: string; en: string; es: string; fa: string }[], ids?: string[]) =>
    (ids ?? []).map((id) => options.find((option) => option.id === id)).filter((option) => option !== undefined).map((option) => localizedText(option, language)).join(", ");
  const entryFields = (entry: Step4Entry) => [
    [t("What happened or what pattern appeared", "آنچه اتفاق افتاد یا الگویی که ظاهر شد"), entry.event],
    [t("Effect or consequences", "تأثیر یا پیامدها"), entry.effect],
    [t("Feelings", "احساسات"), entry.feelings],
    [t("My responsibility", "مسئولیت من"), entry.myPart],
    [t("Patterns / character defects", "الگوها / نقص‌های شخصیتی"), entry.defects],
    [t("Behavioral examples", "نمونه‌های رفتاری"), entry.shortcomings],
    [t("Principles to practice", "اصول قابل تمرین"), entry.principles],
    [t("Recovery action", "اقدام بهبودی"), entry.nextAction],
    [t("What did it hurt or threaten?", "به چه چیزی آسیب زد یا چه چیزی را تهدید کرد؟"), choiceNames(resentmentAffects, entry.affects)],
    [t("My part: was I…", "سهم من: آیا…"), choiceNames(resentmentMyPart, entry.myPartTypes)],
  ] as const;

  return (
    <div className="inventory-print-root" aria-hidden="true" dir={isRtlLanguage(language) ? "rtl" : "ltr"}>
      <header className="inventory-print-cover">
        <p>{t("PRIVATE STEP 4 WORKBOOK", "دفتر خصوصی قدم چهارم")}</p>
        <h1>{data.title}</h1>
        <div><span>{formatDisplayDate(data.startedDate, language)}</span><span>{data.status === "complete" ? t("Writing complete", "نوشتن تکمیل شد") : t("In progress", "در حال انجام")}</span></div>
      </header>

      <article className="inventory-print-record">
        <header className="inventory-print-record-header"><span className="inventory-print-step">4</span><div><p>{t("STEP 4", "قدم ۴")}</p><h2>{t("Workbook for Step 4 reflection", "دفتر تأمل در قدم چهارم")}</h2><time>{formatDisplayDate(data.startedDate, language)}</time></div></header>
        <p className="inventory-print-description">{originalFrameworkGuidance(t)}</p>
        <p className="inventory-print-description">{step4WorkbookGuidance(t)}</p>
        {step4Types.map((type) => {
          if (type.id === step4PrivateType && !data.includeSecrets) return null;
          const matching = data.entries.filter((entry) => entry.type === type.id);
          if (!matching.length) return null;
          return (
            <section className="inventory-print-section" key={type.id}>
              <h3>{localizedText(type, language)}</h3>
              <p className="inventory-print-description">{localizedText({ en: type.descriptionEn, es: type.descriptionEs, fa: type.descriptionFa }, language)}</p>
              <div className="inventory-print-step4-list">{matching.map((entry, index) => <article className="inventory-print-step4-entry" key={entry.id}><div className="inventory-print-entry-title"><span>{index + 1}</span><h4>{entry.subject || "—"}</h4></div><dl>{entryFields(entry).map(([label, value]) => value?.trim() ? <div key={label}><dt>{label}</dt><dd>{value}</dd></div> : null)}</dl></article>)}</div>
            </section>
          );
        })}
        <section className="inventory-print-section"><h3>{t("Review and recovery direction", "مرور و مسیر بهبودی")}</h3><div className="inventory-print-reflections">{reviewFields.map(([label, value]) => <div key={label}><strong>{label}</strong><p>{value?.trim() || "—"}</p></div>)}</div></section>
        <footer className="inventory-print-footer"><span>{t("Recovery Inventory", "ترازنامه بهبودی")}</span><span>{t("Private Step 4 workbook", "دفتر خصوصی قدم چهارم")}</span></footer>
      </article>
    </div>
  );
}

export function Step4Workspace({ onOpenLearning, onDirtyChange }: Step4WorkspaceProps) {
  const { language, t } = useLanguage();
  const translation = React.useRef(t);
  React.useLayoutEffect(() => { translation.current = t; }, [t]);
  const [workbooks, setWorkbooks] = React.useState<Step4WorkbookRecord[]>([]);
  const [selectedId, setSelectedId] = React.useState<string>("new");
  const [newDraft, setNewDraft] = React.useState<Partial<Step4Data>>({ startedDate: todayIso() });
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [dirty, setDirty] = React.useState(false);
  const [draftVersion, setDraftVersion] = React.useState(0);
  const [printData, setPrintData] = React.useState<Step4Data | null>(null);
  const clearPrint = React.useRef<(() => void) | null>(null);
  const canUseDom = React.useSyncExternalStore(subscribeToDom, getClientDomSnapshot, getServerDomSnapshot);

  React.useEffect(() => () => clearPrint.current?.(), []);

  React.useEffect(() => {
    let stopped = false;
    async function load() {
      setLoading(true);
      try {
        const response = await fetch("/api/step4-workbooks", { cache: "no-store" });
        const result = await response.json() as { workbooks?: Step4WorkbookRecord[]; error?: string };
        if (!response.ok) throw new Error(translation.current(result.error || "Could not load Step 4 inventories.", "ترازنامه‌های قدم چهارم بارگذاری نشد."));
        if (stopped) return;
        const next = result.workbooks ?? [];
        setWorkbooks(next);
        if (next.length) setSelectedId(next[0].id);
      } catch (loadError) {
        if (!stopped) setError(loadError instanceof Error ? loadError.message : translation.current("Could not load Step 4 inventories.", "ترازنامه‌های قدم چهارم بارگذاری نشد."));
      } finally {
        if (!stopped) setLoading(false);
      }
    }
    void load();
    return () => { stopped = true; };
  }, []);

  React.useEffect(() => {
    function beforeUnload(event: BeforeUnloadEvent) {
      if (!dirty) return;
      event.preventDefault();
    }
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [dirty]);

  React.useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const selected = workbooks.find((record) => record.id === selectedId);
  const activeData = selected?.payload ?? newDraft;
  // The workbook started just before this one, for a side-by-side view.
  const earlier = workbooks.filter((record) => record.id !== selectedId && (!selected || record.createdAt < selected.createdAt))
    .sort((left, right) => right.createdAt - left.createdAt)[0];

  function confirmLeaveDraft() {
    return !dirty || window.confirm(t("You have unsaved Step 4 changes. Continue without saving them?", "تغییرات ذخیره‌نشده قدم چهارم دارید. بدون ذخیره ادامه می‌دهید؟"));
  }

  function selectWorkbook(id: string) {
    if (id === selectedId || !confirmLeaveDraft()) return;
    setSelectedId(id);
    setDirty(false);
  }

  function startNewWorkbook() {
    if (!confirmLeaveDraft()) return;
    const number = workbooks.length + 1;
    setNewDraft({
      version: 2,
      title: `${t("My Step 4 inventory", "ترازنامه قدم چهارم من")} ${number}`,
      status: "in_progress",
      startedDate: todayIso(),
      entries: [],
    });
    setSelectedId("new");
    setDirty(false);
    setDraftVersion((value) => value + 1);
    window.requestAnimationFrame(() => document.querySelector(".step4-workbook-editor")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  async function saveWorkbook(payload: Step4Data) {
    const response = await fetch("/api/step4-workbooks", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: selectedId === "new" ? undefined : selectedId, payload }),
    });
    const result = await response.json() as { id?: string; createdAt?: number; updatedAt?: number; error?: string };
    if (!response.ok || !result.id) throw new Error(t(result.error || "Could not save this Step 4 inventory.", "این ترازنامه قدم چهارم ذخیره نشد."));
    const now = Math.floor(Date.now() / 1000);
    const saved: Step4WorkbookRecord = {
      id: result.id,
      payload,
      createdAt: selected?.createdAt ?? result.createdAt ?? now,
      updatedAt: result.updatedAt ?? now,
    };
    setWorkbooks((current) => [saved, ...current.filter((record) => record.id !== result.id)].sort((left, right) => right.updatedAt - left.updatedAt));
    setSelectedId(result.id);
    setDirty(false);
  }

  function printWorkbook(data: Step4Data) {
    flushSync(() => setPrintData(data));
    clearPrint.current = openPrintPreview("inventory-export-page", `${data.title} - ${t("Recovery Inventory", "ترازنامه بهبودی")}`, () => setPrintData(null));
  }

  const dateLabel = (timestamp: number) => dateTimeFormat(languageLocale(language), { year: "numeric", month: "short", day: "numeric" }).format(new Date(timestamp * 1000));

  if (loading) return <div className="step4-workbook-loading"><div className="spinner" /><p>{t("Opening your Step 4 workbooks…", "در حال باز کردن دفترهای قدم چهارم…")}</p></div>;
  if (error) return <div className="step4-workbook-error"><BookOpenText size={24} /><h3>{t("Step 4 workbooks are unavailable", "دفترهای قدم چهارم در دسترس نیستند")}</h3><p>{error}</p></div>;

  return (
    <>
      <section className="step4-workbook-library" aria-labelledby="step4-library-title">
        <div className="step4-library-heading"><div><span>{t("Not tied to the daily calendar", "مستقل از تقویم روزانه")}</span><h2 id="step4-library-title">{t("My Step 4 workbooks", "دفترهای قدم چهارم من")}</h2><p>{t("Build one inventory over time, return to revise it, or begin a separate inventory whenever you choose.", "یک ترازنامه را به‌مرور تکمیل و ویرایش کنید یا هر زمان خواستید ترازنامه جداگانه‌ای آغاز کنید.")}</p></div><button className="button button-primary" type="button" onClick={startNewWorkbook}><Plus size={17} />{t("Start a new Step 4 inventory", "شروع ترازنامه جدید قدم چهارم")}</button></div>
        <div className="step4-workbook-list" role="list">
          {selectedId === "new" && <button className="step4-workbook-card is-active" type="button" role="listitem"><span className="step4-workbook-card-icon"><BookOpenText size={18} /></span><span><strong>{newDraft.title || t("New Step 4 inventory", "ترازنامه جدید قدم چهارم")}</strong><small><Clock3 size={13} />{t("Not saved yet", "هنوز ذخیره نشده")}</small></span></button>}
          {workbooks.map((record, index) => {
            const fallback = `${t("Step 4 inventory", "ترازنامه قدم چهارم")} ${workbooks.length - index}`;
            const entries = Array.isArray(record.payload.entries) ? record.payload.entries.length : 0;
            const complete = record.payload.status === "complete";
            return <button className={`step4-workbook-card${selectedId === record.id ? " is-active" : ""}`} type="button" role="listitem" key={record.id} onClick={() => selectWorkbook(record.id)}><span className="step4-workbook-card-icon">{complete ? <CheckCircle2 size={18} /> : <BookOpenText size={18} />}</span><span><strong>{workbookTitle(record, fallback)}</strong><small><Clock3 size={13} />{t("Edited", "ویرایش")}: {dateLabel(record.updatedAt)} · {entries} {t("entries", "مورد")}</small></span><em>{complete ? t("Writing complete", "نوشتن تکمیل شد") : t("In progress", "در حال انجام")}</em></button>;
          })}
        </div>
      </section>

      <Step4ThenAndNow current={activeData} updatedAt={selected?.updatedAt} earlier={earlier?.payload} />
      <Step4Inventory key={`${selectedId}-${draftVersion}`} initialData={activeData} onSave={saveWorkbook} onExport={printWorkbook} onOpenLearning={onOpenLearning} onDirtyChange={setDirty} />
      {canUseDom && printData ? createPortal(<Step4PrintDocument data={printData} />, document.body) : null}
    </>
  );
}
