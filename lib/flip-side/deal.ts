/** Random order. Call it from a click handler, never while rendering. */
export function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Deals `count` places from a list of `total` at random. Nothing comes up twice until the whole
 * list has been seen, and then a new round begins without repeating the last deal straight away.
 * `kind` keeps one deal varied where it can, such as three moments in three different places.
 */
export function deal(total: number, count: number, seen: readonly number[], kind?: (index: number) => string) {
  const known = new Set(seen.filter(index => Number.isInteger(index) && index >= 0 && index < total));
  const all = Array.from({ length: total }, (_, index) => index);
  const wanted = Math.min(count, total);
  const picks: number[] = [];
  function take(from: readonly number[]) {
    const waiting = shuffle(from);
    const kinds = new Set(kind ? picks.map(kind) : []);
    for (const varied of kind ? [true, false] : [false]) {
      for (const index of waiting) {
        if (picks.length === wanted) return;
        if (picks.includes(index) || (varied && kind && kinds.has(kind(index)))) continue;
        picks.push(index);
        if (kind) kinds.add(kind(index));
      }
    }
  }
  take(all.filter(index => !known.has(index)));
  const newRound = picks.length < wanted;
  if (newRound) take(all);
  const next = newRound ? picks : [...known, ...picks];
  // Everything has now been shown: keep only this deal, so the next one starts fresh and different.
  return { picks, seen: next.length >= total && total > picks.length ? [...picks] : [...next].sort((a, b) => a - b) };
}
