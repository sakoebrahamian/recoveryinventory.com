"use client";
/* eslint-disable @next/next/no-img-element -- the game's art is small, pre-sized WebP in /public/flip-side */

import * as React from "react";
import { ArrowLeft, BookOpen, Check, Copy, Grid3x3, Layers, LockKeyhole, MapPin, Search, Users } from "lucide-react";
import { allPrinciples } from "@/lib/inventory";
import type { StepTool } from "@/lib/reflection-journals";
import {
  flipCast, flipClosingPrompts, flipSceneAlt, flipSideMotto, flipSideMottoMore, flipSideTagline, flipSituations, flipSteps,
  type FlipCard, type FlipStep, type Mood, type Passage, type Question, type Scene, type Situation, type Story,
} from "@/lib/flip-side-content";
import { deal, shuffle } from "@/lib/flip-side/deal";
import { firstPool, loadPool, type FlipPool } from "@/lib/flip-side/pool";
import { useLanguage } from "./language-provider";

/**
 * Flip Side, the practice game. English only; every word comes from lib/flip-side-content.ts and lib/flip-side/.
 * It has no timer and no score, saves nothing to the account, and ends every stop at the journal.
 * Members are dealt scenarios at random from a pool of more than 100 on each Step, and nothing repeats
 * until that person has seen the whole pool on this device. "Visited" marks and the places already
 * dealt are a per-device convenience kept in this browser.
 *
 * The free sample ("demo") is Step 1 only, with a shorter visit to each stop: three cards, the
 * Step's story and passage, two fixed everyday moments, a five-word puzzle and three table cards.
 */

type StopKey = "cards" | "story" | "spot" | "scenes" | "words" | "table";
type Draw = { title: string; says?: string; scene?: Scene; defect: string; principle: string; why: string; options: string[] };
type Puzzle = { size: number; letters: string[]; words: string[] };
type Visited = Record<string, StopKey[]>;
/** Which places in each pool this device has shown, by Step and kind: { "7:cards": [0, 4, 9] }. */
type Seen = Record<string, number[]>;
type TableCard = { text: string; place: number | null };
type View =
  | { kind: "home" }
  | { kind: "cards"; deck: Draw[]; run: number }
  | { kind: "scenes"; deck: Draw[]; run: number }
  | { kind: "story"; story: Story; run: number }
  | { kind: "spot"; passage: Passage; run: number }
  | { kind: "words"; puzzle: Puzzle; run: number }
  | { kind: "table"; deck: TableCard[]; run: number }
  | { kind: "close"; stop: StopKey; prompt: string };

const principleNames = new Map(allPrinciples.map(principle => [principle.id, principle.en]));
const principleIds = allPrinciples.map(principle => principle.id);
const nameOf = (id: string) => principleNames.get(id) ?? id;
const art = (name: string) => "/flip-side/" + name + ".webp";
const stepArt = (step: number) => art("step-" + String(step).padStart(2, "0"));

const journalNames: Record<StepTool, string> = {
  step1: "Step 1 journal", step2: "Step 2 journal", step3: "Step 3 journal", step4: "Step 4 workbook", step5: "Step 5 journal",
  step67: "Steps 6 and 7 journal", step89: "Steps 8 and 9 journal", step10: "Step 10 inventory", step11: "Step 11 journal", step12: "Step 12 journal",
};

