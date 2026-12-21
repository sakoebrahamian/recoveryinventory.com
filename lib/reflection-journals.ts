import { allPrinciples } from "./inventory";
import type { Language } from "./languages";

/** Journals in step order. Step 4 and Step 10 have their own workspaces. */
export const reflectionKinds = ["step1", "step2", "step3", "step5", "step67", "step89", "step11", "step12"] as const;
export type ReflectionKind = (typeof reflectionKinds)[number];

/** All twelve steps in order, as members see them in the Steps 1–12 tab. */
export const stepTools = ["step1", "step2", "step3", "step4", "step5", "step67", "step89", "step10", "step11", "step12"] as const;
export type StepTool = (typeof stepTools)[number];

/** The first three journals live in reflection_journals; journals added later live in step_journals. */
const legacyReflectionKinds: readonly ReflectionKind[] = ["step67", "step89", "step11"];
export function reflectionTable(kind: ReflectionKind) {
  return legacyReflectionKinds.includes(kind) ? "reflection_journals" : "step_journals";
}

export const morningPractices = ["prayer", "meditation", "quiet"] as const;

export const reflectionPatternLabels = {
  defensiveness: {
    en: "Defensiveness", es: "Ponerme a la defensiva", fa: "حالت دفاعی", fr: "Être sur la défensive",
    "pt-BR": "Ficar na defensiva", ar: "اتخاذ موقف دفاعي", de: "In die Defensive gehen",
    hy: "Պաշտպանողական արձագանք", it: "Mettermi sulla difensiva", el: "Αμυντική στάση",
  },
  impatience: {
    en: "Impatience", es: "Impaciencia", fa: "بی‌صبری", fr: "Impatience",
    "pt-BR": "Impaciência", ar: "نفاد الصبر", de: "Ungeduld",
    hy: "Անհամբերություն", it: "Impazienza", el: "Ανυπομονησία",
  },
  avoidance: {
    en: "Avoiding a conversation", es: "Evitar una conversación", fa: "دوری از گفت‌وگو", fr: "Éviter une conversation",
    "pt-BR": "Evitar uma conversa", ar: "تجنّب محادثة", de: "Einem Gespräch ausweichen",
    hy: "Զրույցից խուսափելը", it: "Evitare una conversazione", el: "Αποφυγή μιας συζήτησης",
  },
  "self-pity": {
    en: "Self-pity", es: "Autocompasión", fa: "ترحم به خود", fr: "M’apitoyer sur mon sort",
    "pt-BR": "Autopiedade", ar: "الشفقة على الذات", de: "Selbstmitleid",
    hy: "Ինքնախղճահարություն", it: "Autocommiserazione", el: "Αυτολύπηση",
  },
  resentment: {
    en: "Holding on to resentment", es: "Aferrarme al resentimiento", fa: "نگه داشتن رنجش", fr: "Garder de la rancune",
    "pt-BR": "Guardar ressentimento", ar: "التمسك بالاستياء", de: "An Groll festhalten",
    hy: "Վիրավորանք պահելը", it: "Serbare rancore", el: "Κρατάω κακία",
  },
  dishonesty: {
    en: "Dishonesty", es: "Deshonestidad", fa: "عدم صداقت", fr: "Malhonnêteté",
    "pt-BR": "Desonestidade", ar: "عدم الأمانة", de: "Unehrlichkeit",
    hy: "Անազնվություն", it: "Disonestà", el: "Ανειλικρίνεια",
  },
  "people-pleasing": {
    en: "People-pleasing", es: "Complacer a los demás", fa: "راضی نگه داشتن دیگران", fr: "Vouloir plaire à tout le monde",
    "pt-BR": "Agradar a todos", ar: "إرضاء الآخرين", de: "Es allen recht machen wollen",
    hy: "Բոլորին հաճոյանալը", it: "Compiacere gli altri", el: "Ανάγκη να ευχαριστώ τους άλλους",
  },
  jealousy: {
    en: "Jealousy", es: "Celos", fa: "حسادت در رابطه", fr: "Jalousie",
    "pt-BR": "Ciúme", ar: "الغيرة", de: "Eifersucht",
    hy: "Խանդ", it: "Gelosia", el: "Ζήλια",
  },
  pride: {
    en: "Pride", es: "Orgullo", fa: "غرور", fr: "Orgueil",
    "pt-BR": "Orgulho", ar: "الكبرياء", de: "Stolz",
    hy: "Գոռոզություն", it: "Orgoglio", el: "Υπερηφάνεια",
  },
  control: {
    en: "Trying to control", es: "Querer controlar", fa: "تلاش برای کنترل", fr: "Vouloir tout contrôler",
    "pt-BR": "Querer controlar", ar: "محاولة السيطرة", de: "Kontrollieren wollen",
    hy: "Վերահսկելու ձգտում", it: "Voler controllare", el: "Ανάγκη για έλεγχο",
  },
  procrastination: {
    en: "Procrastination", es: "Postergar", fa: "اهمال‌کاری", fr: "Procrastination",
    "pt-BR": "Procrastinação", ar: "التسويف", de: "Aufschieben",
    hy: "Հետաձգելը", it: "Procrastinazione", el: "Αναβλητικότητα",
  },
  isolation: {
    en: "Isolating", es: "Aislarme", fa: "کناره‌گیری از دیگران", fr: "M’isoler",
    "pt-BR": "Isolar-me", ar: "الانعزال", de: "Mich zurückziehen",
    hy: "Մեկուսանալը", it: "Isolarmi", el: "Απομόνωση",
  },
} as const satisfies Record<string, Record<Language, string>>;
export type ReflectionPattern = keyof typeof reflectionPatternLabels;

