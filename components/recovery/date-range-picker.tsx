"use client";

import * as React from "react";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { dateTimeFormat, languageLocale } from "@/lib/languages";
import { calendarMonth } from "./journal-calendar";
import { useLanguage } from "./language-provider";

type Range = { from: string; through: string };

const DAY = 86_400_000;
const toDate = (value: string) => new Date(`${value}T12:00:00Z`);
const toIso = (date: Date) => date.toISOString().slice(0, 10);
const isDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(toDate(value).getTime()) && toIso(toDate(value)) === value;
const addDays = (value: string, days: number) => toIso(new Date(toDate(value).getTime() + days * DAY));
const daysBetween = (from: string, through: string) => Math.round((toDate(through).getTime() - toDate(from).getTime()) / DAY) + 1;
// Keep keyboard navigation in the visible month on single-calendar screens.
const singleMonthQuery = "(max-width: 600px)";
const visibleMonths = () => window.matchMedia(singleMonthQuery).matches ? 1 : 2;

/** One calendar for a whole date range: the first click sets the start, the second sets the end. */
export function DateRangePicker({ from, through, onChange, min, max, id, triggerLabel, describedBy, children }: {
  from: string;
  through: string;
  onChange: (range: Range) => void;
  min?: string;
  max?: string;
  id: string;
  triggerLabel?: string;
  describedBy?: string;
  children?: React.ReactNode;
}) {
  const { language, t } = useLanguage();
  const dialog = React.useRef<HTMLDialogElement>(null);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const grid = React.useRef<HTMLDivElement>(null);
  const [months, setMonths] = React.useState(0);
  const [start, setStart] = React.useState<string | null>(null);
  const [hover, setHover] = React.useState<string | null>(null);
  const [focus, setFocus] = React.useState(through || from);
  const locale = languageLocale(language);
  function monthStart(value: string) {
    return calendarMonth(value, locale).first;
  }
  const addMonths = React.useCallback((value: string, count: number) => {
    let month = calendarMonth(value, locale);
    for (let i = 0; i < Math.abs(count); i++) month = calendarMonth(count > 0 ? month.next : month.previous, locale);
    return month.first;
  }, [locale]);
  const [view, setView] = React.useState(() => monthStart(through || from || max || toIso(new Date())));

  const number = new Intl.NumberFormat(languageLocale(language));
  const valid = isDay(from) && isDay(through) && from <= through;
  const allowed = (day: string) => (!min || day >= min) && (!max || day <= max);

  function open() {
    const end = isDay(through) ? through : max ?? toIso(new Date());
    const count = visibleMonths();
    const first = addMonths(end, 1 - count);
    setMonths(count);
    setView(first);
    setStart(null);
    setHover(null);
    setFocus(valid && from >= first ? from : end);
    dialog.current?.showModal();
    dialog.current?.scrollTo(0, 0);
  }

  function close() {
    dialog.current?.close();
  }

  React.useEffect(() => {
    if (!months) return;
    const media = window.matchMedia(singleMonthQuery);
    function resize() {
      const count = visibleMonths();
      setMonths(count);
      setView(addMonths(focus, 1 - count));
    }
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, [months, focus, addMonths]);

  function pick(day: string) {
    if (!allowed(day)) return;
    if (!start || day < start) {
      setStart(day);
      setFocus(day);
      return;
    }
    onChange({ from: start, through: day });
    setStart(null);
    close();
  }

  function browseMonth(step: number) {
    const first = addMonths(view, step);
    const after = addMonths(first, months);
    setView(first);
    if (focus < first || focus >= after) {
      const day = step < 0 ? addDays(after, -1) : first;
      setFocus(min && day < min ? min : max && day > max ? max : day);
    }
    setHover(null);
  }

  React.useEffect(() => {
    if (!dialog.current?.open) return;
    grid.current?.querySelector<HTMLButtonElement>(`[data-day="${focus}"]`)?.focus();
  }, [focus, view]);

  function moveFocus(event: React.KeyboardEvent, day: string) {
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const steps: Record<string, number> = { ArrowLeft: rtl ? 1 : -1, ArrowRight: rtl ? -1 : 1, ArrowUp: -7, ArrowDown: 7 };
    let next: string | null = null;
    if (event.key in steps) next = addDays(day, steps[event.key]);
    else if (event.key === "PageUp" || event.key === "PageDown") {
      const current = calendarMonth(day, locale);
      const target = calendarMonth(event.key === "PageUp" ? current.previous : current.next, locale);
      next = target.days[Math.min(current.days.indexOf(day), target.days.length - 1)];
    }
    if (!next) return;
    event.preventDefault();
    if (!allowed(next)) return;
    const lastShown = addDays(addMonths(view, months), -1);
    if (next < view) setView(monthStart(next));
    else if (next > lastShown) setView(addMonths(monthStart(next), 1 - months));
    setFocus(next);
  }

  const days = valid ? daysBetween(from, through) : 0;
  const label = (day: string, options: Intl.DateTimeFormatOptions) => dateTimeFormat(locale, { timeZone: "UTC", ...options }).format(toDate(day));
  const summary = valid
    ? `${label(from, { month: "short", day: "numeric", ...(label(from, { year:"numeric" }) !== label(through, { year:"numeric" }) ? { year: "numeric" } : {}) })} – ${label(through, { month: "short", day: "numeric", year: "numeric" })}`
    : t("Choose dates", "انتخاب تاریخ‌ها");
  const dayCount = (count: number) => (count === 1 ? t("{count} day", "{count} روز") : t("{count} days", "{count} روز")).replace("{count}", number.format(count));
  const previewEnd = start && hover && hover >= start ? hover : null;
  const weekdays = Array.from({ length: 7 }, (_, i) => label(addDays("2024-01-01", i), { weekday: "narrow" }));
  const titleId = `${id}-title`;

  function month(offset: number) {
    const first = addMonths(view, offset);
    const lead = (toDate(first).getUTCDay() + 6) % 7;
    const total = daysBetween(first, addDays(addMonths(first, 1), -1));
    return (
      <div className="date-range-month" key={first}>
        <h3>{label(first, { month: "long", year: "numeric" })}</h3>
        <div className="date-range-weekdays" aria-hidden="true">{weekdays.map((name, i) => <span key={i}>{name}</span>)}</div>
        <div className="date-range-days" role="group" aria-label={label(first, { month: "long", year: "numeric" })}>
          {Array.from({ length: lead }, (_, i) => <span key={`blank-${i}`} />)}
          {Array.from({ length: total }, (_, i) => {
            const day = addDays(first, i);
            const rangeFrom = start ?? (valid ? from : null);
            const rangeTo = start ? previewEnd ?? start : valid ? through : null;
            const isEdge = day === rangeFrom || day === rangeTo;
            const inside = rangeFrom && rangeTo && day > rangeFrom && day < rangeTo;
            const classes = ["date-range-day", isEdge && "is-edge", inside && "is-inside", day === rangeFrom && "is-start", day === rangeTo && "is-end", day === toIso(new Date()) && "is-today"].filter(Boolean).join(" ");
            return (
              <button
                key={day}
                type="button"
                className={classes}
                data-day={day}
                disabled={!allowed(day)}
                tabIndex={day === focus ? 0 : -1}
                aria-pressed={Boolean(isEdge)}
                aria-label={label(day, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
                onClick={() => pick(day)}
                onMouseEnter={() => setHover(day)}
                onFocus={() => { setHover(day); setFocus(day); }}
                onKeyDown={(event) => moveFocus(event, day)}
              >
                {number.format(i + 1)}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="date-range-picker">
      <button ref={trigger} id={id} type="button" className="date-range-trigger" aria-haspopup="dialog" aria-describedby={describedBy} onClick={open}>
        <CalendarDays size={triggerLabel ? 20 : 17} aria-hidden="true" />
        <span>{triggerLabel ?? summary}</span>
        {!triggerLabel && valid && <small>{dayCount(days)}</small>}
      </button>
      <dialog ref={dialog} className="date-range-dialog" aria-labelledby={titleId}
        onClose={() => { setMonths(0); setStart(null); setHover(null); trigger.current?.focus(); }}
        onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
        <div className="date-range-content">
          <div className="date-range-heading">
            <h2 id={titleId}>{t("Choose dates", "انتخاب تاریخ‌ها")}</h2>
            <button type="button" className="date-range-close" aria-label={t("Close", "بستن")} onClick={close}><X size={20} aria-hidden="true" /></button>
          </div>
          {children}
          <p className="date-range-step" role="status">
            {start
              ? `${t("Choose the last day", "روز پایانی را انتخاب کنید")} · ${label(start, { month: "short", day: "numeric" })} – …`
              : t("Choose the first day", "روز آغاز را انتخاب کنید")}
          </p>
          <div className="date-range-nav">
            <button type="button" aria-label={t("Previous month", "ماه قبل")} disabled={Boolean(min) && view <= monthStart(min!)} onClick={() => browseMonth(-1)}><ChevronLeft size={18} aria-hidden="true" /></button>
            <button type="button" aria-label={t("Next month", "ماه بعد")} disabled={!!max && months > 0 && addMonths(view, months) > max} onClick={() => browseMonth(1)}><ChevronRight size={18} aria-hidden="true" /></button>
          </div>
          <div className="date-range-months" ref={grid} onMouseLeave={() => setHover(null)}>
            {Array.from({ length: months }, (_, index) => month(index))}
          </div>
        </div>
      </dialog>
    </div>
  );
}