/* Everything random runs inside a click handler, never while rendering. */
function optionsFor(principle: string, avoid: readonly string[]) {
  const others = principleIds.filter(id => id !== principle && !avoid.includes(id));
  return shuffle([principle, ...shuffle(others).slice(0, 2)]);
}
const cardDraw = (card: FlipCard, step: FlipStep): Draw => ({ title: card.defect, says: card.says, defect: card.defect, principle: card.principle, why: card.why, options: optionsFor(card.principle, step.principles) });
const momentDraw = (item: Situation): Draw => ({ title: item.text, scene: item.scene, defect: item.defect, principle: item.principle, why: item.why, options: optionsFor(item.principle, []) });
/** The same story with its answers in a new order, so the right one is never in a known place. */
const mixStory = (story: Story): Story => ({
  ...story, choices: shuffle(story.choices),
  pull: { ...story.pull, options: shuffle(story.pull.options) }, answer: { ...story.answer, options: shuffle(story.answer.options) },
});
const mixPassage = (passage: Passage): Passage => ({ ...passage, replies: shuffle(passage.replies) });
/** The free sample's everyday moments: always the same two, from two different places. */
function sampleScenes(): Draw[] {
  const first = flipSituations[0];
  return [first, flipSituations.find(item => item.scene !== first.scene) ?? first].map(momentDraw);
}
const puzzleSize = 10;
const directions = [[0, 1], [1, 0], [1, 1], [-1, 1]] as const;
const countWords = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];
function makePuzzle(source: readonly string[]): Puzzle {
  const words = [...source].sort((a, b) => b.length - a.length);
  for (let attempt = 0; attempt < 300; attempt++) {
    const letters: string[] = Array(puzzleSize * puzzleSize).fill("");
    const placed = words.every(word => {
      for (let tries = 0; tries < 400; tries++) {
        const [dr, dc] = directions[Math.floor(Math.random() * directions.length)];
        const row = Math.floor(Math.random() * puzzleSize), column = Math.floor(Math.random() * puzzleSize);
        const endRow = row + dr * (word.length - 1), endColumn = column + dc * (word.length - 1);
        if (endRow < 0 || endRow >= puzzleSize || endColumn < 0 || endColumn >= puzzleSize) continue;
        const cells = [...word].map((_, i) => (row + dr * i) * puzzleSize + column + dc * i);
        if (!cells.every((cell, i) => !letters[cell] || letters[cell] === word[i])) continue;
        cells.forEach((cell, i) => { letters[cell] = word[i]; });
        return true;
      }
      return false;
    });
    if (!placed) continue;
    const filler = "AEIOLNRSTDMCGPUH";
    return { size: puzzleSize, letters: letters.map(letter => letter || filler[Math.floor(Math.random() * filler.length)]), words: [...words].sort() };
  }
  // Practically unreachable: fall back to the words in rows.
  const letters: string[] = Array(puzzleSize * puzzleSize).fill("E");
  words.slice(0, puzzleSize).forEach((word, row) => [...word].forEach((letter, i) => { letters[row * puzzleSize + i] = letter; }));
  return { size: puzzleSize, letters, words: [...words].sort() };
}

const visitedKey = (scope?: string) => "ri-flip-side-visited" + (scope ? ":" + scope : "");
const seenKey = (scope?: string) => "ri-flip-side-seen" + (scope ? ":" + scope : "");
function readMarks<T extends object>(key: string): T {
  if (typeof window === "undefined") return {} as T;
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(key) ?? "{}");
    return (value && typeof value === "object" && !Array.isArray(value) ? value : {}) as T;
  } catch { return {} as T; }
}

function Options({ options, picked, onPick, row, locked }: { options: readonly string[]; picked: number | null; onPick: (index: number) => void; row?: boolean; locked?: boolean }) {
  const disabled = locked ?? picked !== null;
  return <div className={"fs-options" + (row ? " fs-options-row" : "")}>
    {options.map((label, index) => <button key={label} type="button" className={"fs-option" + (picked === index ? " is-picked" : "")} disabled={disabled} aria-pressed={picked === index} onClick={() => onPick(index)}>{label}</button>)}
  </div>;
}
function Finish({ label = "Finish", onClick }: { label?: string; onClick: () => void }) {
  return <div className="fs-actions"><button type="button" className="button button-primary" onClick={onClick}>{label}</button></div>;
}
function Who({ who, mood }: { who: keyof typeof flipCast; mood: Mood }) {
  const person = flipCast[who];
  return <div className="fs-who">
    <img src={art(`char-${who}-${mood}`)} alt="" width={480} height={480} />
    <div><strong>{person.name}</strong><span>{person.about} A fictional character.</span></div>
  </div>;
}
function SceneArt({ scene }: { scene: Scene }) {
  return <img className="fs-scene" src={art("scene-" + scene)} alt={flipSceneAlt[scene]} width={1350} height={900} />;
}

