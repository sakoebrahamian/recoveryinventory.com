import { step10Questions, step10QuestionSetVersion, todayIso } from "@/lib/inventory";
import { calculateStep10Analytics, calculateStep10PeriodAnalytics, type Step10AnalyticsData, type Step10AnalyticsRecord } from "@/lib/step10-analytics";
import type { ReportPeriodMode } from "@/lib/step10-report-period";
import type { Step10Data } from "./step10-inventory";

export function dateBefore(isoDate: string, days: number): string {
  const value = new Date(`${isoDate}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() - days);
  return value.toISOString().slice(0, 10);
}

export function createDemoAnalytics(draft?: Step10Data, t: (english: string, farsi: string) => string = (english) => english, from?: string, through = todayIso(), mode: ReportPeriodMode = "range"): Step10AnalyticsData {
  const offsets = Array.from({ length: 60 }, (_, index) => 59 - index);
  const records: Step10AnalyticsRecord[] = offsets.map((offset, entryIndex) => {
    const states = Object.fromEntries(step10Questions.map((principle, principleIndex) => {
      const seed = entryIndex * 7 + principleIndex * 11 + Math.floor(entryIndex / 4);
      // Deterministic examples include a dip and recovery, with no member data.
      const phase = offset < 10 ? 8 : offset < 17 ? 4 : 6;
      if (principle.id === "forgiveness") return [principle.id, offset < 15 ? "practiced" : "attention"];
      if (seed % 17 === 0) return [principle.id, "na"];
      if (principleIndex < 4) return [principle.id, seed % 9 === 0 ? "attention" : "practiced"];
      if (principleIndex >= 6 && principleIndex <= 9) return [principle.id, seed % 3 === 0 ? "practiced" : "attention"];
      return [principle.id, seed % 10 < phase ? "practiced" : "attention"];
    }));
    const date = dateBefore(todayIso(), offset);
    const reflection = entryIndex % 5 === 0;
    return { date, payload: {
      questionSetVersion: step10QuestionSetVersion,
      states,
      ...(reflection ? {
        attentionNotes: {
          ...(states.patience === "attention" ? { patience: t("I became impatient when plans changed.", "وقتی برنامه‌ها تغییر کرد بی‌صبر شدم.") } : {}),
          ...(states.acceptance === "attention" ? { acceptance: t("I worried about an outcome I could not control.", "نگران نتیجه‌ای بودم که در اختیارم نبود.") } : {}),
        },
        highlights: t("I paused before answering a difficult message and asked for help when I needed it.", "پیش از پاسخ به یک پیام دشوار مکث کردم و وقتی نیاز داشتم کمک خواستم."),
        attention: t("I became impatient when plans changed.", "وقتی برنامه‌ها تغییر کرد بی‌صبر شدم."),
        patternAction: t("I noticed I was trying to control the outcome and took a pause.", "متوجه شدم می‌خواهم نتیجه را کنترل کنم و مکث کردم."),
        familyContext: t("I listened to a family member and focused on my own response.", "به یکی از اعضای خانواده گوش دادم و بر پاسخ خودم تمرکز کردم."),
        amends: t("I can acknowledge that my tone was sharp.", "می‌توانم بپذیرم که لحنم تند بود."),
        tomorrow: t("Pause, breathe, and listen before responding.", "پیش از پاسخ دادن مکث کنم، نفس بکشم و گوش بدهم."),
        gratitude: t("A clear conversation and a quiet walk.", "یک گفت‌وگوی روشن و یک پیاده‌روی آرام."),
      } : {}),
    } };
  });
  const sampleRecords = draft && draft.date <= todayIso()
    ? [...records.filter((record) => record.date !== draft.date), { date: draft.date, payload: draft }]
    : records;
  return from ? calculateStep10PeriodAnalytics(sampleRecords, { from, through, mode }) : calculateStep10Analytics(sampleRecords, through);
}