/** Single-choice fields. Each saved value must be one of the listed ids. */
export const reflectionChoices = {
  patternChoice: Object.keys(reflectionPatternLabels) as ReflectionPattern[],
  readiness: ["not-yet", "noticing", "open", "ready"],
  support: ["higher-power", "sponsor", "trusted-person"],
  principle: allPrinciples.map(({ id }) => id),
  focus: ["responsibility", "boundaries", "sponsor-conversation", "changing-behavior"],
  willing: ["not-yet", "becoming", "willing"],
  amendsStatus: ["listed", "discussed", "made", "living", "not-advised"],
  amendsType: ["direct", "letter", "restitution", "living"],
  shareStatus: ["preparing", "scheduled", "shared"],
  serviceType: ["meeting", "helping", "sharing", "everyday", "other"],
} as const;
export type ReflectionSingleChoiceField = keyof typeof reflectionChoices;

/** Checkbox fields. Saved as comma-separated ids so every payload value stays a string. */
export const reflectionMultiChoices = {
  lifeAreas: ["health", "relationships", "work", "money", "legal", "self-respect"],
  harmTypes: ["emotional", "financial", "physical", "trust", "neglect"],
} as const;
export type ReflectionMultiChoiceField = keyof typeof reflectionMultiChoices;
export type ReflectionChoiceField = ReflectionSingleChoiceField | ReflectionMultiChoiceField;

export function isMultiChoiceField(field: string): field is ReflectionMultiChoiceField {
  return Object.hasOwn(reflectionMultiChoices, field);
}

export const reflectionChoiceFields = {
  step1: ["lifeAreas", "principle"],
  step2: ["principle"],
  step3: ["willing", "principle"],
  step5: ["shareStatus", "principle"],
  step67: ["patternChoice", "readiness", "support", "principle"],
  step89: ["focus", "amendsStatus", "willing", "amendsType", "harmTypes", "principle"],
  step11: ["principle"],
  step12: ["serviceType", "principle"],
} as const satisfies Record<ReflectionKind, readonly ReflectionChoiceField[]>;