function CardsStop({ deck, onDone }: { deck: Draw[]; onDone: () => void }) {
  const [index, setIndex] = React.useState(0);
  const [picked, setPicked] = React.useState<number | null>(null);
  const card = deck[index];
  const flipped = picked !== null;
  const right = flipped && card.options[picked] === card.principle;
  return <>
    <p className="fs-eyebrow">Flip Side cards</p>
    <h3 className="fs-title">Which principle answers this?</h3>
    <p className="fs-count">Card {index + 1} of {deck.length}</p>
    <div className={"fs-flip" + (flipped ? " is-flipped" : "")}>
      <div className="fs-flip-inner">
        <div className="fs-face fs-face-front" aria-hidden={flipped}><span className="fs-kind">Defect</span><strong>{card.title}</strong><em>{card.says}</em></div>
        <div className="fs-face fs-face-back" aria-hidden={!flipped}><span className="fs-kind">Principle</span><strong>{nameOf(card.principle)}</strong></div>
      </div>
    </div>
    <Options key={index} row options={card.options.map(nameOf)} picked={picked} onPick={setPicked} />
    <p className="fs-feedback" role="status">{!flipped ? "" : right ? "Yes. " + card.why : `More than one principle can answer a defect. This card was written with ${nameOf(card.principle).toLowerCase()} in mind. ${card.why}`}</p>
    {flipped && <Finish label={index + 1 < deck.length ? "Next card" : "Finish"} onClick={() => { if (index + 1 < deck.length) { setIndex(index + 1); setPicked(null); } else onDone(); }} />}
  </>;
}

function ScenesStop({ deck, onDone }: { deck: Draw[]; onDone: () => void }) {
  const [index, setIndex] = React.useState(0);
  const [picked, setPicked] = React.useState<number | null>(null);
  const moment = deck[index];
  const answered = picked !== null;
  const right = answered && moment.options[picked] === moment.principle;
  return <>
    <p className="fs-eyebrow">Everyday moments</p>
    <h3 className="fs-title">Which principle would you want to practice here?</h3>
    <p className="fs-count">Moment {index + 1} of {deck.length}</p>
    {moment.scene && <SceneArt scene={moment.scene} />}
    <p className="fs-moment">{moment.title}</p>
    <Options key={index} row options={moment.options.map(nameOf)} picked={picked} onPick={setPicked} />
    <p className="fs-feedback" role="status">{!answered ? "" : `${right ? "Yes." : `This moment was written with ${nameOf(moment.principle).toLowerCase()} in mind.`} ${moment.why} The defect it had in view: ${moment.defect.toLowerCase()}.`}</p>
    {answered && <Finish label={index + 1 < deck.length ? "Next moment" : "Finish"} onClick={() => { if (index + 1 < deck.length) { setIndex(index + 1); setPicked(null); } else onDone(); }} />}
  </>;
}

function Ask({ question, picked, onPick }: { question: Question; picked: number | null; onPick: (index: number) => void }) {
  return <>
    <p className="fs-ask">{question.ask}</p>
    <Options row options={question.options.map(option => option[0])} picked={picked} onPick={onPick} />
    <p className="fs-feedback" role="status">{picked === null ? "" : question.options[picked][1]}</p>
  </>;
}

function StoryStop({ story, onDone }: { story: Story; onDone: () => void }) {
  const [choice, setChoice] = React.useState<number | null>(null);
  const [pull, setPull] = React.useState<number | null>(null);
  const [answer, setAnswer] = React.useState<number | null>(null);
  return <>
    <p className="fs-eyebrow">Story</p>
    <h3 className="fs-title">{story.title}</h3>
    <SceneArt scene={story.scene} />
    <Who who={story.who} mood={choice === null ? "calm" : story.choices[choice].mood} />
    <div className="fs-prose">{story.lines.map(line => <p key={line}>{line}</p>)}</div>
    <p className="fs-ask">{story.ask}</p>
    <Options options={story.choices.map(item => item.text)} picked={choice} onPick={setChoice} />
    {choice !== null && <>
      <div className="fs-outcome fs-prose" role="status"><p>{story.choices[choice].outcome}</p></div>
      <Ask question={story.pull} picked={pull} onPick={setPull} />
    </>}
    {pull !== null && <Ask question={story.answer} picked={answer} onPick={setAnswer} />}
    {answer !== null && <Finish onClick={onDone} />}
  </>;
}

