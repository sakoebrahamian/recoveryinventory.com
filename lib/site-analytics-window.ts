import { SITE_ANALYTICS_DAY_RANGES, SITE_ANALYTICS_HOUR_SECONDS, SITE_ANALYTICS_RECENT_HOURS } from "./site-analytics-report";

/** Shared date math so every owner report endpoint reads exactly the same period. */

const ALLOWED_RANGES = new Set<number>(SITE_ANALYTICS_DAY_RANGES);

export function utcDayOffset(day: string, offset: number): string {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function currentThroughDay(candidate: string | null, now: Date): string {
  const today = now.toISOString().slice(0, 10);
  return [utcDayOffset(today, -1), today, utcDayOffset(today, 1)].find((day) => day === candidate) ?? today;
}

/** Minutes east of UTC on the owner's device, so exact totals use her calendar days. */
export function ownerOffsetSeconds(value: string | null): number {
  const minutes = Number(value ?? "0");
  return Number.isInteger(minutes) && Math.abs(minutes) <= 14 * 60 ? minutes * 60 : 0;
}

export function dayStartSeconds(day: string, offsetSeconds: number): number {
  return Date.parse(`${day}T00:00:00Z`) / 1_000 - offsetSeconds;
}

export function requestedDays(url: URL): number {
  const days = Number(url.searchParams.get("days") ?? "30");
  return ALLOWED_RANGES.has(days) ? days : 30;
}

export function isHourlyRequest(url: URL): boolean {
  return url.searchParams.get("hours") === String(SITE_ANALYTICS_RECENT_HOURS);
}

/** The period a report request covers, in seconds, using the owner's calendar for day ranges. */
export function reportWindow(url: URL, now: Date): { from: number; through: number } {
  if (isHourlyRequest(url)) {
    const through = Math.floor(now.getTime() / 1_000);
    return { from: through - SITE_ANALYTICS_RECENT_HOURS * SITE_ANALYTICS_HOUR_SECONDS, through };
  }
  const days = requestedDays(url);
  const lastDay = currentThroughDay(url.searchParams.get("through"), now);
  const offset = ownerOffsetSeconds(url.searchParams.get("offset"));
  return {
    from: dayStartSeconds(utcDayOffset(lastDay, -(days - 1)), offset),
    through: dayStartSeconds(utcDayOffset(lastDay, 1), offset),
  };
}
