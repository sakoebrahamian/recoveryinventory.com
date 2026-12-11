"use client";

import { useState } from "react";
import { useJournalToday } from "./journal-today";

import { formatDisplayDate } from "@/lib/inventory";
import { lastCalendarDays, reportBounds, type ReportPeriod, type ReportPeriodMode } from "@/lib/step10-report-period";
import { DateRangePicker } from "./date-range-picker";
import { useLanguage } from "./language-provider";

type PeriodPickerProps = {
  period: ReportPeriod;
  onChange: (period: ReportPeriod) => void;
  selectedDay: string;
  id: string;
};

function usePeriodModes(): [ReportPeriodMode, string][] {
  const { t } = useLanguage();
  return [
    ["today", t("Today", "امروز")],
    ["day", t("Selected day", "روز انتخاب‌شده")],
    ["week", t("Calendar week", "هفته تقویمی")],
    ["month", t("Calendar month", "ماه تقویمی")],
    ["year", t("Calendar year", "سال تقویمی")],
    ["range", t("Custom date range", "بازه دلخواه تاریخ")],
  ];
}

export function AnalyticsPeriodPicker({ period, onChange, selectedDay, id, recent }: PeriodPickerProps & { recent?: ReportPeriod }) {
  const today = useJournalToday();
  const { language, t } = useLanguage();
  const modes = usePeriodModes();
  const bounds = reportBounds(period, selectedDay, today);
  // Saved days and calendar days can have identical dates. Keep the chosen label.
  const [shortcut, setShortcut] = useState("saved");
  const shortcuts = [
    { key: "7", label: t("Last 7 days", "۷ روز گذشته"), value: lastCalendarDays(today, 7) },
    { key: "14", label: t("Last 2 weeks", "۲ هفته گذشته"), value: lastCalendarDays(today, 14) },
    { key: "30", label: t("Last 30 days", "۳۰ روز گذشته"), value: lastCalendarDays(today, 30) },
    { key: "saved", label: t("Last 30 saved days", "۳۰ روز ذخیره‌شده اخیر"), value: recent ?? lastCalendarDays(today, 30) },
  ];
  const current = period.mode === "range" && shortcuts.find(({ key, value }) =>
    key === shortcut && value.from === period.from && value.through === period.through);
  const more = t("More date ranges", "بازه‌های زمانی دیگر");
  function applyPreset(control: HTMLButtonElement | HTMLSelectElement, key: string, value: ReportPeriod) {
    control.closest("dialog")?.close();
    setShortcut(key);
    onChange(value);
  }
  return <div className="analytics-period">
    <div className="analytics-period-current" id={`${id}-current`} role="status" aria-atomic="true">
      <strong>{current ? current.label : modes.find(([mode]) => mode === period.mode)?.[1]}</strong>
      {bounds && <span>
        <time dateTime={bounds.from}>{formatDisplayDate(bounds.from, language)}</time>
        {bounds.from !== bounds.through && <> – <time dateTime={bounds.through}>{formatDisplayDate(bounds.through, language)}</time></>}
      </span>}
    </div>
    <DateRangePicker id={id} max={today} from={bounds?.from ?? today} through={bounds?.through ?? today}
      triggerLabel={t("Change date range", "تغییر بازه تاریخ")} describedBy={`${id}-current`}
      onChange={range => { setShortcut(""); onChange({ mode: "range", ...range }); }}>
      <div className="analytics-shortcuts">
        {shortcuts.map(({ key, label, value }) => (
          <button key={key} type="button" aria-pressed={Boolean(current && current.key === key)}
            onClick={e => applyPreset(e.currentTarget, key, value)}>{label}</button>
        ))}
        <select aria-label={more} value="" onChange={event => {
          const mode = event.target.value as ReportPeriodMode;
          applyPreset(event.currentTarget, "", { ...period, mode });
        }}>
          <option value="" disabled>{more}</option>
          {modes.filter(([mode]) => mode !== "range").map(([mode, label]) =>
            <option key={mode} value={mode}>{label}</option>)}
        </select>
      </div>
    </DateRangePicker>
  </div>;
}

export function ReportPeriodPicker({ period, onChange, selectedDay, id }: PeriodPickerProps) {
  const today = useJournalToday();
  const { language, t } = useLanguage();
  const bounds = reportBounds(period, selectedDay, today);
  const modes = usePeriodModes();

  return (
    <div className="report-period-picker">
      <label htmlFor={id}>{t("Analytics period", "بازه تحلیل")}</label>
      <select id={id} value={period.mode} onChange={(event) => onChange({ ...period, mode: event.target.value as ReportPeriodMode })}>
        {modes.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
      </select>
      {period.mode === "range" && (
        <DateRangePicker id={`${id}-range`} from={period.from} through={period.through} max={today} onChange={(range) => onChange({ ...period, ...range })} />
      )}
      <small role="status">{bounds
        ? bounds.from === bounds.through
          ? formatDisplayDate(bounds.from, language)
          : `${formatDisplayDate(bounds.from, language)} – ${formatDisplayDate(bounds.through, language)}`
        : t("Choose a valid date range ending today or earlier.", "بازه تاریخی معتبری انتخاب کنید که تا امروز یا پیش از آن پایان یابد.")}</small>
    </div>
  );
}