function SpotStop({ passage, onDone }: { passage: Passage; onDone: () => void }) {
  const [opened, setOpened] = React.useState<number[]>([]);
  const [shown, setShown] = React.useState(false);
  const [reply, setReply] = React.useState<number | null>(null);
  const total = passage.lines.filter(line => line.defect).length;
  const isOpen = (index: number) => opened.includes(index) || (shown && Boolean(passage.lines[index].defect));
  const found = passage.lines.filter((line, index) => line.defect && isOpen(index)).length;
  const ready = found === total;
  const solved = reply !== null && Boolean(passage.replies[reply].right);
  return <>
    <p className="fs-eyebrow">Defect spotting</p>
    <h3 className="fs-title">{passage.title}</h3>
    <SceneArt scene={passage.scene} />
    <Who who={passage.who} mood={solved ? "relieved" : "troubled"} />
    <p className="fs-lede">{passage.intro}</p>
    <div className="fs-found"><span role="status">Found {found} of {total}</span>{!ready && <button type="button" className="fs-link" onClick={() => setShown(true)}>Show me the rest</button>}</div>
    <div className="fs-passage">
      {passage.lines.map((line, index) => {
        const open = isOpen(index);
        return <button key={line.text} type="button" className={"fs-line" + (open ? (line.defect ? " is-hit" : " is-clear") : "")} disabled={open} onClick={() => setOpened(current => [...current, index])}>
          {line.text}
          {open && <span>{line.defect ? <><b>{line.defect}.</b> {line.why}</> : line.note ?? "Nothing hiding in this line. It is just what happened."}</span>}
        </button>;
      })}
    </div>
    {ready && <>
      <p className="fs-eyebrow fs-gap">Principle spotting</p>
      <p className="fs-ask fs-ask-tight">{passage.replyAsk}</p>
      <Options options={passage.replies.map(item => item.text)} picked={reply} onPick={setReply} locked={solved} />
      <p className="fs-feedback" role="status">{reply === null ? "" : passage.replies[reply].reply}</p>
      {solved && <Finish onClick={onDone} />}
    </>}
  </>;
}

function WordsStop({ puzzle, onNew, onDone }: { puzzle: Puzzle; onNew?: () => void; onDone: () => void }) {
  const [found, setFound] = React.useState<string[]>([]);
  const [got, setGot] = React.useState<number[]>([]);
  const [selection, setSelection] = React.useState<number[]>([]);
  const anchor = React.useRef<number | null>(null);
  const dragFrom = React.useRef<number | null>(null);
  const moved = React.useRef(false);
  const size = puzzle.size;

  function cellAt(event: React.PointerEvent) {
    const target = document.elementFromPoint(event.clientX, event.clientY);
    const cell = target instanceof Element ? target.closest<HTMLElement>("[data-cell]") : null;
    return cell ? Number(cell.dataset.cell) : null;
  }
  function lineBetween(a: number, b: number) {
    const rowA = Math.floor(a / size), columnA = a % size, rowB = Math.floor(b / size), columnB = b % size;
    const dr = rowB - rowA, dc = columnB - columnA;
    if (!(dr === 0 || dc === 0 || Math.abs(dr) === Math.abs(dc))) return null;
    const length = Math.max(Math.abs(dr), Math.abs(dc));
    return Array.from({ length: length + 1 }, (_, i) => (rowA + Math.sign(dr) * i) * size + columnA + Math.sign(dc) * i);
  }
  function tryWord(a: number, b: number) {
    const cells = lineBetween(a, b);
    if (!cells) return;
    const forward = cells.map(cell => puzzle.letters[cell]).join("");
    const backward = [...forward].reverse().join("");
    const word = puzzle.words.find(item => !found.includes(item) && (item === forward || item === backward));
    if (!word) return;
    setFound(current => [...current, word]);
    setGot(current => [...current, ...cells]);
  }
  function release() { anchor.current = null; setSelection([]); }
  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    const cell = cellAt(event);
    if (cell === null) return;
    event.preventDefault();
    dragFrom.current = cell;
    moved.current = false;
    if (anchor.current === null) setSelection([cell]);
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* capture is a nicety */ }
  }
  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const start = dragFrom.current;
    if (start === null) return;
    const cell = cellAt(event);
    if (cell === null || cell === start) return;
    moved.current = true;
    anchor.current = null;
    setSelection(lineBetween(start, cell) ?? [start]);
  }
  function onPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    const start = dragFrom.current;
    if (start === null) return;
    dragFrom.current = null;
    const cell = cellAt(event) ?? start;
    if (moved.current) { tryWord(start, cell); release(); }
    else if (anchor.current !== null && anchor.current !== cell) { tryWord(anchor.current, cell); release(); }
    else if (anchor.current === cell) release();
    else { anchor.current = cell; setSelection([cell]); }
  }
  const done = found.length === puzzle.words.length;
  const howMany = countWords[puzzle.words.length] ?? String(puzzle.words.length);
  return <>
    <p className="fs-eyebrow">Word game</p>
    <h3 className="fs-title">Word Garden</h3>
    <p className="fs-lede">{howMany} words are planted in the grid: across, down, or on a slant. Drag across a word, or tap its first letter and then its last.</p>
    <div className="fs-grid" style={{ gridTemplateColumns: `repeat(${size}, 1fr)` }} aria-label="Word search grid" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={() => { dragFrom.current = null; release(); }}>
      {puzzle.letters.map((letter, cell) => <div key={cell} data-cell={cell} className={"fs-cell" + (selection.includes(cell) ? " is-selected" : got.includes(cell) ? " is-found" : "")}>{letter}</div>)}
    </div>
    <ul className="fs-words">{puzzle.words.map(word => <li key={word} className={found.includes(word) ? "is-found" : ""}>{word}</li>)}</ul>
    <p className="fs-feedback fs-center" role="status">{done ? `All ${howMany.toLowerCase()} found.` : ""}</p>
    <div className="fs-actions fs-center">
      {done && <button type="button" className="button button-primary" onClick={onDone}>Finish</button>}
      {onNew && <button type="button" className="button button-outline" onClick={onNew}>New puzzle</button>}
    </div>
  </>;
}

