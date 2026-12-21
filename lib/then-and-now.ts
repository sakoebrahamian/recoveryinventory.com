/**
 * "Then and now" summaries for the step journals and Step 4 workbooks.
 * They are built only from saved choices, counts, and dates, never from written answers.
 */
import {
  amendsPeople, entryPattern, isMultiChoiceField, multiChoiceValues, reflectionChoiceCounts, reflectionChoices, reflectionEntriesInPeriod,
  type ReflectionChoiceField, type ReflectionEntry, type ReflectionKind, type ReflectionPattern,
} from "./reflection-journals";

/** Choices compared between the first and the latest entry that recorded them. */
export const thenAndNowFields: Record<ReflectionKind, readonly ReflectionChoiceField[]> = {
  step1: ["lifeAreas", "principle"],
  step2: ["principle"],
  step3: ["willing", "principle"],
  step5: ["shareStatus", "principle"],
  step67: [],
  step89: ["willing"],
  step11: [],
  step12: [],
};

export type ThenAndNowChange = { field: ReflectionChoiceField; then: string[]; now: string[] };
export type ThenAndNowPattern = { key: string; name: string; preset?: ReflectionPattern; count: number; then?: string; now?: string };
export type ThenAndNowRow = { id: string; then: number; now: number };

export type ThenAndNow = {
  count: number;
  first: string;
  latest: string;
  changes: ThenAndNowChange[];
  /** Steps 6 and 7: readiness for each pattern, first and latest. */
  patterns: ThenAndNowPattern[];
  /** Steps 8 and 9: how many people were at each status when first listed, and now. "" means no status. */
  people: { total: number; rows: ThenAndNowRow[] } | null;
  /** Step 11: the principles chosen most often. */
  mostChosen: [string, number][];
  /** Step 12: service entries by type since the start ("then") and in the last 30 days ("now"). */
  service: ThenAndNowRow[];
};

function choiceValues(entry: ReflectionEntry, field: ReflectionChoiceField) {
  if (isMultiChoiceField(field)) return multiChoiceValues(entry.payload[field]);
  const value = entry.payload[field];
  return value ? [value] : [];
}

export function thenAndNow(kind: ReflectionKind, entries: readonly ReflectionEntry[], today: string): ThenAndNow | null {
  if (!entries.length) return null;
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));

  const changes = thenAndNowFields[kind].flatMap((field) => {
    const recorded = sorted.filter((entry) => choiceValues(entry, field).length > 0);
    const first = recorded[0];
    const latest = recorded.at(-1);
    return first && latest ? [{ field, then: choiceValues(first, field), now: choiceValues(latest, field) }] : [];
  });

  const patterns = new Map<string, ThenAndNowPattern>();
  if (kind === "step67") {
    for (const entry of sorted) {
      const pattern = entryPattern(entry.payload);
      if (!pattern) continue;
      const tracked = patterns.get(pattern.key) ?? { key: pattern.key, name: pattern.name, preset: pattern.preset, count: 0 };
      tracked.count += 1;
      const readiness = entry.payload.readiness;
      if (readiness) {
        tracked.then ??= readiness;
        tracked.now = readiness;
      }
      patterns.set(pattern.key, tracked);
    }
  }

  let people: ThenAndNow["people"] = null;
  if (kind === "step89") {
    const list = amendsPeople(entries);
    const rows = ["", ...reflectionChoices.amendsStatus].map((id) => ({
      id,
      then: list.filter((person) => (person.firstStatus ?? "") === id).length,
      now: list.filter((person) => (person.status ?? "") === id).length,
    })).filter((row) => row.then || row.now);
    if (list.length) people = { total: list.length, rows };
  }

  const recent = kind === "step12" ? reflectionEntriesInPeriod(entries, "30", today) : [];
  const service = kind === "step12" ? reflectionChoices.serviceType.map((id) => ({
    id,
    then: entries.filter(({ payload }) => payload.serviceType === id).length,
    now: recent.filter(({ payload }) => payload.serviceType === id).length,
  })).filter((row) => row.then) : [];

  return {
    count: sorted.length,
    first: sorted[0].date,
    latest: sorted.at(-1)!.date,
    changes,
    patterns: [...patterns.values()].sort((a, b) => b.count - a.count),
    people,
    mostChosen: kind === "step11" ? reflectionChoiceCounts(entries, "principle").slice(0, 3) : [],
    service,
  };
}

type Step4Workbook = {
  startedDate?: string;
  status?: string;
  entries?: readonly { type: string; affects?: readonly string[]; myPartTypes?: readonly string[] }[];
};

/** Entries in each Step 4 section, plus the resentment tallies (what it hurt, and my part). */
export function step4WorkbookCounts(workbook: Step4Workbook) {
  const entries = Array.isArray(workbook.entries) ? workbook.entries : [];
  const sections: Record<string, number> = {};
  const affects: Record<string, number> = {};
  const myPart: Record<string, number> = {};
  for (const entry of entries) {
    sections[entry.type] = (sections[entry.type] ?? 0) + 1;
    if (entry.type !== "resentment") continue;
    for (const id of entry.affects ?? []) affects[id] = (affects[id] ?? 0) + 1;
    for (const id of entry.myPartTypes ?? []) myPart[id] = (myPart[id] ?? 0) + 1;
  }
  return { total: entries.length, sections, affects, myPart };
}

/** Whole days between two calendar dates (YYYY-MM-DD), never negative. */
export function daysBetween(from: string, to: string) {
  const days = Math.round((Date.parse(to + "T12:00:00Z") - Date.parse(from + "T12:00:00Z")) / 86400000);
  return Number.isFinite(days) ? Math.max(0, days) : 0;
}
