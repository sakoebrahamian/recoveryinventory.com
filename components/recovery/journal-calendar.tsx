"use client";

import * as React from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { DisclosureSummary } from "./disclosure-summary";
import { dateTimeFormat, languageLocale } from "@/lib/languages";
import { formatDisplayDate, todayIso } from "@/lib/inventory";
import { tintLevel } from "@/lib/step10-visuals";
import { useLanguage } from "./language-provider";

const noon = (day: string) => new Date(day + "T12:00:00Z");
function shift(day: string, count: number) {
  const stamp = noon(day);
  stamp.setUTCDate(stamp.getUTCDate() + count);
  return stamp.toISOString().slice(0, 10);
}

// Storage and API keys stay ISO. Find the actual start of the displayed
// Gregorian or Persian month, including leap years and cross-year boundaries.
export function calendarMonth(anchor: string, locale: string) {
  const numeric = new Intl.DateTimeFormat(locale, { timeZone: "UTC", numberingSystem: "latn", day: "numeric" });
  const dayOfMonth = (date: string) => Number(numeric.formatToParts(noon(date)).find(p => p.type === "day")?.value);
  const first = shift(anchor, 1 - dayOfMonth(anchor));
  const days = Array.from({ length: 31 }, (_, i) => shift(first, i)).filter((day, i) => dayOfMonth(day) === i + 1);
  return { first, days, previous: shift(first, -1), next: shift(first, days.length), offset: (noon(first).getUTCDay() + 6) % 7 };
}

export function JournalCalendar({ selected, onSelect, rates, today = todayIso(), disabled }: {
  selected: string; onSelect: (day: string) => void; rates?: Map<string, number | null>;
  today?: string; disabled?: boolean;
}) {
  const { language, t } = useLanguage();
  const locale = languageLocale(language);
  const [month, browse] = React.useState(selected);
  const [open, setOpen] = React.useState(false);
  const [markers, setMarkers] = React.useState<string[]>([]);
  const ref = React.useRef<HTMLDetailsElement>(null);
  const info = React.useMemo(() => calendarMonth(month, locale), [month, locale]);
  // A Persian month can span two Gregorian storage years. Fetch dates only
  // for the part outside the currently loaded journal, and only while open.
  const otherYear = rates && open ? info.days.find(day => day.slice(0,4) !== selected.slice(0,4))?.slice(0,4) : undefined;
  React.useEffect(() => {
    if (!otherYear) return;
    const controller = new AbortController();
    fetch("/api/inventories?type=step10&dates=1&year=" + otherYear, { cache:"no-store", signal:controller.signal })
      .then(response => response.ok ? response.json() as Promise<{dates: string[]}> : { dates: [] })
      .then(result => { if (!controller.signal.aborted) setMarkers(result.dates ?? []); })
      .catch(() => { /* The selected date still loads independently. */ });
    return () => controller.abort();
  }, [otherYear]);
  const fmt = (options: Intl.DateTimeFormatOptions) => dateTimeFormat(locale, { ...options, timeZone: "UTC" });
  const weekday = fmt({ weekday: "narrow" });
  const number = new Intl.NumberFormat(locale);
  function choose(day: string) {
    if (ref.current) ref.current.open = false;
    onSelect(day);
    ref.current?.querySelector("summary")?.focus();
  }
  return <details ref={ref} className="journal-date" onToggle={e => { setOpen(e.currentTarget.open); if (e.currentTarget.open) browse(selected); }} onKeyDown={e => {
    if (e.key === "Escape") { e.currentTarget.open = false; e.currentTarget.querySelector("summary")?.focus(); }
  }}>
    <DisclosureSummary icon={CalendarDays} aria-label={t("Inventory date", "تاریخ ترازنامه") + " · " + formatDisplayDate(selected, language)}>
      <time dateTime={selected}>{fmt({ dateStyle: "medium" }).format(noon(selected))}</time>
    </DisclosureSummary>
    <div className="dashboard-card compact-calendar-card">
      <div className="compact-calendar-header">
        <button type="button" onClick={() => browse(info.previous)} aria-label={t("Previous month", "ماه پیشین")}><ChevronLeft size={18} /></button>
        <strong aria-live="polite">{fmt({month:"long"}).format(noon(month))}</strong>
        <select aria-label={t("Year", "سال")} value={0} onChange={e => browse(shift(info.first, 14 + Number(e.target.value) * 365))}>
          {Array.from({length:21}, (_, i) => i - 10).map(delta => (
            <option key={delta} value={delta}>{fmt({year:"numeric"}).format(noon(shift(info.first, 14 + delta * 365)))}</option>
          ))}
        </select>
        <button type="button" onClick={() => browse(info.next)} aria-label={t("Next month", "ماه بعد")}><ChevronRight size={18} /></button>
      </div>
      <div className="calendar-weekdays">{Array.from({length:7}, (_,i) => <span key={i}>{weekday.format(new Date(Date.UTC(2024,0,8+i)))}</span>)}</div>
      <div className="calendar-days">
        {Array.from({length:info.offset}, (_,i) => <span key={i} />)}
        {info.days.map((day,i) => {
          const rate = rates?.get(day);
          const saved = rates?.has(day) || (day.slice(0,4) === otherYear && markers.includes(day));
          return <button type="button" key={day} disabled={disabled} aria-pressed={day === selected}
            className={["calendar-day", saved ? "tint-" + tintLevel(rate ?? null) : "", day===selected?"is-selected":"",day===today?"is-today":""].join(" ")}
            aria-label={[formatDisplayDate(day,language), saved && t("Saved Step 10","گام ۱۰ ذخیره شده"), rate != null && number.format(rate)+"%"].filter(Boolean).join(" · ")}
            onClick={() => choose(day)}><span>{number.format(i+1)}</span>{saved && <i className="day-markers"><b className="dot-ten" /></i>}</button>;
        })}
      </div>
      <div className="compact-calendar-footer">
        <button disabled={disabled} type="button" onClick={() => choose(today)}>{t("Today","امروز")}</button>
        {rates && <span>{t("Saved Step 10","گام ۱۰ ذخیره شده")}</span>}
      </div>
    </div>
  </details>;
}