function TableStop({ deck, sample, onShow, onDone }: { deck: TableCard[]; sample?: boolean; onShow: (card: TableCard) => void; onDone: () => void }) {
  const [seats, setSeats] = React.useState(4);
  const [turn, setTurn] = React.useState<number | null>(null);
  // The free sample deals its few cards once; a member's table keeps going round.
  const lastCard = Boolean(sample) && turn !== null && turn + 1 >= deck.length;
  function show(next: number) { setTurn(next); onShow(deck[next % deck.length]); }
  return <>
    <p className="fs-eyebrow">In person · one device</p>
    <h3 className="fs-title">Around the Table</h3>
    <img className="fs-scene" src={art("table")} alt="A round table seen from above, with six mugs of coffee around one phone." width={1350} height={900} />
    {turn === null ? <>
      <p className="fs-lede">For people sitting in the same room. Nobody else signs in, and no names are typed or stored.</p>
      <p className="fs-ask">How many people are at the table?</p>
      <div className="fs-seats" role="group" aria-label="People at the table">
        {[2, 3, 4, 5, 6, 7, 8].map(count => <button key={count} type="button" className="fs-seat" aria-pressed={count === seats} aria-label={count + " people"} onClick={() => setSeats(count)}>{count}</button>)}
      </div>
      <ul className="fs-rules">
        <li>The person holding the device reads the card aloud and answers first.</li>
        <li>Anyone may pass.</li>
        <li>What is said at the table stays at the table.</li>
      </ul>
      <Finish label="Deal the first card" onClick={() => show(0)} />
    </> : <>
      <div className="fs-table-card" role="status"><span className="fs-turn">Person {(turn % seats) + 1} of {seats} reads aloud</span><p>{deck[turn % deck.length].text}</p></div>
      <p className="fs-lede">{sample ? `Take as long as the table needs. Card ${turn + 1} of ${deck.length} in this sample.` : "Take as long as the table needs. Keep going for as long as you like, or close the table when you are ready."}</p>
      <div className="fs-actions">
        {!lastCard && <button type="button" className="button button-primary" onClick={() => show(turn + 1)}>Pass to the next person</button>}
        <button type="button" className={"button " + (lastCard ? "button-primary" : "button-outline")} onClick={onDone}>Close the table</button>
      </div>
    </>}
  </>;
}