export const reflectionFields = {
  step1: ["attempts", "consequences", "story", "acceptance"],
  step2: ["worst", "hopeSeen", "belief", "doubts"],
  step3: ["selfWill", "turnOver", "holdingBack", "decisionAction"],
  step5: ["listener", "afraidToSay", "dontLeaveOut", "afterSharing", "listenerNoticed"],
  step67: ["pattern", "willingness", "payoff", "humility", "instead"],
  step89: ["initials", "whatIDid", "responsibility", "resentmentFirst", "boundaries", "sponsor", "afterAmends"],
  step11: ["practice", "intention", "ahead", "quietTime"],
  step12: ["serviceDone", "sharedExperience", "practicedPrinciples", "healthyLimits"],
} as const satisfies Record<ReflectionKind, readonly string[]>;

/** Principles commonly tied to each step. The journal shows them under its title. */
export const reflectionRelatedPrinciples = {
  step1: ["honesty", "acceptance", "surrender"],
  step2: ["hope", "open-mindedness"],
  step3: ["faith", "willingness", "surrender"],
  step5: ["integrity", "honesty", "courage"],
  step67: ["willingness", "humility"],
  step89: ["love", "forgiveness", "willingness", "amends", "courage"],
  step11: ["spiritual-awareness", "faith", "mindfulness"],
  step12: ["service", "love", "gratitude", "anonymity"],
} as const satisfies Record<ReflectionKind, readonly string[]>;

export type ReflectionTextField = (typeof reflectionFields)[ReflectionKind][number];
export type ReflectionField = ReflectionTextField | ReflectionChoiceField;
export type ReflectionPayload = Partial<Record<ReflectionField, string>>;
export type ReflectionEntry = { date: string; payload: ReflectionPayload };

export const reflectionSlugs: Record<ReflectionKind, string> = {
  step1: "admitting-the-problem",
  step2: "finding-hope",
  step3: "making-a-decision",
  step5: "preparing-to-share",
  step67: "working-with-recurring-patterns",
  step89: "preparing-for-amends",
  step11: "morning-reflection-habit",
  step12: "service-log",
};
/** Guide pages for every step, in the same order as the Steps 1–12 tab. */
export const stepToolSlugs: Record<StepTool, string> = {
  ...reflectionSlugs,
  step4: "step-4-personal-inventory",
  step10: "step-10-daily-inventory",
};
export const resourceSlug = "fellowship-resources";

export function isReflectionKind(value: unknown): value is ReflectionKind {
  return (reflectionKinds as readonly unknown[]).includes(value);
}

export function reflectionFieldLimit(field: ReflectionField) {
  if (field === "initials") return 32;
  if (field === "pattern") return 120;
  return 3000;
}

export function multiChoiceValues(value: string | undefined): string[] {
  return value ? value.split(",").filter(Boolean) : [];
}

function parseMultiChoice(field: ReflectionMultiChoiceField, value: unknown): string | null {
  if (typeof value !== "string") return null;
  const allowed = reflectionMultiChoices[field] as readonly string[];
  const ids = multiChoiceValues(value);
  if (!ids.every((id) => allowed.includes(id))) return null;
  return allowed.filter((id) => ids.includes(id)).join(",");
}

export function parseReflection(kind: ReflectionKind, input: unknown): ReflectionPayload | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const values = input as Record<string, unknown>;
  const payload: ReflectionPayload = {};
  for (const field of reflectionFields[kind] as readonly ReflectionTextField[]) {
    const value = values[field];
    if (value === undefined) continue;
    if (typeof value !== "string" || value.length > reflectionFieldLimit(field)) return null;
    const trimmed = value.trim();
    if (field === "practice" && trimmed && !(morningPractices as readonly string[]).includes(trimmed)) return null;
    if (trimmed) payload[field] = trimmed;
  }
  for (const field of reflectionChoiceFields[kind] as readonly ReflectionChoiceField[]) {
    const value = values[field];
    if (value === undefined || value === "") continue;
    if (isMultiChoiceField(field)) {
      const parsed = parseMultiChoice(field, value);
      if (parsed === null) return null;
      if (parsed) payload[field] = parsed;
      continue;
    }
    if (typeof value !== "string" || !(reflectionChoices[field] as readonly string[]).includes(value)) return null;
    payload[field] = value;
  }
  if (kind === "step67" && !payload.pattern && !payload.patternChoice) return null;
  if (payload.patternChoice) delete payload.pattern;
  if (kind === "step11" && !payload.intention && !payload.principle) return null;
  return Object.keys(payload).length ? payload : null;
}

