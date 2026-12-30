import { bonusLines } from './score.js';
import { EAST, countKinds, isDragon, isHonour, kindOf, suitOf, type Kind } from './tiles.js';
import type { Action, Meld } from './types.js';
import type { PlayerView } from './view.js';

/**
 * Tiles away from ready: -1 is complete, 0 is waiting for one tile.
 * `need` is the number of sets still to make from concealed tiles.
 */
export function shanten(counts: number[], need: number, chi = true, pong = true): number {
  const c = counts.slice();
  let best = 2 * need;
  const walk = (start: number, sets: number, parts: number, pair: number) => {
    let i = start;
    while (i < 34 && c[i] === 0) i++;
    if (i === 34) {
      best = Math.min(best, 2 * (need - sets) - Math.min(parts, need - sets) - pair);
      return;
    }
    const run = chi && i < EAST;
    const r = i % 9;
    const room = sets + parts < need;
    if (sets < need) {
      if (pong && c[i] >= 3) { c[i] -= 3; walk(i, sets + 1, parts, pair); c[i] += 3; }
      if (run && r <= 6 && c[i + 1] && c[i + 2]) {
        c[i]--; c[i + 1]--; c[i + 2]--; walk(i, sets + 1, parts, pair); c[i]++; c[i + 1]++; c[i + 2]++;
      }
    }
    if (c[i] >= 2) {
      c[i] -= 2;
      if (!pair) walk(i, sets, parts, 1);
      if (pong && room) walk(i, sets, parts + 1, pair);
      c[i] += 2;
    }
    if (run && room) {
      if (r <= 7 && c[i + 1]) { c[i]--; c[i + 1]--; walk(i, sets, parts + 1, pair); c[i]++; c[i + 1]++; }
      if (r <= 6 && c[i + 2]) { c[i]--; c[i + 2]--; walk(i, sets, parts + 1, pair); c[i]++; c[i + 2]++; }
    }
    const keep = c[i];
    c[i] = 0;
    walk(i + 1, sets, parts, pair);
    c[i] = keep;
  };
  walk(0, 0, 0, 0);
  return best;
}

type SetInfo = Pick<Meld, 'type' | 'kind'>;

/** Lower is better: distance to the nearest hand that is worth at least the minimum tai. */
function distance(counts: number[], melds: SetInfo[], view: PlayerView): number {
  const me = view.seats[view.you];
  const min = view.rules.minTai;
  const need = 4 - melds.length;
  const value = (k: Kind) => (isDragon(k) ? 1 : 0) + (k === EAST + me.wind ? 1 : 0) + (k === EAST + view.prevailingWind ? 1 : 0);
  let secured = bonusLines(me.bonus.map(kindOf), me.wind).reduce((n, l) => n + l.tai, 0);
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
function usefulness(counts: number[], k: Kind, seen: number[]): number {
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

function bestDiscard(counts: number[], melds: SetInfo[], view: PlayerView): { kind: Kind; distance: number } {
  const seen = countKinds(view.seats.flatMap((s) => [...s.discards, ...s.melds.flatMap((m) => m.tiles)]));
  let best = { kind: -1, distance: Infinity };
  let bestUse = Infinity;
  for (let k = 0; k < 34; k++) {
    if (!counts[k]) continue;
    const use = usefulness(counts, k, seen);
    counts[k]--;
    const d = distance(counts, melds, view);
    counts[k]++;
    if (d < best.distance || (d === best.distance && use < bestUse)) {
      best = { kind: k, distance: d };
      bestUse = use;
    }
  }
  return best;
}

/** Picks a move from what the player can see. Returns null if it has nothing to do. */
export function botAction(view: PlayerView): Action | null {
  const { legal } = view;
  if (!legal.length) return null;
  const hu = legal.find((a) => a.type === 'hu');
  if (hu) return hu;

  const me = view.seats[view.you];
  const hand = me.hand!;
  const counts = countKinds(hand);

  if (view.claimable) {
    const kind = kindOf(view.claimable.tile);
    let best: Action = { type: 'pass' };
    let bestDistance = distance(counts, me.melds, view);
    for (const a of legal) {
      if (a.type === 'pass') continue;
      const after = counts.slice();
      let meld: SetInfo;
      let d: number;
      if (a.type === 'chi') {
        const used = a.tiles.map(kindOf);
        for (const k of used) after[k]--;
        meld = { type: 'chi', kind: Math.min(kind, ...used) };
        d = bestDiscard(after, [...me.melds, meld], view).distance;
      } else if (a.type === 'pong') {
        after[kind] -= 2;
        meld = { type: 'pong', kind };
        d = bestDiscard(after, [...me.melds, meld], view).distance;
      } else {
        after[kind] -= 3;
        meld = { type: 'kong', kind };
        d = distance(after, [...me.melds, meld], view);
      }
      if (d < bestDistance) { best = a; bestDistance = d; }
    }
    return best;
  }

  const pass = legal.find((a) => a.type === 'pass');
  if (pass) return pass;
  const choice = bestDiscard(counts, me.melds, view);
  for (const a of legal) {
    if (a.type !== 'kong') continue;
    const after = counts.slice();
    after[a.kind] = 0;
    const others = me.melds.filter((m) => m.kind !== a.kind || m.type === 'chi');
    if (distance(after, [...others, { type: 'kong', kind: a.kind }], view) <= choice.distance) return a;
  }
  return { type: 'discard', tile: hand.find((t) => kindOf(t) === choice.kind)! };
}