function Close({ prompt, group, journal, onOpenJournal, onAgain, onHome, sample, upgrade }: { prompt: string; group: boolean; journal: StepTool; onOpenJournal?: (tool: StepTool) => void; onAgain: () => void; onHome: () => void; sample?: boolean; upgrade?: React.ReactNode }) {
  const [copied, setCopied] = React.useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(prompt); setCopied(true); } catch { setCopied(false); }
  }
  return <div className="fs-close">
    <img className="fs-scene" src={art("journal")} alt="An open, blank notebook and a pen on a desk by a window." width={1350} height={900} />
    <p className="fs-eyebrow">{sample ? "Sample stop finished" : group ? "Table closed" : "Stop visited"}</p>
    <h3 className="fs-title">Carry it to your journal</h3>
    <p className="fs-prompt">{prompt}</p>
    <p className="fs-lede">{group ? "Each person writes in their own journal, on their own device or on paper. Nothing said at the table is recorded." : "Writing it down is the part that counts. Nothing from the game is saved to your account."}</p>
    {sample && <p className="fs-lede">That was a short sample from Step 1. Members get every stop on all twelve Steps, with their journal one tap away. Flip Side is included with a paid membership.</p>}
    <div className="fs-actions">
      {sample && upgrade}
      {!sample && onOpenJournal && <button type="button" className="button button-primary" onClick={() => onOpenJournal(journal)}>Open my {journalNames[journal]}</button>}
      <button type="button" className="button button-outline" onClick={copy}>{copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}{copied ? "Copied" : "Copy the prompt"}</button>
      <button type="button" className="button button-outline" onClick={onAgain}>{sample ? "Play this stop again" : "Play another round"}</button>
      <button type="button" className="button button-outline" onClick={onHome}>{sample ? "Back to the sample" : "Back to the path"}</button>
    </div>
  </div>;
}

type FlipSideProps = {
  /** "full" for paid members. "demo" is the free sample for visitors and free accounts: Step 1 only, a short visit to each stop. */
  mode: "full" | "demo";
  /** Keeps one device's "visited" marks separate for each account. */
  storageScope?: string;
  onOpenJournal?: (tool: StepTool) => void;
  /** Shown in the demo: where to see the paid plans. */
  upgrade?: React.ReactNode;
  /** Set false where the page already shows the motto as its own heading. */
  motto?: boolean;
};