function normalizePattern(value: string) {
  return value.trim().normalize("NFKC").toLowerCase().replace(/\s+/gu, " ");
}

const patternAliases = new Map(reflectionChoices.patternChoice.flatMap((id) =>
  Object.values(reflectionPatternLabels[id]).map((label) => [normalizePattern(label), id] as const)));

export function entryPattern(payload: ReflectionPayload) {
  const preset = reflectionChoices.patternChoice.find((id) => id === payload.patternChoice);
  if (preset) return { key: preset, preset, name: reflectionPatternLabels[preset].en };
  const name = payload.pattern?.trim();
  if (!name) return null;
  const normalized = normalizePattern(name);
  const matched = patternAliases.get(normalized);
  return { key: matched ?? "custom:" + normalized, preset: matched, name };
}

export function trackedPatterns(entries: readonly ReflectionEntry[]) {
  const tracked = new Map<string, NonNullable<ReturnType<typeof entryPattern>> & { count: number }>();
  for (const entry of entries) {
    const pattern = entryPattern(entry.payload);
    if (!pattern) continue;
    const existing = tracked.get(pattern.key);
    if (existing) existing.count += 1;
    else tracked.set(pattern.key, { ...pattern, count: 1 });
  }
  return [...tracked.values()].sort((a, b) => b.count - a.count);
}

export type AmendsPerson = { key: string; initials: string; latestDate: string; status?: string; firstStatus?: string; count: number };

/** Groups Steps 8 and 9 entries by initials. Each person shows the newest and first status and the newest entry date. */
export function amendsPeople(entries: readonly ReflectionEntry[]): AmendsPerson[] {
  const people = new Map<string, AmendsPerson>();
  for (const { date, payload } of [...entries].sort((a, b) => b.date.localeCompare(a.date))) {
    const initials = payload.initials?.trim();
    if (!initials) continue;
    const key = initials.normalize("NFKC").toLocaleUpperCase().replace(/[\s.]+/gu, "");
    const existing = people.get(key);
    if (existing) {
      existing.count += 1;
      existing.status ??= payload.amendsStatus;
      // Entries are read newest first, so the last status seen is the first one recorded.
      if (payload.amendsStatus) existing.firstStatus = payload.amendsStatus;
    } else {
      people.set(key, { key, initials, latestDate: date, status: payload.amendsStatus, firstStatus: payload.amendsStatus, count: 1 });
    }
  }
  return [...people.values()].sort((a, b) => a.initials.localeCompare(b.initials));
}

export type ReflectionPeriod = "all" | "30" | "90";

export function reflectionEntriesInPeriod(entries: readonly ReflectionEntry[], period: ReflectionPeriod, today: string) {
  if (period === "all") return entries;
  const first = new Date(today + "T12:00:00Z");
  first.setUTCDate(first.getUTCDate() - (Number(period) - 1));
  const from = first.toISOString().slice(0, 10);
  return entries.filter(({ date }) => from <= date && date <= today);
}

export function reflectionChoiceCounts(entries: readonly ReflectionEntry[], field: "readiness" | "support" | "principle") {
  const counts = new Map<string, number>();
  for (const { payload } of entries) {
    const choice = payload[field];
    if (choice && (reflectionChoices[field] as readonly string[]).includes(choice)) counts.set(choice, (counts.get(choice) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]);
}
