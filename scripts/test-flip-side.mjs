import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createServer } from "vite";

// Flip Side content checks: every Step is complete, every principle is one the site
// teaches, every picture exists, and the wording stays the site's own.
const server = await createServer({ configFile: false, appType: "custom", server: { middlewareMode: true, hmr: false, watch: null }, resolve: { alias: { "@": path.resolve(".") } } });
try {
  const content = await server.ssrLoadModule("/lib/flip-side-content.ts");
  const inventory = await server.ssrLoadModule("/lib/inventory.ts");
  const journals = await server.ssrLoadModule("/lib/reflection-journals.ts");
  const ids = new Set(inventory.allPrinciples.map(item => item.id));
  const names = new Set(inventory.allPrinciples.map(item => item.en));
  const art = name => assert.ok(fs.existsSync(`public/flip-side/${name}.webp`), `missing picture: ${name}`);
  const scenes = Object.keys(content.flipSceneAlt);
  const cast = Object.keys(content.flipCast);
  assert.equal(scenes.length, 12);
  assert.equal(cast.length, 6);
  scenes.forEach(scene => art("scene-" + scene));
  cast.forEach(who => ["calm", "troubled", "relieved"].forEach(mood => art(`char-${who}-${mood}`)));
  ["table", "journal", "welcome", "rest"].forEach(art);
  assert.equal(fs.readdirSync("public/flip-side").length, 46, "46 pictures, with no strays");

  assert.deepEqual(content.flipSteps.map(step => step.step), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  for (const step of content.flipSteps) {
    const at = `Step ${step.step}`;
    art("step-" + String(step.step).padStart(2, "0"));
    assert.ok(journals.stepTools.includes(step.journal), `${at}: journal`);
    assert.ok(step.title.trim());
    assert.ok(step.principles.length >= 2 && step.principles.every(id => ids.has(id)), `${at}: related principles`);

    assert.equal(step.cards.length, 6, `${at}: six cards`);
    assert.equal(new Set(step.cards.map(card => card.defect)).size, 6, `${at}: six different defects`);
    for (const card of step.cards) {
      assert.ok(ids.has(card.principle), `${at}: unknown principle ${card.principle}`);
      assert.ok(card.defect.trim() && card.says.trim() && card.why.trim(), `${at}: incomplete card`);
      // Two wrong choices are drawn from principles outside the Step's own list.
      assert.ok([...ids].filter(id => id !== card.principle && !step.principles.includes(id)).length >= 2);
    }

    const { story, passage } = step;
    assert.ok(scenes.includes(story.scene) && cast.includes(story.who), `${at}: story setting`);
    assert.equal(story.lines.length, 3, `${at}: story opening`);
    assert.equal(story.choices.length, 3, `${at}: three choices`);
    assert.equal(story.choices.filter(choice => choice.mood === "relieved").length, 1, `${at}: one choice practices the principle`);
    assert.ok(story.choices.every(choice => choice.text.trim() && choice.outcome.trim()));
    for (const question of [story.pull, story.answer]) {
      assert.equal(question.options.length, 3, `${at}: three answers`);
      assert.equal(new Set(question.options.map(option => option[0])).size, 3);
      assert.ok(question.options.every(option => option[0].trim() && option[1].trim()));
    }
    assert.ok(story.answer.options.every(option => names.has(option[0])), `${at}: story answers use the site's principle names`);
    assert.ok(story.answer.options[0][1].startsWith("Yes."), `${at}: the first answer is the one the story was written for`);
    assert.ok(story.prompt.endsWith("?"), `${at}: story journal prompt`);

    assert.ok(scenes.includes(passage.scene) && cast.includes(passage.who), `${at}: passage setting`);
    assert.equal(passage.lines.length, 7, `${at}: seven lines`);
    assert.equal(passage.lines.filter(line => line.defect).length, 4, `${at}: four lines carry a defect`);
    assert.ok(passage.lines.every(line => line.text.trim() && (!line.defect || line.why?.trim())), `${at}: defect lines explain themselves`);
    assert.ok(passage.intro.includes("Four of these lines"), `${at}: intro states the count`);
    assert.equal(new Set(passage.lines.map(line => line.text)).size, 7);
    assert.equal(passage.replies.length, 3);
    assert.equal(passage.replies.filter(reply => reply.right).length, 1, `${at}: one reply practices the principle`);
    assert.ok(passage.prompt.endsWith("?"), `${at}: passage journal prompt`);

    assert.ok(step.words.length >= 8, `${at}: enough words for a puzzle`);
    assert.equal(new Set(step.words).size, step.words.length, `${at}: repeated word`);
    assert.ok(step.words.every(word => /^[A-Z]{3,10}$/.test(word)), `${at}: words fit a ten-letter grid`);
    assert.equal(step.table.length, 6, `${at}: six table questions`);
  }
  assert.equal(new Set(content.flipSteps.map(step => step.story.title)).size, 12);
  assert.equal(new Set(content.flipSteps.map(step => step.passage.title)).size, 12);
  assert.equal(new Set(content.flipSteps.flatMap(step => step.table)).size, 72, "72 different table questions");

  assert.equal(content.flipSituations.length, 36);
  for (const scene of scenes) assert.equal(content.flipSituations.filter(item => item.scene === scene).length, 3, `${scene}: three everyday moments`);
  assert.ok(content.flipSituations.every(item => ids.has(item.principle) && item.text.trim() && item.defect.trim() && item.why.trim()));
  assert.equal(new Set(content.flipSituations.map(item => item.text)).size, 36);

  // The site is independent of any fellowship and writes in its own words.
  const source = fs.readFileSync("lib/flip-side-content.ts", "utf8");
  assert.doesNotMatch(source, /Alcoholics Anonymous|Narcotics Anonymous|Big Book|Basic Text/i);
  assert.doesNotMatch(source, /\b(?:beer|wine|whisk(?:e)?y|vodka|liquor|drunk|pills?|needle|cocaine|heroin)\b/i, "stories show ordinary life, never substances or using");
  assert.doesNotMatch(source, /—/, "no em dashes");
  // English only: the game must not add untranslated keys to the ten-language interface.
  for (const file of ["lib/flip-side-content.ts", "components/recovery/flip-side.tsx", "app/flip-side/page.tsx", "lib/flip-side-brand.ts"]) {
    assert.doesNotMatch(fs.readFileSync(file, "utf8"), /\bt\(\s*["'`]/, `${file}: game text is plain English, not t()`);
  }
  assert.equal(content.flipSideTagline, "Practice and learn while you play Flip Side.");
  assert.equal(content.flipSideMotto, "Every defect has a flip side.");
  // Public pages import the name lines from the small brand file, never the whole game.
  for (const file of ["components/recovery/home-page.tsx", "app/flip-side/page.tsx"]) {
    const page = fs.readFileSync(file, "utf8");
    assert.match(page, /flipSideMotto/, `${file}: shows the motto`);
    assert.doesNotMatch(page, /flip-side-content/, `${file}: must not load the game's content`);
  }
  // The free sample is Step 1 only, and it tells visitors what members get in true numbers.
  const game = fs.readFileSync("components/recovery/flip-side.tsx", "utf8");
  assert.match(game, /flipSteps\[demo \? 0 : stepIndex\]/, "the sample plays Step 1 only");
  assert.match(game, /Steps 2 to 12 open with a paid membership\./);
  assert.match(game, /all 72 cards, 36 everyday moments/);
  assert.equal(content.flipSteps.flatMap(step => step.cards).length, 72);
  assert.ok(content.flipSteps[0].table.length >= 3 && content.flipSteps[0].words.length >= 5, "Step 1 has enough for the sample");

  // The free demo's step journals open with fictional sample entries that are valid and never saved.
  const demo = await server.ssrLoadModule("/lib/reflection-demo.ts");
  const summary = await server.ssrLoadModule("/lib/then-and-now.ts");
  for (const kind of journals.reflectionKinds) {
    const entries = demo.demoReflectionEntries(kind, "en", "2026-12-23");
    assert.ok(entries.length >= 2, `${kind}: at least two sample entries`);
    assert.equal(entries[0].date, "2026-12-23", `${kind}: the newest sample is dated today`);
    assert.equal(new Set(entries.map(entry => entry.date)).size, entries.length, `${kind}: one sample per day`);
    for (const entry of entries) assert.deepEqual(journals.parseReflection(kind, entry.payload), entry.payload, `${kind}: sample entry is a valid entry`);
    assert.ok(Object.values(entries[0].payload).some(value => value.length > 40), `${kind}: today's sample carries the written example`);
    assert.ok(summary.thenAndNow(kind, entries, "2026-12-23").count > 1, `${kind}: Then and now has something to compare`);
  }
  const journal = fs.readFileSync("components/recovery/reflection-journal.tsx", "utf8");
  assert.match(journal, /if \(demo\) return;\s+const controller/, "the demo journal never reads from an account");
  assert.match(journal, /if \(demo\) \{[\s\S]*?setStatus\("demo"\);\s+return;\s+\}\s+setSaving\(true\)/, "the demo journal never saves to an account");
  console.log("Flip Side checks passed: 12 Steps, 72 cards, 12 stories, 12 passages, 36 everyday moments, 72 table questions, 46 pictures.");
} finally {
  await server.close();
}
