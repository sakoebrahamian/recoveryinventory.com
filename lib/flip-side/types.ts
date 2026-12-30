import type { Cast, Scene } from "../flip-side-content";

/**
 * Flip Side's larger pool: one file for each Step, in English only.
 * The game adds these to the Step's first entries in lib/flip-side-content.ts.
 *
 * To add more, put new entries at the END of a list. A device remembers which
 * entries it has shown by their place in the list, so the order must not change.
 * scripts/test-flip-side.mjs checks every entry.
 */

/** What the defect is, what it says, the principle id that answers it, and why. */
export type CardSource = readonly [defect: string, says: string, principle: string, why: string];
/** Where it happens, what happens, the defect in view, the principle id, and why. */
export type MomentSource = readonly [scene: Scene, text: string, defect: string, principle: string, why: string];
export type Because = readonly [label: string, why: string];
export type ThreeOf<T> = readonly [T, T, T];
/**
 * In `choices`, the third practices the principle. In `pull` and `answer`, the first is the one
 * the story was written for. The game shuffles all three before showing them.
 */
export type StorySource = readonly [
  title: string, scene: Scene, who: Cast, lines: ThreeOf<string>, ask: string,
  choices: ThreeOf<readonly [text: string, outcome: string]>, pull: ThreeOf<Because>, answer: ThreeOf<Because>, prompt: string,
];
/** Seven lines: a plain string, or a line that carries a defect with its name and why. Four carry one. The third reply is the right one. */
export type PassageSource = readonly [
  title: string, scene: Scene, who: Cast, setting: string,
  lines: readonly (string | readonly [text: string, defect: string, why: string])[],
  replyAsk: string, replies: ThreeOf<readonly [text: string, reply: string]>, prompt: string,
];
export type PoolSource = {
  cards: readonly CardSource[];
  moments: readonly MomentSource[];
  stories: readonly StorySource[];
  passages: readonly PassageSource[];
  /** Words for Word Garden, in capitals, separated by spaces. */
  words: string;
  table: readonly string[];
};
