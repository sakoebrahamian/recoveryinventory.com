"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { LockKeyhole, Save } from "lucide-react";
import { formatDisplayDate, principleName } from "@/lib/inventory";
import { isIsoCalendarDate } from "@/lib/free-account";
import { localizedPath } from "@/lib/languages";
import { reflectionChoiceText, reflectionLabels, reflectionText, type ReflectionMessage } from "@/lib/reflection-copy";
import {
  morningPractices, parseReflection, reflectionChoices, reflectionFieldLimit, reflectionFields, reflectionRelatedPrinciples, reflectionSlugs,
  type ReflectionEntry, type ReflectionField, type ReflectionKind, type ReflectionPayload, type ReflectionTextField,
} from "@/lib/reflection-journals";
import { demoReflectionEntries } from "@/lib/reflection-demo";
import { useLanguage } from "./language-provider";
import { useSerenityJournal } from "./serenity";
import { AmendsPeopleList, ReflectionChoiceAnalytics, ReflectionChoiceInputs } from "./reflection-choices";
import { JournalThenAndNow } from "./then-and-now";

type Props = {
  kind: ReflectionKind;
  initialDate: string;
  onDirtyChange: (dirty: boolean) => void;
  /** Free demo: opens with fictional sample entries, and nothing is read from or saved to an account. */
  demo?: boolean;
};

