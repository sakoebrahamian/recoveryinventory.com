import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const server = await createServer({ configFile: false, appType: "custom", server: { middlewareMode: true, hmr: false, watch: null }, resolve: { alias: { "@": path.resolve(".") } } });
try {
  const [period, model, detail, reports, translations, inventory] = await Promise.all([
    "/lib/step10-report-period.ts", "/lib/step10-analytics.ts", "/lib/step10-detail.ts", "/lib/step10-report.ts", "/lib/translations-es.ts", "/lib/inventory.ts",
  ].map((file) => server.ssrLoadModule(file)));
  const checkPrevious = (bounds, expected) => assert.deepEqual(period.comparisonReportBounds(bounds), { ...bounds, ...expected });
  checkPrevious({ mode: "month", from: "2026-10-01", through: "2026-10-19" }, { from: "2026-09-01", through: "2026-09-19" });
  checkPrevious({ mode: "month", from: "2026-10-01", through: "2026-10-31" }, { from: "2026-09-01", through: "2026-09-30" });
  checkPrevious({ mode: "month", from: "2024-02-01", through: "2024-02-29" }, { from: "2024-01-01", through: "2024-01-31" });
  checkPrevious({ mode: "week", from: "2026-10-19", through: "2026-10-21" }, { from: "2026-10-12", through: "2026-10-14" });
  checkPrevious({ mode: "year", from: "2024-01-01", through: "2024-02-29" }, { from: "2023-01-01", through: "2023-02-28" });
  checkPrevious({ mode: "range", from: "2026-11-01", through: "2026-11-03" }, { from: "2026-10-29", through: "2026-10-31" });
  checkPrevious({ mode: "day", from: "2026-01-01", through: "2026-01-01" }, { from: "2025-12-31", through: "2025-12-31" });
  assert.equal(period.reportBounds({ mode: "range", from: "2026-10-20", through: "2026-10-19" }, "2026-10-19", "2026-10-19"), null);
  // Inclusive rolling ranges use calendar dates, even across a year, leap day, or clock change.
  for (const [today, count, expectedFrom] of [
    ["2027-01-02", 7, "2026-12-27"], ["2024-03-05", 14, "2024-02-21"],
    ["2026-11-02", 14, "2026-10-20"], ["2026-03-10", 30, "2026-02-09"],
  ]) {
    const result = period.lastCalendarDays(today, count);
    assert.deepEqual(result, { mode: "range", from: expectedFrom, through: today });
    assert.deepEqual(period.reportBounds(result, "2020-01-01", today), result);
  }
  const make = (date, states, extra = {}) => ({ date, payload: { questionSetVersion: inventory.step10QuestionSetVersion, states, ...extra } });
  const records = [
    make("2026-09-01", { honesty: "practiced", patience: "attention" }, { gratitude: "PREVIOUS_PRIVATE_WORDS" }),
    make("2026-09-20", { honesty: "attention" }),
    make("2026-10-01", { honesty: "practiced", "honesty-motives": "attention", patience: "na" }, { gratitude: "INCLUDE_THIS_NOTE", tomorrow: "DO_NOT_INCLUDE_THIS_NOTE", attentionNotes: { "honesty-motives": "PRIVATE_QUESTION_NOTE" } }),
    { date: "2026-10-05", payload: { states: { honesty: "attention" }, gratitude: "OLDER_INVENTORY_NOTE" } },
    make("2026-10-20", { honesty: "practiced" }, { gratitude: "FUTURE_PRIVATE_WORDS" }),
  ];
  const snapshot = JSON.stringify(records);
  const bounds = { mode: "month", from: "2026-10-01", through: "2026-10-19" };
  const analytics = model.calculateStep10PeriodAnalytics(records, bounds);
  assert.equal(JSON.stringify(records), snapshot, "reading analytics must not mutate saved entries");
  assert.equal(analytics.totalEntries, 2);
  assert.equal(analytics.comparison.totalEntries, 1, "previous partial month must exclude later September entries");
  assert.equal(analytics.comparison.practiceRate, 50);
  assert.deepEqual(analytics.days.map((day) => day.date), ["2026-10-01", "2026-10-05"]);
  assert.equal(analytics.practiceRate, 33);
  assert.equal(analytics.totalNA, 1);
  assert.ok(analytics.weekly.every((week) => week.start >= bounds.from && week.end <= bounds.through));
  assert.equal(detail.answerForDay(analytics.days[1], "honesty-motives"), "not-included");
  assert.deepEqual(detail.countQuestionDays(analytics.days, ["honesty-motives"]), { practiced: 0, attention: 1, na: 0, unanswered: 0, answered: 1, rate: 0 });
  assert.deepEqual(detail.countQuestionDays(analytics.days, ["patience"]), { practiced: 0, attention: 0, na: 1, unanswered: 1, answered: 0, rate: null });
  const empty = model.calculateStep10PeriodAnalytics(records, { mode: "range", from: "2026-10-10", through: "2026-10-12" });
  assert.equal(empty.totalEntries, 0);
  assert.equal(empty.days.length, 0);
  const weeks = detail.step10Trends(analytics.days, bounds, ["honesty-motives"], "week");
  assert.equal(weeks.reduce((sum, row) => sum + row.attention, 0), 1);
  assert.equal(weeks.reduce((sum, row) => sum + row.unanswered, 0), 0);
  assert.ok(weeks.some((row) => row.savedDays === 0 && row.rate === null), "missing days must not become negative or zero-percent answers");
  assert.ok(detail.reflectionEntries(analytics).every((row) => !/PREVIOUS|FUTURE/.test(row.text)));
  for (const language of ["en", "es", "fa"]) {
    const t = (en, fa) => language === "fa" ? fa : language === "es" ? translations.spanishTranslations[en] ?? en : en;
    const noWriting = reports.formatStep10FocusedReport(analytics, bounds, ["honesty"], [], language, t);
    assert.ok(!/INCLUDE_THIS_NOTE|DO_NOT_INCLUDE_THIS_NOTE|PRIVATE_QUESTION_NOTE|OLDER_INVENTORY_NOTE/.test(noWriting));
    const selected = reports.formatStep10FocusedReport(analytics, bounds, ["honesty"], ["2026-10-01:gratitude"], language, t);
    assert.ok(selected.includes("INCLUDE_THIS_NOTE"));
    assert.ok(!/DO_NOT_INCLUDE_THIS_NOTE|PRIVATE_QUESTION_NOTE|OLDER_INVENTORY_NOTE|PREVIOUS_PRIVATE_WORDS|FUTURE_PRIVATE_WORDS/.test(selected));
    assert.ok(selected.includes(t("Didn’t come up today", "امروز پیش نیامد")));
    assert.ok(!selected.includes("N/A"));
    const normal = reports.formatStep10ReportAnalytics(analytics, bounds, language, t);
    assert.ok(normal.includes(t("Previous period", "بازه پیشین")));
    assert.ok(normal.includes("33%"));
  }
  const missing = new Set();
  const scan = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) { scan(file); continue; }
      if (!/\.tsx?$/.test(file) || file.endsWith("translations-es.ts")) continue;
      const source = fs.readFileSync(file, "utf8");
      assert.ok(!/\bN\/A\b|کاربرد ندارد|No aplica/.test(source), `old response label remains in ${file}`);
      const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
      const walk = (node) => {
        if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "t" && ts.isStringLiteral(node.arguments[0]) && !translations.spanishTranslations[node.arguments[0].text]) missing.add(node.arguments[0].text);
        ts.forEachChild(node, walk);
      };
      walk(tree);
    }
  };
  ["app", "components/recovery", "lib"].forEach(scan);
  assert.deepEqual([...missing], [], "every literal interface string must have a Spanish translation");
  assert.ok(Object.values(translations.spanishTranslations).every((value) => !value.includes("Didn’t come up today")), "Spanish explanations must use the Spanish response label");
  const [{ LanguageProvider }, { AnalyticsFeatureGuide }, { Step10AnalyticsDetail, Step10PeriodComparison }] = await Promise.all([
    server.ssrLoadModule("/components/recovery/language-provider.tsx"),
    server.ssrLoadModule("/components/recovery/analytics-feature-guide.tsx"),
    server.ssrLoadModule("/components/recovery/step10-analytics-detail.tsx"),
  ]);
  for (const [language, expected] of [["en", "Didn’t come up today"], ["es", "No se presentó hoy"], ["fa", "امروز پیش نیامد"]]) {
    const html = renderToStaticMarkup(React.createElement(LanguageProvider, null, React.createElement(AnalyticsFeatureGuide, { language })));
    assert.ok(html.includes(expected));
    assert.ok(html.includes(`lang="${language}"`));
    assert.equal((html.match(/<article>/g) ?? []).length, 6);
  }
  const memberHtml = renderToStaticMarkup(React.createElement(LanguageProvider, null,
    React.createElement(Step10PeriodComparison, { analytics, bounds }),
    React.createElement(Step10AnalyticsDetail, { analytics, bounds })));
  assert.ok(memberHtml.includes("Recorded-day calendar"));
  assert.ok(memberHtml.includes("Your reflection history"));
  assert.ok(memberHtml.includes("INCLUDE_THIS_NOTE"));
  assert.ok(!memberHtml.includes("PREVIOUS_PRIVATE_WORDS"));
  const { Step10ChartPreview } = await server.ssrLoadModule("/components/recovery/step10-report-chart.tsx");
  for (const open of [false, true]) {
    const preview = renderToStaticMarkup(React.createElement(LanguageProvider, null,
      React.createElement(Step10ChartPreview, { analytics, bounds, open, onOpenChange() {} })));
    assert.match(preview, /<details [^>]*><summary [^>]*>/);
    assert.match(preview, /class="disclosure-closed">Preview inventory chart<\/span>/);
    assert.match(preview, /class="disclosure-open">Hide inventory chart<\/span>/);
    assert.equal((preview.match(/<svg /g) ?? []).length, 2, "one chart icon and one expansion arrow");
    assert.equal(preview.includes('class="step10-report-chart"'), open, "only render chart data on expansion");
    assert.equal(preview.includes("<button"), false, "a native summary needs no nested button");
  }
  const { PracticeComparisons } = await server.ssrLoadModule("/components/recovery/practice-comparisons.tsx");
  const familyRecords = Array.from({ length: 7 }, (_, index) => make(
    "2026-10-0" + (index + 1), { honesty: "practiced", patience: index < 3 ? "attention" : "practiced", gratitude: "na" },
    { familyContext: index < 3 ? "PRIVATE_FAMILY_REFLECTION" : index === 3 ? "  " : "", highlights: "PRIVATE_WRITING" },
  ));
  const comparison = (records, from = "2026-10-01", through = "2026-10-06") => {
    const { days } = model.calculateStep10PeriodAnalytics(records, { mode: "range", from, through });
    return renderToStaticMarkup(React.createElement(LanguageProvider, null, React.createElement(PracticeComparisons, { days })));
  };
  for (const small of [
    comparison(familyRecords, "2026-10-02", "2026-10-07"), // 2 completed and 4 blank
    comparison(familyRecords, "2026-10-01", "2026-10-05"), // 3 completed and 2 blank
    comparison([...familyRecords.slice(1), familyRecords[1]], "2026-10-02", "2026-10-07"), // duplicate date
    comparison(familyRecords.slice(0, 3)), comparison(familyRecords.slice(3)),
  ]) {
    assert.match(small, /weekday-strip/);
    assert.doesNotMatch(small, /family-comparison|family-bars|family reflection|Family Circumstances/);
  }
  const enough = comparison(familyRecords);
  assert.match(enough, /Days you completed the family reflection/);
  assert.match(enough, /Days you left the family reflection blank/);
  assert.match(enough, /50%.*3\/6.*100%.*6\/6/);
  assert.doesNotMatch(enough, /PRIVATE_|With a family note|Without a family note/);
  assert.match(comparison(familyRecords, "2026-10-01", "2026-10-07"), /family-comparison/);
  const unscored = comparison(familyRecords.map(row => ({ ...row, payload: { ...row.payload, states: { honesty: "na" } } })));
  assert.match(unscored, /family-bars.*—.*0\/0/);
  const patterns = await server.ssrLoadModule("/lib/step10-patterns.ts");
  const patternModule = await server.ssrLoadModule("/components/recovery/step10-pattern-visual.tsx");
  const thirtyDays = Array.from({ length: 30 }, (_, index) => make(new Date(Date.UTC(2026, 8, 20 + index)).toISOString().slice(0, 10), {
    honesty: "practiced", "honesty-motives": "attention", patience: "practiced", acceptance: "attention", kindness: "na",
  })).filter((_, index) => index !== 12);
  const thirtyBounds = { mode: "range", from: "2026-09-20", through: "2026-10-19" };
  const thirtyAnalytics = model.calculateStep10PeriodAnalytics(thirtyDays, thirtyBounds);
  const visual = patterns.buildStep10Patterns(thirtyAnalytics, thirtyBounds);
  assert.equal(visual.interval, "day");
  assert.equal(visual.buckets.length, 30, "a 30-day visual must include all 30 calendar days");
  assert.equal(visual.rows.find((row) => row.id === "honesty").cells[0].tone, "mixed", "main and follow-up answers must both be represented");
  assert.equal(visual.rows.find((row) => row.id === "patience").cells[0].tone, "practiced");
  assert.equal(visual.rows.find((row) => row.id === "acceptance").cells[0].tone, "attention");
  assert.equal(visual.rows.find((row) => row.id === "kindness").cells[0].tone, "na");
  assert.equal(visual.rows[0].cells[12].tone, "no-entry", "a missing day must never become Needs attention");
  assert.equal(visual.rows.find((row) => row.id === "hope").cells[0].tone, "unanswered");
  assert.ok(visual.strengths.some((row) => row.id === "patience"));
  assert.ok(!visual.strengths.some((row) => row.id === "kindness"));
  assert.ok(visual.focus.some((row) => row.id === "acceptance"));
  assert.ok(!visual.focus.some((row) => row.id === "kindness"));
  assert.equal(patterns.buildStep10Patterns(analytics, bounds).strengths.length, 0, "two saved days cannot establish a repeated pattern");
  const calendarRecords = Array.from({ length: 29 }, (_, index) => {
    const date = new Date(Date.UTC(2026, 8, 20 + index)).toISOString().slice(0, 10);
    return make(date, { willingness: ["2026-10-02", "2026-10-03", "2026-10-07"].includes(date) ? "na" : "practiced", "willingness-accepting-help": "na" });
  });
  const calendarAnalytics = model.calculateStep10PeriodAnalytics(calendarRecords, thirtyBounds);
  const calendarPattern = patterns.buildStep10Patterns(calendarAnalytics, thirtyBounds).rows.find((row) => row.id === "willingness");
  for (const date of ["2026-10-02", "2026-10-03", "2026-10-07"]) {
    const cell = calendarPattern.cells.find((cell) => cell.from === date);
    assert.ok(calendarAnalytics.days.some((day) => day.date === date), "a calendar marker confirms a saved inventory");
    assert.equal(cell.savedDays, 1, "not encountered must retain its saved-inventory status");
    assert.equal(cell.tone, "na");
    assert.equal(cell.na, 2);
    assert.equal(cell.unanswered, 0);
  }
  assert.equal(calendarPattern.cells.at(-1).tone, "no-entry", "an unfinished today remains separate from saved not-encountered answers");
  const dayStates = Object.fromEntries(inventory.step10Questions.map(({ id }) => [id, "practiced"]));
  for (const index of [4, 5, 7, 8, 14, 15, 18, 19, 20, 24, 25, 26, 27, 36]) dayStates[inventory.step10Questions[index].id] = "na";
  dayStates.patience = "attention";
  const exampleBounds = { mode: "day", from: "2026-10-03", through: "2026-10-03" };
  const exampleAnalytics = model.calculateStep10PeriodAnalytics([make(exampleBounds.from, dayStates)], exampleBounds);
  const exampleRows = patterns.buildStep10Patterns(exampleAnalytics, exampleBounds).rows;
  const wholeInventory = detail.countQuestionDays(exampleAnalytics.days, inventory.step10Questions.map(({ id }) => id));
  assert.deepEqual([wholeInventory.practiced, wholeInventory.attention, wholeInventory.na, wholeInventory.unanswered], [24, 1, 14, 0]);
  const willingness = exampleRows.find(({ id }) => id === "willingness").cells[0];
  assert.deepEqual([willingness.practiced, willingness.attention, willingness.na, willingness.unanswered], [0, 0, 2, 0], "principle totals must stay separate from whole-inventory totals");
  assert.equal(exampleRows.find(({ id }) => id === "honesty").cells[0].practiced, 2);
  assert.equal(exampleRows.find(({ id }) => id === "patience").cells[0].tone, "mixed");
  for (const kind of ["practiced", "attention", "na", "unanswered"]) {
    assert.equal(exampleRows.reduce((sum, row) => sum + row.cells[0][kind], 0), wholeInventory[kind], "every question answer must appear once across principle rows");
  }
  const yearVisual = patterns.buildStep10Patterns(thirtyAnalytics, { mode: "year", from: "2026-01-01", through: "2026-12-31" });
  assert.equal(yearVisual.interval, "week");
  assert.ok(yearVisual.buckets.length <= 54);
  const longer = patterns.buildStep10Patterns(thirtyAnalytics, { mode: "range", from: "2025-01-01", through: "2026-12-31" });
  assert.equal(longer.interval, "month");
  assert.equal(longer.buckets.length, 24);
  const graphicHtml = renderToStaticMarkup(React.createElement(LanguageProvider, null, React.createElement(patternModule.Step10PatternVisual, { analytics: thirtyAnalytics, bounds: thirtyBounds, print: true })));
  assert.ok(graphicHtml.includes("Consistent practice"));
  assert.equal((graphicHtml.match(/<span class="pattern-square pattern-tone-/g) ?? []).length, 24 * 30, "print map must include all principles and dates");
  assert.ok(graphicHtml.includes("Mixed Practiced and Needs attention"));
  console.log("Detailed analytics checks passed: calendar comparisons, partial and leap periods, scoped history, older questions, missing data, selected-note privacy, localized reports, and complete Spanish interface coverage.");
} finally { await server.close(); }
