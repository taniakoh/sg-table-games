import { bonusLines } from './score.js';
import { EAST, countKinds, isDragon, isHonour, kindOf, suitOf, type Kind } from './tiles.js';
import type { Action, Meld } from './types.js';
import type { PlayerView } from './view.js';

/**
 * For one suit, or the honours: the most part-made sets possible with 0 to 4 whole sets, first without a pair put
 * aside and then with one. -1 where that many sets cannot be made. A part-made set is two tiles that need a third.
 */
function partsOf(c: number[], runs: boolean, pong: boolean): number[] {
  const best = new Array<number>(10).fill(-1);
  const walk = (i: number, sets: number, parts: number, pair: number) => {
    while (i < c.length && c[i] === 0) i++;
    if (i === c.length || sets === 4) {
      const at = pair * 5 + sets;
      best[at] = Math.max(best[at], parts);
      if (i === c.length) return;
    }
    const take = (tiles: number[], more: () => void) => {
      if (!tiles.every((k) => k < c.length && c[k] > 0)) return;
      for (const k of tiles) c[k]--;
      more();
      for (const k of tiles) c[k]++;
    };
    if (sets < 4) {
      if (pong && c[i] >= 3) { c[i] -= 3; walk(i, sets + 1, parts, pair); c[i] += 3; }
      if (runs) take([i, i + 1, i + 2], () => walk(i, sets + 1, parts, pair));
    }
    if (c[i] >= 2) {
      c[i] -= 2;
      if (!pair) walk(i, sets, parts, 1);
      if (pong) walk(i, sets, parts + 1, pair);
      c[i] += 2;
    }
    if (runs) {
      take([i, i + 1], () => walk(i, sets, parts + 1, pair));
      take([i, i + 2], () => walk(i, sets, parts + 1, pair));
    }
    const keep = c[i];
    c[i] = 0;
    walk(i + 1, sets, parts, pair);
    c[i] = keep;
  };
  walk(0, 0, 0, 0);
  return best;
}

type Part = readonly [sets: number, pair: number, parts: number];

/** The same few suits come up over and over while a bot compares moves, so answers are kept. They never change. */
const known = new Map<number, Part[]>();
const KEEP = 50_000;

function lookUp(counts: number[], start: number, chi: boolean, pong: boolean): Part[] {
  const runs = chi && start < EAST;
  const end = Math.min(start + 9, 34);
  let key = (start < EAST ? 0 : 4) + (runs ? 2 : 0) + (pong ? 1 : 0);
  for (let k = start; k < end; k++) key = key * 5 + counts[k];
  let found = known.get(key);
  if (!found) {
    if (known.size >= KEEP) known.clear();
    found = partsOf(counts.slice(start, end), runs, pong)
      .flatMap((parts, at): Part[] => (parts < 0 ? [] : [[at % 5, at < 5 ? 0 : 1, parts]]));
    known.set(key, found);
  }
  return found;
}

/**
 * Tiles away from ready: -1 is complete, 0 is waiting for one tile.
 * `need` is the number of sets still to make from concealed tiles.
 */
export function shanten(counts: number[], need: number, chi = true, pong = true): number {
  const suits = [0, 9, 18, 27].map((start) => lookUp(counts, start, chi, pong));
  let best = 2 * need;
  const add = (suit: number, sets: number, pair: number, parts: number) => {
    if (suit === 4) {
      best = Math.min(best, 2 * (need - sets) - Math.min(parts, need - sets) - pair);
      return;
    }
    for (const [s, p, n] of suits[suit]) if (sets + s <= need && pair + p <= 1) add(suit + 1, sets + s, pair + p, parts + n);
  };
  add(0, 0, 0, 0);
  return best;
}

export type SetInfo = Pick<Meld, 'type' | 'kind'>;

/** How far a hand is from winning. Lower is better. */
export type Measure = (counts: number[], melds: SetInfo[], view: PlayerView) => number;

