export const FREE_STEP10_DAYS = 30;
export const FREE_STEP10_ENTRIES = 30;

export function signupZone(input: unknown) {
  if (typeof input !== "string" || input.length > 80) return "UTC";
  try { return new Intl.DateTimeFormat("en", { timeZone: input }).resolvedOptions().timeZone; }
  catch { return "UTC"; }
}

export function freeAccountWindow(createdAt: number | undefined, now = Math.floor(Date.now() / 1000), zone = "UTC") {
  const format = new Intl.DateTimeFormat("en-CA", {
    timeZone: signupZone(zone), year: "numeric", month: "2-digit", day: "2-digit",
  });
  const day = (seconds: number) => {
    const parts = format.formatToParts(seconds * 1000);
    return ["year", "month", "day"].map(type => parts.find(part => part.type === type)?.value).join("-");
  };
  const today = day(now);
  if (!createdAt || !Number.isFinite(createdAt) || createdAt < 0 || now < createdAt) {
    return { start: null, last: null, today, endsAt: null, active: false };
  }
  const start = day(createdAt);
  const offset = (days: number) => new Date(Date.parse(start) + days * 86400000).toISOString().slice(0, 10);
  const last = offset(FREE_STEP10_DAYS - 1);
  // Find the first instant of day 31 in the signup zone, even across clock changes.
  const utc = Date.parse(offset(FREE_STEP10_DAYS)) / 1000;
  let low = utc - 86400, high = utc + 86400;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (day(middle) <= last) low = middle + 1;
    else high = middle;
  }
  return { start, last, today, endsAt: low, active: today >= start && today <= last };
}

export function isIsoCalendarDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// The allowed date range limits the number of distinct dates. Old imports never
// consume a trial day. The existing unique key makes simultaneous edits an upsert.
export const FREE_STEP10_INSERT = `INSERT INTO inventories
  (id, user_id, type, entry_date, encrypted_payload, created_at, updated_at)
  VALUES (?, ?, 'step10', ?, ?, ?, ?)
  ON CONFLICT(user_id, type, entry_date) DO UPDATE SET
    encrypted_payload = excluded.encrypted_payload, updated_at = excluded.updated_at`;
