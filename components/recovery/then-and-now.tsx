"use client";

import { formatDisplayDate, resentmentAffects, resentmentMyPart, step4Types, todayIso } from "@/lib/inventory";
import { isRtlLanguage } from "@/lib/languages";
import { localizedText } from "@/lib/localization";
import { reflectionChoiceText, reflectionText, type ReflectionMessage } from "@/lib/reflection-copy";
import type { ReflectionChoiceField, ReflectionEntry, ReflectionKind } from "@/lib/reflection-journals";
import { daysBetween, step4WorkbookCounts, thenAndNow } from "@/lib/then-and-now";
import { useLanguage } from "./language-provider";

/** Where the member started in this journal, and where they are now. Choices and dates only. */
export function JournalThenAndNow({ kind, entries }: { kind: ReflectionKind; entries: readonly ReflectionEntry[] }) {
  const { language, t } = useLanguage();
  const text = (key: ReflectionMessage) => reflectionText(language, key);
  const summary = thenAndNow(kind, entries, todayIso());
  if (!summary) return null;
  const number = new Intl.NumberFormat(language);
  const arrow = isRtlLanguage(language) ? "←" : "→";
  const choices = (field: ReflectionChoiceField, ids: readonly string[]) => ids.map((id) => reflectionChoiceText(language, field, id)).join(", ");
  const compared = summary.count > 1;

  return (
    <details className="ri-then-now" open>
      <summary>{text("thenAndNow")}</summary>
      <p className="ri-then-now-intro">{text("thenAndNowIntro")}</p>
      <p className="ri-then-now-dates">
        <span>{text("firstEntry")}: {formatDisplayDate(summary.first, language)}</span>
        {compared && <span>{text("latestEntry")}: {formatDisplayDate(summary.latest, language)}</span>}
        <span>{text("entryCount").replace("{count}", number.format(summary.count))}</span>
      </p>
      {!compared ? <p>{text("oneEntryYet")}</p> : <>
        {summary.changes.length > 0 && <dl className="ri-then-now-changes">
          {summary.changes.map(({ field, then, now }) => <div key={field}>
            <dt>{text(field as Exclude<ReflectionChoiceField, "patternChoice">)}</dt>
            <dd><span><small>{text("thenLabel")}</small> {choices(field, then)}</span><span aria-hidden="true">{arrow}</span><span><small>{text("nowLabel")}</small> {choices(field, now)}</span></dd>
          </div>)}
        </dl>}
        {summary.patterns.length > 0 && <table className="ri-then-now-table">
          <caption>{text("readinessCounts")}</caption>
          <thead><tr><th scope="col">{text("tracked")}</th><th scope="col">{text("thenLabel")}</th><th scope="col">{text("nowLabel")}</th></tr></thead>
          <tbody>
            {summary.patterns.map((pattern) => <tr key={pattern.key}>
              <th scope="row"><bdi>{pattern.preset ? reflectionChoiceText(language, "patternChoice", pattern.preset) : pattern.name}</bdi> <small>({number.format(pattern.count)})</small></th>
              <td>{pattern.then ? reflectionChoiceText(language, "readiness", pattern.then) : "—"}</td>
              <td>{pattern.now ? reflectionChoiceText(language, "readiness", pattern.now) : "—"}</td>
            </tr>)}
          </tbody>
        </table>}
        {summary.people && <table className="ri-then-now-table">
          <caption>{text("peopleList")}: {number.format(summary.people.total)}</caption>
          <thead><tr><th scope="col">{t("Status", "وضعیت")}</th><th scope="col">{text("thenLabel")}</th><th scope="col">{text("nowLabel")}</th></tr></thead>
          <tbody>
            {summary.people.rows.map((row) => <tr key={row.id || "none"}>
              <th scope="row">{row.id ? reflectionChoiceText(language, "amendsStatus", row.id) : text("noStatus")}</th>
              <td>{number.format(row.then)}</td>
              <td>{number.format(row.now)}</td>
            </tr>)}
          </tbody>
        </table>}
        {summary.mostChosen.length > 0 && <p><strong>{text("mostChosen")}:</strong> {summary.mostChosen.map(([id, count]) => `${reflectionChoiceText(language, "principle", id)} (${number.format(count)})`).join(" · ")}</p>}
        {summary.service.length > 0 && <table className="ri-then-now-table">
          <thead><tr><th scope="col">{text("serviceType")}</th><th scope="col">{text("sinceStart")}</th><th scope="col">{text("last30")}</th></tr></thead>
          <tbody>
            {summary.service.map((row) => <tr key={row.id}>
              <th scope="row">{reflectionChoiceText(language, "serviceType", row.id)}</th>
              <td>{number.format(row.then)}</td>
              <td>{number.format(row.now)}</td>
            </tr>)}
          </tbody>
        </table>}
      </>}
    </details>
  );
}