/** Tai from your own flowers and animals. They are the same for every move a bot compares, so it is worked out once. */
const bonusTais = new WeakMap<PlayerView, number>();
function bonusTai(view: PlayerView): number {
  let tai = bonusTais.get(view);
  if (tai === undefined) {
    const me = view.seats[view.you];
    tai = bonusLines(me.bonus.map(kindOf), me.wind).reduce((n, l) => n + l.tai, 0);
    bonusTais.set(view, tai);
  }
  return tai;
}

/** Lower is better: distance to the nearest hand that is worth at least the minimum tai. */
export function distance(counts: number[], melds: SetInfo[], view: PlayerView): number {
  const me = view.seats[view.you];
  const min = view.rules.minTai;
  const need = 4 - melds.length;
  const value = (k: Kind) => (isDragon(k) ? 1 : 0) + (k === EAST + me.wind ? 1 : 0) + (k === EAST + view.prevailingWind ? 1 : 0);
  let secured = bonusTai(view);
  for (const m of melds) if (m.type !== 'chi') secured += value(m.kind);
  const short = (tai: number) => 2 * Math.max(0, min - tai);

  let best = shanten(counts, need) + short(secured);

  if (need > 0) {
    for (let k = EAST; k < 34; k++) {
      if (!value(k) || counts[k] < 2) continue;
      const rest = counts.slice();
      rest[k] -= Math.min(3, rest[k]);
      best = Math.min(best, shanten(rest, need - 1) + (counts[k] >= 3 ? 0 : 1) + short(secured + value(k)));
    }
  }
  if (melds.every((m) => m.type === 'chi')) {
    best = Math.min(best, shanten(counts, need, true, false) + 0.5 + short(secured + (me.bonus.length ? 1 : 4)));
  }
  if (melds.every((m) => m.type !== 'chi')) {
    best = Math.min(best, shanten(counts, need, false, true) + short(secured + 2));
  }
  for (let suit = 0; suit < 3; suit++) {
    if (!melds.every((m) => isHonour(m.kind) || suitOf(m.kind) === suit)) continue;
    const only = counts.map((n, k) => (isHonour(k) || suitOf(k) === suit ? n : 0));
    best = Math.min(best, shanten(only, need) + short(secured + 2));
  }
  return best;
}

/** How connected a tile is, used only to break ties between equal discards. */
export function usefulness(counts: number[], k: Kind, seen: number[]): number {
  let u = (counts[k] - 1) * 3 - seen[k] * 0.5;
  if (k < EAST) {
    const r = k % 9;
    if (r > 0 && counts[k - 1]) u += 2;
    if (r < 8 && counts[k + 1]) u += 2;
    if (r > 1 && counts[k - 2]) u += 1;
    if (r < 7 && counts[k + 2]) u += 1;
    u += Math.min(r, 8 - r) * 0.1;
  }
  return u;
}

/** The concealed tiles left after a claim, and the set it makes. */
export function claimed(a: Action, kind: Kind, counts: number[]): { after: number[]; meld: SetInfo } {
  const after = counts.slice();
  if (a.type === 'chi') {
    const used = a.tiles.map(kindOf);
    for (const k of used) after[k]--;
    return { after, meld: { type: 'chi', kind: Math.min(kind, ...used) } };
  }
  after[kind] -= a.type === 'pong' ? 2 : 3;
  return { after, meld: { type: a.type === 'pong' ? 'pong' : 'kong', kind } };
}

/** A gang to declare on your own turn, if it leaves you no further from winning than `limit`. */
export function kongWithin(limit: number, view: PlayerView, measure: Measure): Action | null {
  const me = view.seats[view.you];
  const counts = countKinds(me.hand!);
  for (const a of view.legal) {
    if (a.type !== 'kong') continue;
    const after = counts.slice();
    after[a.kind] = 0;
    const others = me.melds.filter((m) => m.kind !== a.kind || m.type === 'chi');
    if (measure(after, [...others, { type: 'kong', kind: a.kind }], view) <= limit) return a;
  }
  return null;
}