export function ReflectionJournal({ kind, initialDate, onDirtyChange, demo = false }: Props) {
  const { language, t } = useLanguage();
  const text = (key: ReflectionMessage) => reflectionText(language, key);
  const fieldId = useId();
  const [sample] = useState(() => demo ? demoReflectionEntries(kind, language, initialDate) : null);
  const [entries, setEntries] = useState<ReflectionEntry[] | null>(sample);
  const [date, setDate] = useState(initialDate);
  const [draft, setDraft] = useState<ReflectionPayload>(() => sample?.find((entry) => entry.date === initialDate)?.payload ?? {});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [readFailed, setReadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [focusFilter, setFocusFilter] = useState("");
  const [status, setStatus] = useState<"saved" | "required" | "failed" | "membership" | "demo" | null>(null);
  const mounted = useRef(false);
  useSerenityJournal(kind === "step67" || kind === "step89" ? kind : null, date);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (!dirty || demo) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, demo]);

  useEffect(() => {
    if (demo) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/reflections?kind=" + kind, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error();
        const result = await response.json() as { entries: ReflectionEntry[] };
        if (controller.signal.aborted) return;
        setEntries(result.entries);
        setDraft(result.entries.find((entry) => entry.date === initialDate)?.payload ?? {});
      } catch {
        if (!controller.signal.aborted) setReadFailed(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [kind, initialDate, loadAttempt, demo]);

  function updateDraft(fields: ReflectionPayload) {
    setDraft((previous) => ({ ...previous, ...fields }));
    setDirty(true);
    onDirtyChange(true);
    setStatus(null);
  }

  function setField(field: ReflectionField, value: string) {
    updateDraft({ [field]: value });
  }

  function selectDate(next: string) {
    if (!isIsoCalendarDate(next) || next === date) return;
    if (dirty && !demo && !window.confirm(text("unsaved"))) return;
    setDate(next);
    setDraft(entries?.find((entry) => entry.date === next)?.payload ?? {});
    setDirty(false);
    onDirtyChange(false);
    setStatus(null);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const payload = parseReflection(kind, draft);
    if (!payload) {
      setStatus("required");
      return;
    }
    if (demo) {
      // The demo keeps the entry on this page only, so "Then and now" can still show it.
      setDraft(payload);
      setEntries((previous) => [{ date, payload }, ...(previous ?? []).filter((row) => row.date !== date)]
        .sort((a, b) => b.date.localeCompare(a.date)));
      setDirty(false);
      onDirtyChange(false);
      setStatus("demo");
      return;
    }
    setSaving(true);
    setStatus(null);
    try {
      const response = await fetch("/api/reflections", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, date, payload }),
      });
      if (!mounted.current) return;
      if (response.status === 403) {
        setStatus("membership");
        return;
      }
      if (!response.ok) throw new Error();
      const { entry } = await response.json() as { entry: ReflectionEntry };
      if (!mounted.current) return;
      setDraft(entry.payload);
      setEntries((previous) => [entry, ...(previous ?? []).filter((row) => row.date !== date)]
        .sort((a, b) => b.date.localeCompare(a.date)));
      setDirty(false);
      onDirtyChange(false);
      setStatus("saved");
    } catch {
      if (mounted.current) setStatus("failed");
    } finally {
      if (mounted.current) setSaving(false);
    }
  }

  function renderField(field: ReflectionTextField) {
    if (field === "pattern" && draft.patternChoice) return null;
    const id = fieldId + "-" + field;
    const value = draft[field] ?? "";
    return (
      <div className="form-field" key={field}>
        <label htmlFor={id}>{text(field)}</label>
        {field === "willingness" && <small>{t("Willingness", "تمایل")}</small>}
        {field === "humility" && <small>{t("Humility", "فروتنی")}</small>}
        {field === "responsibility" && <small>{t("Making things right", "جبران")}</small>}
        {field === "practice" ? (
          <select id={id} className="form-input" value={value} onChange={(event) => setField(field, event.target.value)}>
            <option value="">—</option>
            {morningPractices.map((practice) => <option key={practice} value={practice}>{text(practice)}</option>)}
          </select>
        ) : field === "initials" || field === "pattern" ? (
          <input id={id} className="form-input" dir="auto" maxLength={reflectionFieldLimit(field)} value={value} onChange={(event) => setField(field, event.target.value)} />
        ) : (
          <textarea id={id} className="form-textarea" dir="auto" rows={3} maxLength={reflectionFieldLimit(field)} value={value} onChange={(event) => setField(field, event.target.value)} aria-describedby={field === "humility" ? id + "-help" : undefined} />
        )}
        {field === "humility" && <small id={id + "-help"}>{text("higherPower")}</small>}
      </div>
    );
  }

  const copy = reflectionLabels[kind];
  const availableDates = kind === "step89" && focusFilter ? entries?.filter(({ payload }) => payload.focus === focusFilter) : entries;
  const analyticsId = fieldId + "-analytics";

  return (
    <section className="dashboard-card ri-reflection-journal" aria-labelledby={fieldId + "-title"}>
      <header className="ri-reflection-heading">
        <div>
          <span className="public-learning-eyebrow">{text(copy.label)}</span>
          <h3 id={fieldId + "-title"}>{text(kind)}</h3>
          <p>{text(copy.intro)}</p>
          <p className="ri-related-principles"><strong>{text("relatedPrinciples")}:</strong> {reflectionRelatedPrinciples[kind].map((id) => principleName(id, language)).join(" · ")}</p>
        </div>
        <nav className="ri-reflection-actions" aria-label={t("Learn", "یادگیری")}>
          <a className="text-link" href={localizedPath(language, "/learn/" + reflectionSlugs[kind])}>{t("Read guide", "مطالعه راهنما")}</a>
          {kind === "step67" && entries && <a className="text-link" href={"#" + analyticsId}>{text("patternAnalytics")}</a>}
        </nav>
      </header>
      {readFailed ? (
        <div role="alert">
          <p>{text("readError")}</p>
          <button className="button button-outline" type="button" onClick={() => { setReadFailed(false); setLoadAttempt((value) => value + 1); }}>{t("Please try again.", "لطفاً دوباره تلاش کنید.")}</button>
        </div>
      ) : entries === null ? (
        <p role="status">{t("Loading inventories…", "در حال بارگذاری ترازنامه‌ها…")}</p>
      ) : (
        <>
        {demo && <p className="ri-demo-sample-note"><strong>{text("fictionalExample")}</strong> · {text("paidJournals")}</p>}
        <JournalThenAndNow kind={kind} entries={entries} />
        <form onSubmit={save}>
          <fieldset className="ri-reflection-fields" disabled={saving}>
            <div className="ri-reflection-dates">
              <label className="form-field">
                <span>{t("Inventory date", "تاریخ ترازنامه")}</span>
                <input className="form-input" type="date" value={date} onChange={(event) => selectDate(event.target.value)} />
              </label>
              {kind === "step89" && entries.length > 0 && <label className="form-field">
                <span>{text("filterFocus")}</span>
                <select className="form-input" value={focusFilter} onChange={(event) => setFocusFilter(event.target.value)}>
                  <option value="">{text("allFocuses")}</option>
                  {reflectionChoices.focus.map((id) => <option key={id} value={id}>{reflectionChoiceText(language, "focus", id)}</option>)}
                </select>
              </label>}
              {availableDates && availableDates.length > 0 && <label className="form-field">
                <span>{text("savedDates")}</span>
                <select className="form-input" value={availableDates.some((entry) => entry.date === date) ? date : ""} onChange={(event) => selectDate(event.target.value)}>
                  <option value="" disabled>{text("savedDates")}</option>
                  {availableDates.map((entry) => <option key={entry.date} value={entry.date}>{formatDisplayDate(entry.date, language)}</option>)}
                </select>
              </label>}
            </div>
            {focusFilter && availableDates?.length === 0 && <p role="status">{text("noFocusDates")}</p>}
            {(reflectionFields[kind] as readonly ReflectionTextField[]).filter((field) => field === "initials").map(renderField)}
            <ReflectionChoiceInputs kind={kind} draft={draft} entries={entries} onChange={updateDraft} />
            {(reflectionFields[kind] as readonly ReflectionTextField[]).filter((field) => field !== "initials").map(renderField)}
            <div className="ri-reflection-actions">
              <button className="button button-primary" type="submit"><Save size={17} aria-hidden="true" />{saving ? t("Saving…", "در حال ذخیره…") : t("Save inventory", "ذخیره ترازنامه")}</button>
            </div>
          </fieldset>
          {status && <p className={status === "saved" || status === "demo" ? "form-success" : "form-error"} role="status">
            {status === "saved" ? t("Inventory saved privately.", "ترازنامه به‌صورت خصوصی ذخیره شد.")
              : status === "demo" ? t("Demo mode: your changes stay on this page and disappear when it closes.", "حالت نمایشی: تغییرات فقط در همین صفحه می‌مانند و پس از بستن آن حذف می‌شوند.")
              : status === "required" ? text(kind === "step67" ? "choosePattern" : "writeFirst")
              : status === "membership" ? text("paidJournals")
              : t("Could not save. Please try again.", "ذخیره انجام نشد. دوباره تلاش کنید.")}
          </p>}
        </form>
        </>
      )}
      {kind === "step67" && entries && <ReflectionChoiceAnalytics entries={entries} id={analyticsId} />}
      {kind === "step89" && entries && <AmendsPeopleList entries={entries} onOpen={selectDate} />}
    </section>
  );
}

export function MorningIntention({ date, onOpen }: { date: string; onOpen: () => void }) {
  const { language } = useLanguage();
  const [entry, setEntry] = useState<ReflectionEntry | null>(null);
  useEffect(() => {
    if (!isIsoCalendarDate(date)) return;
    const controller = new AbortController();
    void fetch("/api/reflections?kind=step11&date=" + date, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => response.ok ? await response.json() as { entries: ReflectionEntry[] } : null)
      .then((result) => { if (!controller.signal.aborted) setEntry(result?.entries[0] ?? null); })
      .catch(() => {});
    return () => controller.abort();
  }, [date]);
  if (entry?.date !== date || (!entry.payload.intention && !entry.payload.principle)) return null;
  return (
    <aside className="ri-morning-intention">
      <div><strong><LockKeyhole size={15} aria-hidden="true" />{reflectionText(language, "morningIntention")}</strong>
        {entry.payload.principle && <p>{principleName(entry.payload.principle, language)}</p>}
        {entry.payload.intention && <p dir="auto">{entry.payload.intention}</p>}</div>
      <button className="button button-outline" type="button" onClick={onOpen}>{reflectionText(language, "step11")}</button>
    </aside>
  );
}
