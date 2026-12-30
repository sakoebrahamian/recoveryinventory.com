import { allPrinciples } from "../inventory";
import { flipSituations, flipSteps, type FlipCard, type FlipStep, type Passage, type Situation, type Story } from "../flip-side-content";
import type { Because, PassageSource, PoolSource, StorySource, ThreeOf } from "./types";

/** Everything one Step can deal. The Step's first entries come first, so their places never move. */
export type FlipPool = {
  cards: readonly FlipCard[]; moments: readonly Situation[]; stories: readonly Story[];
  passages: readonly Passage[]; words: readonly string[]; table: readonly string[];
};

const names = new Map(allPrinciples.map(principle => [principle.id, principle.en]));
const nameOf = (id: string) => names.get(id) ?? id;

function story([title, scene, who, lines, ask, choices, pull, answer, prompt]: StorySource): Story {
  const name = who.charAt(0).toUpperCase() + who.slice(1);
  const options = (items: ThreeOf<Because>, label: (value: string) => string) => {
    const meant = label(items[0][0]).toLowerCase();
    return items.map(([value, why], index) => [label(value), index ? `${why} This story was written with ${meant} in mind.` : `Yes. ${why}`] as const);
  };
  return {
    title, scene, who, lines, ask, prompt,
    choices: choices.map(([text, outcome], index) => ({ text, outcome, mood: index === 2 ? "relieved" : "troubled" })),
    pull: { ask: `What was pulling at ${name}?`, options: options(pull, value => value) },
    answer: { ask: "Which principle answers it?", options: options(answer, nameOf) },
  };
}
function passage([title, scene, who, setting, lines, replyAsk, replies, prompt]: PassageSource): Passage {
  return {
    title, scene, who, replyAsk, prompt,
    intro: `${setting} Four of these lines carry a character defect. Tap the lines where you see one.`,
    lines: lines.map(line => typeof line === "string" ? { text: line } : { text: line[0], defect: line[1], why: line[2] }),
    replies: replies.map(([text, reply], index) => index === 2 ? { text, reply, right: true } : { text, reply }),
  };
}

/** The Step's own first entries. The free sample uses only these, and so does a member whose larger pool cannot load. */
export function firstPool(step: FlipStep): FlipPool {
  return { cards: step.cards, moments: flipSituations, stories: [step.story], passages: [step.passage], words: step.words, table: step.table };
}
export function fullPool(step: FlipStep, source: PoolSource): FlipPool {
  return {
    cards: [...step.cards, ...source.cards.map(([defect, says, principle, why]) => ({ defect, says, principle, why }))],
    // The 36 moments that suit any Step are shared out, three to each.
    moments: [...flipSituations.filter((_, index) => index % flipSteps.length === step.step - 1), ...source.moments.map(([scene, text, defect, principle, why]) => ({ scene, text, defect, principle, why }))],
    stories: [step.story, ...source.stories.map(story)],
    passages: [step.passage, ...source.passages.map(passage)],
    words: [...step.words, ...source.words.split(" ").filter(word => !step.words.includes(word))],
    table: [...step.table, ...source.table],
  };
}

// Each Step's words load when a member opens that Step, so the game stays quick to start.
const sources: Record<number, () => Promise<{ default: PoolSource }>> = {
  1: () => import("./step-01"), 2: () => import("./step-02"), 3: () => import("./step-03"), 4: () => import("./step-04"),
  5: () => import("./step-05"), 6: () => import("./step-06"), 7: () => import("./step-07"), 8: () => import("./step-08"),
  9: () => import("./step-09"), 10: () => import("./step-10"), 11: () => import("./step-11"), 12: () => import("./step-12"),
};
const loaded = new Map<number, Promise<FlipPool>>();
export function loadPool(step: FlipStep): Promise<FlipPool> {
  const ready = loaded.get(step.step);
  if (ready) return ready;
  const pool = sources[step.step]().then(module => fullPool(step, module.default));
  loaded.set(step.step, pool);
  // A lost connection should not lock the Step for the rest of the visit.
  pool.catch(() => loaded.delete(step.step));
  return pool;
}
