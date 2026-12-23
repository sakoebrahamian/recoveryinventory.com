/**
 * Sample entries for the step journals in the free demo. They are fictional, are never saved,
 * and are built from choices plus the one example answer each journal already publishes.
 */
import type { Language } from "./languages";
import { reflectionLabels, reflectionText } from "./reflection-copy";
import type { ReflectionEntry, ReflectionKind, ReflectionPayload } from "./reflection-journals";

/** Oldest first. The last entry is dated today and also carries the journal's example answer. */
const samples: Record<ReflectionKind, readonly { daysAgo: number; payload: ReflectionPayload }[]> = {
  step1: [
    { daysAgo: 42, payload: { lifeAreas: "relationships,work", principle: "honesty" } },
    { daysAgo: 0, payload: { lifeAreas: "health,relationships,self-respect", principle: "acceptance" } },
  ],
  step2: [
    { daysAgo: 35, payload: { principle: "open-mindedness" } },
    { daysAgo: 0, payload: { principle: "hope" } },
  ],
  step3: [
    { daysAgo: 28, payload: { willing: "not-yet", principle: "willingness" } },
    { daysAgo: 0, payload: { willing: "becoming", principle: "faith" } },
  ],
  step5: [
    { daysAgo: 21, payload: { shareStatus: "preparing", principle: "courage" } },
    { daysAgo: 0, payload: { shareStatus: "scheduled", principle: "honesty" } },
  ],
  step67: [
    { daysAgo: 42, payload: { patternChoice: "defensiveness", readiness: "noticing", support: "sponsor", principle: "humility" } },
    { daysAgo: 14, payload: { patternChoice: "impatience", readiness: "noticing", support: "trusted-person", principle: "patience" } },
    { daysAgo: 0, payload: { patternChoice: "defensiveness", readiness: "open", support: "sponsor", principle: "willingness" } },
  ],
  step89: [
    { daysAgo: 42, payload: { initials: "J", focus: "responsibility", amendsStatus: "listed", willing: "not-yet", harmTypes: "emotional,trust", principle: "willingness" } },
    { daysAgo: 21, payload: { initials: "M", focus: "responsibility", amendsStatus: "listed", willing: "becoming", harmTypes: "financial", principle: "responsibility" } },
    { daysAgo: 0, payload: { initials: "J", focus: "sponsor-conversation", amendsStatus: "discussed", willing: "becoming", amendsType: "direct", harmTypes: "emotional,trust", principle: "courage" } },
  ],
  step11: [
    { daysAgo: 9, payload: { practice: "quiet", principle: "patience" } },
    { daysAgo: 4, payload: { practice: "meditation", principle: "gratitude" } },
    { daysAgo: 0, payload: { practice: "quiet", principle: "patience" } },
  ],
  step12: [
    { daysAgo: 45, payload: { serviceType: "everyday", principle: "service" } },
    { daysAgo: 12, payload: { serviceType: "helping", principle: "love" } },
    { daysAgo: 0, payload: { serviceType: "meeting", principle: "gratitude" } },
  ],
};

function daysBefore(isoDate: string, days: number) {
  const value = new Date(isoDate + "T12:00:00Z");
  value.setUTCDate(value.getUTCDate() - days);
  return value.toISOString().slice(0, 10);
}

export function demoReflectionEntries(kind: ReflectionKind, language: Language, today: string): ReflectionEntry[] {
  const { prompt, example } = reflectionLabels[kind];
  return samples[kind]
    .map(({ daysAgo, payload }) => ({
      date: daysBefore(today, daysAgo),
      payload: daysAgo === 0 ? { ...payload, [prompt]: reflectionText(language, example) } : { ...payload },
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
}