type Step4Summary = {
  startedDate?: string;
  status?: string;
  entries?: readonly { type: string; affects?: readonly string[]; myPartTypes?: readonly string[] }[];
};

/** Step 4: progress in this workbook, next to the earlier workbook when there is one. */
/** The member's local calendar day for a saved timestamp in seconds. */
function localDay(timestamp: number) {
  const date = new Date(timestamp * 1000);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

export function Step4ThenAndNow({ current, earlier, updatedAt }: { current: Step4Summary; earlier?: Step4Summary; updatedAt?: number }) {
  const { language, t } = useLanguage();
  const lastEdited = updatedAt ? localDay(updatedAt) : undefined;
  const number = new Intl.NumberFormat(language);
  const now = step4WorkbookCounts(current);
  const then = earlier ? step4WorkbookCounts(earlier) : null;
  const count = (value?: number) => value ? number.format(value) : <span className="ri-then-now-empty">{t("Not started", "آغاز نشده")}</span>;
  const status = (workbook: Step4Summary) => workbook.status === "complete" ? t("Writing complete", "نوشتن تکمیل شد") : t("In progress", "در حال انجام");
  const tallies = [
    { title: t("What did it hurt or threaten?", "به چه چیزی آسیب زد یا چه چیزی را تهدید کرد؟"), options: resentmentAffects, key: "affects" },
    { title: t("My part: was I…", "سهم من: آیا…"), options: resentmentMyPart, key: "myPart" },
  ] as const;
  const columns = (
    <tr>
      <th scope="col">{t("Section", "بخش")}</th>
      <th scope="col">{t("This workbook", "این دفتر")}</th>
      {earlier && <th scope="col">{t("Earlier workbook", "دفتر پیشین")}</th>}
    </tr>
  );

  return (
    // Closed by default so the workbook stays first; the line shows the key numbers.
    <details className="ri-then-now step4-then-now">
      <summary>{t("Then and now", "آن زمان و اکنون")}<small>{t("Total entries", "کل موارد")}: {number.format(now.total)}</small><small>{t("Sections used", "بخش‌های استفاده‌شده")}: {number.format(Object.keys(now.sections).length)}/{number.format(step4Types.length)}</small></summary>
      <p className="ri-then-now-dates">
        {current.startedDate && <span>{t("Started", "آغاز")}: {formatDisplayDate(current.startedDate, language)}</span>}
        {lastEdited && <span>{t("Last edited", "آخرین ویرایش")}: {formatDisplayDate(lastEdited, language)}</span>}
        {current.startedDate && lastEdited && <span>{t("{count} days from start to last edit", "{count} روز از آغاز تا آخرین ویرایش").replace("{count}", number.format(daysBetween(current.startedDate, lastEdited)))}</span>}
        <span>{status(current)}</span>
      </p>
      {earlier && <p className="ri-then-now-dates">
        <span>{t("Earlier workbook", "دفتر پیشین")}: {earlier.startedDate ? formatDisplayDate(earlier.startedDate, language) : ""}</span>
        <span>{status(earlier)}</span>
      </p>}
      <table className="ri-then-now-table">
        <thead>{columns}</thead>
        <tbody>
          {step4Types.map((type) => <tr key={type.id}>
            <th scope="row">{localizedText(type, language)}</th>
            <td>{count(now.sections[type.id])}</td>
            {then && <td>{count(then.sections[type.id])}</td>}
          </tr>)}
        </tbody>
      </table>
      {tallies.map(({ title, options, key }) => (now.sections.resentment || then?.sections.resentment) ? <table className="ri-then-now-table" key={key}>
        <caption>{title}</caption>
        <thead><tr><th scope="col">{localizedText(step4Types[0], language)}</th><th scope="col">{t("This workbook", "این دفتر")}</th>{then && <th scope="col">{t("Earlier workbook", "دفتر پیشین")}</th>}</tr></thead>
        <tbody>
          {options.map((option) => <tr key={option.id}>
            <th scope="row">{localizedText(option, language)}</th>
            <td>{number.format(now[key][option.id] ?? 0)}</td>
            {then && <td>{number.format(then[key][option.id] ?? 0)}</td>}
          </tr>)}
        </tbody>
      </table> : null)}
    </details>
  );
}