export function FlipSide({ mode, storageScope, onOpenJournal, upgrade, motto = true }: FlipSideProps) {
  const { language } = useLanguage();
  const storageKey = visitedKey(storageScope);
  const [stepIndex, setStepIndex] = React.useState(0);
  const [view, setView] = React.useState<View>({ kind: "home" });
  const [visited, setVisited] = React.useState<Visited>(() => readMarks<Visited>(storageKey));
  const runs = React.useRef(0);
  const top = React.useRef<HTMLElement>(null);
  const demo = mode === "demo";
  const step = flipSteps[demo ? 0 : stepIndex];
  // Start loading the open Step's pool before the first tap, so the first deal is ready.
  React.useEffect(() => { if (!demo) loadPool(step).catch(() => {}); }, [demo, step]);

  function go(next: View) {
    setView(next);
    window.requestAnimationFrame(() => { top.current?.scrollIntoView({ block: "start" }); top.current?.focus({ preventScroll: true }); });
  }
  function keepSeen(place: string, places: number[]) {
    try { window.localStorage.setItem(seenKey(storageScope), JSON.stringify({ ...readMarks<Seen>(seenKey(storageScope)), [`${step.step}:${place}`]: places })); } catch { /* the next deal is still random */ }
  }
  /** Deals from one of the Step's lists, and remembers what this device has shown. */
  function draw<T>(place: string, items: readonly T[], count: number, kind?: (item: T) => string): T[] {
    if (demo) return items.slice(0, count);
    const marks: unknown = readMarks<Seen>(seenKey(storageScope))[`${step.step}:${place}`];
    const dealt = deal(items.length, count, Array.isArray(marks) ? marks : [], kind && (index => kind(items[index])));
    keepSeen(place, dealt.seen);
    return dealt.picks.map(index => items[index]);
  }
  function tableDeck(pool: FlipPool): TableCard[] {
    if (demo) return pool.table.slice(0, 3).map(text => ({ text, place: null }));
    const marks: unknown = readMarks<Seen>(seenKey(storageScope))[`${step.step}:table`];
    const shown = new Set(Array.isArray(marks) ? marks : []);
    const own = shuffle(pool.table.map((text, place) => ({ text, place })));
    // Questions this table has not heard come first, then the rest, then the other Steps'.
    return [...own.filter(card => !shown.has(card.place)), ...own.filter(card => shown.has(card.place)),
      ...shuffle(flipSteps.filter(other => other !== step).flatMap(other => other.table)).map(text => ({ text, place: null }))];
  }
  function showTableCard({ place }: TableCard) {
    if (demo || place === null) return;
    const marks: unknown = readMarks<Seen>(seenKey(storageScope))[`${step.step}:table`];
    const shown = Array.isArray(marks) ? marks as number[] : [];
    keepSeen("table", shown.includes(place) ? [place] : [...shown, place]);
  }
  async function start(stop: StopKey) {
    const run = ++runs.current;
    let pool = firstPool(step);
    // Without a connection the Step's first entries still play.
    if (!demo) try { pool = await loadPool(step); } catch { /* keep the first entries */ }
    if (run !== runs.current) return;
    if (stop === "cards") go({ kind: "cards", deck: (demo ? shuffle(pool.cards).slice(0, 3) : draw("cards", pool.cards, 3)).map(card => cardDraw(card, step)), run });
    else if (stop === "scenes") go({ kind: "scenes", deck: demo ? sampleScenes() : draw("scenes", pool.moments, 3, item => item.scene).map(momentDraw), run });
    else if (stop === "words") go({ kind: "words", puzzle: makePuzzle(demo ? shuffle(pool.words).slice(0, 5) : draw("words", pool.words, 8)), run });
    else if (stop === "table") go({ kind: "table", deck: tableDeck(pool), run });
    else if (stop === "story") go({ kind: "story", story: mixStory(draw("story", pool.stories, 1)[0]), run });
    else go({ kind: "spot", passage: mixPassage(draw("spot", pool.passages, 1)[0]), run });
  }
  function finish(stop: StopKey, prompt: string) {
    if (!demo) {
      const next = { ...visited, [step.step]: [...new Set([...(visited[step.step] ?? []), stop])] };
      setVisited(next);
      try { window.localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* marks last for this visit only */ }
    }
    go({ kind: "close", stop, prompt });
  }
  const seen = (stop: StopKey) => !demo && (visited[step.step] ?? []).includes(stop);

  const stops: { key: StopKey; icon: React.ReactNode; name: string; about: string }[] = [
    { key: "cards", icon: <Layers aria-hidden="true" />, name: "Flip Side cards", about: demo ? "Three cards. Match each defect to the principle that answers it." : "Three cards from a deck of 30. Match each defect to the principle that answers it." },
    { key: "story", icon: <BookOpen aria-hidden="true" />, name: "A story", about: demo ? `“${step.story.title}.” You choose what ${flipCast[step.story.who].name} does, then see what follows.` : "A different one each time. You choose what happens, then see what follows." },
    { key: "spot", icon: <Search aria-hidden="true" />, name: "Defect spotting", about: "Read a short passage and tap the lines where a defect is hiding." },
    { key: "scenes", icon: <MapPin aria-hidden="true" />, name: "Everyday moments", about: demo ? "Two ordinary situations. Choose the principle to practice." : "Three ordinary situations, drawn at random. Choose the principle to practice." },
    { key: "words", icon: <Grid3x3 aria-hidden="true" />, name: "Word Garden", about: demo ? "Find five words in the grid." : "Find eight words in the grid. A new puzzle every time." },
    { key: "table", icon: <Users aria-hidden="true" />, name: "Around the Table", about: demo ? "For a group in the same room. One device, passed around. Three sample cards." : "For a group in the same room. One device, passed around." },
  ];

  return <section className="fs-root" ref={top} tabIndex={-1} lang="en" dir="ltr" aria-label="Flip Side">
    <header className="fs-head">
      <div><h2>Flip Side</h2>{motto && <p className="fs-motto">{flipSideMotto} {flipSideMottoMore}</p>}<p>{flipSideTagline}</p></div>
      {language !== "en" && <p className="fs-english">Flip Side is available in English for now.</p>}
    </header>

    {view.kind !== "home" && view.kind !== "close" && <button type="button" className="fs-back" onClick={() => go({ kind: "home" })}><ArrowLeft size={16} aria-hidden="true" />{demo ? "Back to the sample" : "Back to the path"}</button>}

    {view.kind === "home" && <>
      <div className="fs-hero">
        <img src={stepArt(step.step)} alt="" width={1600} height={900} />
        <div className="fs-hero-text">
          <p className="fs-eyebrow">{demo ? "Free sample · " : ""}Step {step.step} of 12</p>
          <h3 className="fs-title">{step.title}</h3>
          <ul className="fs-chips">{step.principles.map(id => <li key={id}>{nameOf(id)}</li>)}</ul>
        </div>
      </div>
      {demo && <p className="fs-lede">Flip Side is a calm practice game for the Twelve Steps. This free sample is a short visit to each of the six stops on Step 1. There is no timer and no score.</p>}
      <div className="fs-steps" role="group" aria-label={demo ? "Steps. The sample opens Step 1." : "Choose a Step"}>
        {flipSteps.map((item, index) => demo
          ? <button key={item.step} type="button" className="fs-step" aria-pressed={index === 0} disabled={index > 0} aria-label={`Step ${item.step}: ${item.title}${index > 0 ? ", for members" : ""}`}>{item.step}</button>
          : <button key={item.step} type="button" className="fs-step" aria-pressed={index === stepIndex} aria-label={`Step ${item.step}: ${item.title}`} onClick={() => { runs.current += 1; setStepIndex(index); }}>
            {item.step}{(visited[item.step] ?? []).length > 0 && <i aria-hidden="true" />}
          </button>)}
      </div>
      {demo && <p className="fs-locked"><LockKeyhole size={15} aria-hidden="true" />Steps 2 to 12 open with a paid membership.</p>}
      <ol className="fs-stops">
        {stops.map(stop => <li key={stop.key}><button type="button" className={"fs-stop" + (seen(stop.key) ? " is-visited" : "")} onClick={() => void start(stop.key)}>
          <span className="fs-stop-icon">{stop.icon}</span>
          <span className="fs-stop-text"><b>{stop.name}</b><span>{stop.about}</span></span>
          {seen(stop.key) && <span className="fs-stop-mark">Visited</span>}
        </button></li>)}
      </ol>
      {demo ? <div className="fs-rest fs-members">
        <img src={art("welcome")} alt="A person seen from behind at the start of a trail that leads over green hills toward a low sun." width={1350} height={900} loading="lazy" />
        <div>
          <p>Members get all twelve Steps, with more than 100 scenarios on each one and more than 1,200 in all. They are dealt at random, and nothing repeats until you have seen the whole set. The people and stories are fictional.</p>
          {upgrade && <div className="fs-actions">{upgrade}</div>}
        </div>
      </div> : <div className="fs-rest">
        <img src={art("rest")} alt="A wooden bench beside the trail, under a tree, looking back over the hills." width={1350} height={900} loading="lazy" />
        <p>No timer and no score. Every Step is open, in any order. Each one has more than 100 scenarios, dealt at random, and nothing repeats until you have seen the whole set. What you have visited and seen stays on this device only. The people and stories are fictional.</p>
      </div>}
    </>}

    {view.kind === "cards" && <CardsStop key={view.run} deck={view.deck} onDone={() => finish("cards", flipClosingPrompts.cards)} />}
    {view.kind === "scenes" && <ScenesStop key={view.run} deck={view.deck} onDone={() => finish("scenes", flipClosingPrompts.scenes)} />}
    {view.kind === "story" && <StoryStop key={view.run} story={view.story} onDone={() => finish("story", view.story.prompt)} />}
    {view.kind === "spot" && <SpotStop key={view.run} passage={view.passage} onDone={() => finish("spot", view.passage.prompt)} />}
    {view.kind === "words" && <WordsStop key={view.run} puzzle={view.puzzle} onNew={demo ? undefined : () => void start("words")} onDone={() => finish("words", flipClosingPrompts.words)} />}
    {view.kind === "table" && <TableStop key={view.run} deck={view.deck} sample={demo} onShow={showTableCard} onDone={() => finish("table", flipClosingPrompts.table)} />}

    {view.kind === "close" && <Close prompt={view.prompt} group={view.stop === "table"} journal={step.journal} onOpenJournal={onOpenJournal} onAgain={() => void start(view.stop)} onHome={() => go({ kind: "home" })} sample={demo} upgrade={upgrade} />}
  </section>;
}
