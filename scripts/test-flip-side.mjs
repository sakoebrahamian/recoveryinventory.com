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

  // The larger pool: at least 100 scenarios on every Step, and every one complete.
  const { fullPool, firstPool, loadPool } = await server.ssrLoadModule("/lib/flip-side/pool.ts");
  const { deal } = await server.ssrLoadModule("/lib/flip-side/deal.ts");
  const poolFiles = content.flipSteps.map(step => `lib/flip-side/step-${String(step.step).padStart(2, "0")}.ts`);
  const everything = { cards: [], moments: [], stories: [], passages: [], table: [] };
  const filled = (value, at) => assert.ok(typeof value === "string" && value.trim() && value === value.trim(), `${at}: empty or untrimmed text`);
  let scenarios = 0;
  for (const [index, step] of content.flipSteps.entries()) {
    const at = `Step ${step.step} pool`;
    const { default: raw } = await server.ssrLoadModule("/" + poolFiles[index]);
    const pool = fullPool(step, raw);
    assert.deepEqual(await loadPool(step), pool, `${at}: the game loads this Step's own file`);
    // A device remembers places in these lists, so the first entries must stay first.
    assert.deepEqual(pool.cards.slice(0, 6), step.cards, `${at}: first cards stay first`);
    assert.equal(pool.stories[0], step.story);
    assert.equal(pool.passages[0], step.passage);
    const count = pool.cards.length + pool.moments.length + pool.stories.length + pool.passages.length + pool.table.length;
    assert.ok(count >= 100, `${at}: ${count} scenarios, and the game promises more than 100`);
    scenarios += count;
    assert.deepEqual([pool.cards.length, pool.moments.length, pool.stories.length, pool.passages.length, pool.table.length], [30, 33, 10, 10, 20], `${at}: cards, moments, stories, passages, table questions`);
    for (const card of pool.cards) {
      Object.values(card).forEach(value => filled(value, at));
      assert.ok(ids.has(card.principle), `${at}: unknown principle ${card.principle}`);
      assert.match(card.says, /^“.+/, `${at}: ${card.defect} speaks in quotation marks`);
    }
    for (const moment of pool.moments) {
      Object.values(moment).forEach(value => filled(value, at));
      assert.ok(ids.has(moment.principle) && scenes.includes(moment.scene), `${at}: ${moment.text}`);
    }
    for (const story of pool.stories) {
      const here = `${at}, “${story.title}”`;
      assert.ok(scenes.includes(story.scene) && cast.includes(story.who), here);
      [story.title, story.ask, story.prompt, ...story.lines].forEach(value => filled(value, here));
      assert.equal(story.lines.length, 3, here);
      assert.equal(story.choices.length, 3, here);
      assert.equal(story.choices.filter(choice => choice.mood === "relieved").length, 1, here);
      story.choices.forEach(choice => { filled(choice.text, here); filled(choice.outcome, here); });
      for (const question of [story.pull, story.answer]) {
        assert.equal(new Set(question.options.map(option => option[0])).size, 3, here);
        question.options.flat().forEach(value => filled(value, here));
        assert.ok(question.options[0][1].startsWith("Yes."), here);
      }
      assert.ok(story.answer.options.every(option => names.has(option[0])), `${here}: answers use the site's principle names`);
      assert.ok(story.prompt.endsWith("?"), `${here}: journal prompt`);
    }
    for (const passage of pool.passages) {
      const here = `${at}, “${passage.title}”`;
      assert.ok(scenes.includes(passage.scene) && cast.includes(passage.who), here);
      assert.equal(passage.lines.length, 7, `${here}: seven lines`);
      assert.equal(passage.lines.filter(line => line.defect).length, 4, `${here}: four lines carry a defect`);
      assert.equal(new Set(passage.lines.map(line => line.text)).size, 7, here);
      passage.lines.forEach(line => { filled(line.text, here); if (line.defect) filled(line.why, here); });
      assert.equal(passage.replies.length, 3, here);
      assert.equal(passage.replies.filter(reply => reply.right).length, 1, here);
      assert.ok(passage.replies.find(reply => reply.right).reply.startsWith("Yes."), `${here}: the right reply says so`);
      assert.ok(passage.intro.includes("Four of these lines"), here);
      assert.ok(passage.prompt.endsWith("?"), `${here}: journal prompt`);
    }
    assert.equal(new Set(pool.words).size, pool.words.length, `${at}: repeated word`);
    assert.ok(pool.words.length >= 32 && pool.words.every(word => /^[A-Z]{3,10}$/.test(word)), `${at}: ${pool.words.length} words that fit the grid: ${pool.words.filter(word => !/^[A-Z]{3,10}$/.test(word))}`);
    pool.table.forEach(question => { filled(question, at); assert.ok(/[?.”]$/.test(question), `${at}: ${question}`); });
    // With no connection, the Step's first entries still give every stop enough to play.
    const first = firstPool(step);
    assert.ok(first.cards.length >= 3 && first.moments.length >= 3 && first.stories.length && first.passages.length && first.words.length >= 8);
    everything.cards.push(...pool.cards.map(card => card.says));
    everything.moments.push(...pool.moments.map(moment => moment.text));
    everything.stories.push(...pool.stories.map(story => story.title));
    everything.passages.push(...pool.passages.map(passage => passage.title));
    everything.table.push(...pool.table);
  }
  assert.ok(scenarios > 1200, "the game promises more than 1,200 scenarios");
  for (const [kind, texts] of Object.entries(everything)) {
    const repeated = texts.filter((text, index) => texts.indexOf(text) !== index);
    assert.deepEqual(repeated, [], `${kind}: the same one appears twice in the game`);
  }

  // Dealing: a player sees the whole pool before anything repeats, and then gets a different deal.
  for (let trial = 0; trial < 200; trial++) for (const [total, count] of [[30, 3], [33, 3], [10, 1], [40, 8], [37, 8]]) {
    let seen = [];
    const shown = new Set();
    let last = [];
    for (let round = 0; round < Math.floor(total / count); round++) {
      const next = deal(total, count, seen);
      assert.equal(new Set(next.picks).size, count);
      for (const pick of next.picks) { assert.ok(!shown.has(pick), `${total}/${count}: ${pick} repeated early`); shown.add(pick); }
      ({ seen, picks: last } = next);
    }
    const again = deal(total, count, seen);
    if (total % count === 0) assert.ok(again.picks.every(pick => !last.includes(pick)), "a new round never opens with the last deal");
  }
  assert.equal(new Set(Array.from({ length: 300 }, () => deal(30, 3, []).picks.join())).size > 250, true, "deals are random");
  assert.deepEqual(deal(5, 3, ["x", 99, -1, 1.5, null]).picks.length, 3, "damaged marks are ignored");
  for (let trial = 0; trial < 100; trial++) assert.equal(new Set(deal(33, 3, [], index => String(index % 11)).picks.map(index => index % 11)).size, 3, "three moments come from three places");

  // The site is independent of any fellowship and writes in its own words.
  const source = ["lib/flip-side-content.ts", ...poolFiles].map(file => fs.readFileSync(file, "utf8")).join("\n");
  assert.doesNotMatch(source, /Alcoholics Anonymous|Narcotics Anonymous|Big Book|Basic Text/i);
  assert.doesNotMatch(source, /\b(?:beer|wine|whisk(?:e)?y|vodka|liquor|drunk|pills?|needle|cocaine|heroin)\b/i, "stories show ordinary life, never substances or using");
  assert.doesNotMatch(source, /—/, "no em dashes");
  // English only: the game must not add untranslated keys to the ten-language interface.
  for (const file of ["lib/flip-side-content.ts", ...poolFiles, "components/recovery/flip-side.tsx", "app/flip-side/page.tsx", "lib/flip-side-brand.ts"]) {
    assert.doesNotMatch(fs.readFileSync(file, "utf8"), /\bt\(\s*["'`]/, `${file}: game text is plain English, not t()`);
  }
  assert.equal(content.flipSideTagline, "Practice and learn while you play Flip Side.");
  assert.equal(content.flipSideMotto, "Every defect has a flip side.");
  // Public pages import the name lines from the small brand file, never the whole game.
  for (const file of ["components/recovery/home-page.tsx", "app/flip-side/page.tsx"]) {
    const page = fs.readFileSync(file, "utf8");
    assert.match(page, /flipSideMotto/, `${file}: shows the motto`);
    assert.doesNotMatch(page, /flip-side-content|lib\/flip-side\//, `${file}: must not load the game's content`);
  }
  // The free sample is Step 1 only, and it tells visitors what members get in true numbers.
  const game = fs.readFileSync("components/recovery/flip-side.tsx", "utf8");
  assert.match(game, /flipSteps\[demo \? 0 : stepIndex\]/, "the sample plays Step 1 only");
  assert.match(game, /Steps 2 to 12 open with a paid membership\./);
  assert.match(game, /more than 100 scenarios on each one and more than 1,200 in all/);
  assert.match(game, /a deck of 30/);
  assert.match(game, /if \(!demo\) try \{ pool = await loadPool\(step\)/, "the sample never loads the members' pool");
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
  console.log(`Flip Side checks passed: 12 Steps, ${scenarios} scenarios (${everything.cards.length} cards, ${everything.moments.length} everyday moments, ${everything.stories.length} stories, ${everything.passages.length} passages, ${everything.table.length} table questions), 46 pictures.`);
} finally {
  await server.close();
}
