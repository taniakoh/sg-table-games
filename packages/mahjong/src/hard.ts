import { claimed, distance, kongWithin, usefulness, type SetInfo } from './distance.js';
import { bonusLines } from './score.js';
import { EAST, countKinds, isDragon, isHonour, kindOf, suitOf, type Kind } from './tiles.js';
import type { Action } from './types.js';
import type { PlayerView, SeatView } from './view.js';

/**
 * The hard bot weighs every move in points: what its own hand is likely to win, less what the discard is likely to
 * cost. A hand that is far off is worth little, so when somebody looks ready it gives up and plays safe.
 */

const KINDS = Array.from({ length: 34 }, (_, k) => k);

// USUAL, ends and READY were measured over games between Steady bots.

/** Chance in one go-round of taking a useful tile, by how many steps are left. Used for steps too far ahead to count. */
const USUAL = [0.12, 0.2, 0.32, 0.45, 0.55];
const usual = (step: number) => USUAL[Math.min(step, USUAL.length - 1)];
/** Go-rounds' worth of draws that others' discards add. You win on anybody's, pong anybody's, but chi only from one player. */
const FROM_OTHERS = { win: 1.4, pong: 1, chi: 0.3 };
/** Chance that somebody else ends the hand in a go-round. Hands seldom end early and seldom last. */
const ends = (round: number) => Math.min(0.3, 0.02 * round);
/** Go-rounds in a whole hand, if nobody wins */
const ROUNDS = 20;

/** This many tiles away, keeping connected tiles matters more than counting the ones that help now. */
const FAR = 3;
/** Added to a claim that brings the hand closer, which always beats waiting for the same tile again. */
const CLOSER = 1000;

/** The chance to win before the wall runs out, `steps` tiles away, when `useful` of the `unseen` tiles help now. */
function winChance(steps: number, useful: number | null, unseen: number, rounds: number): number {
  const low = Math.floor(steps);
  if (low < steps) {
    return (winChance(low, useful, unseen, rounds) + winChance(low + 1, useful, unseen, rounds)) / 2;
  }
  const first = useful === null ? usual(low) : Math.min(0.9, useful / unseen);
  // at[n] is the chance of being n tiles away and still playing; `won` adds up the wins.
  let at = new Array<number>(low + 1).fill(0);
  at[low] = 1;
  let won = 0;
  for (let r = 0; r < rounds; r++) {
    const next = at.map((p, n) => p * (1 - (n === low ? first : usual(n))));
    for (let n = low; n > 0; n--) next[n - 1] += at[n] * (n === low ? first : usual(n));
    won += at[0] * (low === 0 ? first : usual(0));
    at = next.map((p) => p * (1 - ends(ROUNDS - rounds + r)));
  }
  return won;
}

/** False for a tile that no held tile could make a set or a pair with. */
const near = (held: number[], k: Kind) => held[k] > 0
  || (k < EAST && [-2, -1, 1, 2].some((n) => k % 9 + n >= 0 && k % 9 + n <= 8 && held[k + n] > 0));

/** Tai that a player's open sets and bonus tiles already show. */
function shownTai(s: SeatView, prevailingWind: number): number {
  let tai = bonusLines(s.bonus.map(kindOf), s.wind).reduce((n, l) => n + l.tai, 0);
  for (const m of s.melds) {
    if (m.type === 'chi' || m.kind < 0) continue;
    tai += (isDragon(m.kind) ? 1 : 0) + (m.kind === EAST + s.wind ? 1 : 0) + (m.kind === EAST + prevailingWind ? 1 : 0);
  }
  return tai;
}

/** The chance that somebody is one tile from winning, by their open sets and then by every three tiles they have thrown. */
const READY = [
  [0, 0.02, 0.08, 0.22, 0.41, 0.42],
  [0.01, 0.06, 0.18, 0.34, 0.54, 0.67],
  [0.11, 0.3, 0.42, 0.49, 0.54, 0.68],
  [0.6, 0.62, 0.72, 0.87, 0.93, 0.93],
  [1, 1, 1, 1, 1, 1],
];
const readiness = (s: SeatView) => READY[s.melds.length][Math.min(5, Math.floor(s.discards.length / 3))];

/** For each kind, what discarding it now is likely to cost. `left` counts the tiles of each kind you cannot see. */
function dangers(view: PlayerView, left: number[]): number[] {
  const { rules } = view;
  const cost = KINDS.map(() => 0);
  for (const s of view.seats) {
    if (s.seat === view.you) continue;
    const thrown = countKinds(s.discards);
    const open = s.melds.filter((m) => m.kind >= 0);
    const suits = new Set(open.filter((m) => !isHonour(m.kind)).map((m) => suitOf(m.kind)));
    const oneSuit = open.length >= 2 && suits.size === 1 ? [...suits][0] : null;
    const pongs = open.length >= 2 && open.every((m) => m.type !== 'chi');
    // How many ways each kind could be the tile they need.
    const ways = KINDS.map((k) => {
      let w = left[k] + (left[k] * (left[k] - 1)) / 2;
      if (k < EAST && !pongs) {
        const r = k % 9;
        const run = (a: number, b: number, other: number | null) => {
          if (r + a < 0 || r + a > 8 || r + b < 0 || r + b > 8) return;
          const twoSided = other !== null && r + other >= 0 && r + other <= 8;
          w += left[k + a] * left[k + b] * (twoSided ? (thrown[k + other!] ? 0.3 : 1) : 0.5);
        };
        run(1, 2, 3);
        run(-2, -1, -3);
        run(-1, 1, null);
      }
      if (thrown[k]) w *= 0.2;
      if (oneSuit !== null && !isHonour(k) && suitOf(k) !== oneSuit) w *= 0.4;
      return w;
    });
    const all = ways.reduce((a, b) => a + b, 0) || 1;
    const tai = Math.min(rules.taiLimit, Math.max(rules.minTai, shownTai(s, view.prevailingWind) + (oneSuit !== null || pongs ? 2 : 1)));
    // Without shooter pays all you would have paid one unit anyway.
    const pays = (rules.shooterPaysAll ? 4 : 1) * 2 ** (tai - 1);
    const ready = readiness(s);
    ways.forEach((w, k) => { cost[k] += ready * Math.min(1, (1.4 * w) / all) * pays; });
  }
  return cost;
}

export function hardAction(view: PlayerView): Action {
  const { legal, rules } = view;
  const me = view.seats[view.you];
  const hand = me.hand!;
  const counts = countKinds(hand);
  const seen = countKinds([...hand, ...view.seats.flatMap((s) => [...s.discards, ...s.melds.flatMap((m) => m.tiles)])]);
  const left = seen.map((n) => Math.max(0, 4 - n));
  const unseen = left.reduce((a, b) => a + b, 0) || 1;
  const rounds = Math.ceil(view.tilesLeft / 4);
  const tai = Math.min(rules.taiLimit, Math.max(rules.minTai + 0.7, shownTai(me, view.prevailingWind) + 1.4));
  const prize = 5 * 2 ** (tai - 1) + 3;

  const cost = dangers(view, left);

  /** What a hand that is waiting for a tile is worth. Without `count`, the tiles that help now are guessed. */
  const worth = (held: number[], melds: SetInfo[], d: number, count: boolean) => {
    let useful: number | null = null;
    if (count) {
      useful = 0;
      for (const k of KINDS) {
        if (!left[k] || !near(held, k)) continue;
        held[k]++;
        if (distance(held, melds, view) < d) useful += left[k] * (1 + FROM_OTHERS[d < 1 ? 'win' : held[k] > 2 ? 'pong' : 'chi']);
        held[k]--;
      }
    }
    return prize * winChance(Math.max(0, d), useful, unseen, rounds);
  };

  const bestDiscard = (held: number[], melds: SetInfo[]) => {
    const options = KINDS.filter((k) => held[k]).map((kind) => {
      held[kind]--;
      const d = distance(held, melds, view);
      held[kind]++;
      return { kind, distance: d, points: 0 };
    });
    const nearest = Math.min(...options.map((o) => o.distance));
    for (const o of options) {
      const use = usefulness(held, o.kind, seen);
      held[o.kind]--;
      o.points = worth(held, melds, o.distance, nearest < FAR) - 0.3 * use - cost[o.kind];
      held[o.kind]++;
    }
    return { nearest, ...options.reduce((a, b) => (b.points > a.points ? b : a)) };
  };

  if (view.claimable) {
    const kind = kindOf(view.claimable.tile);
    let best: Action = { type: 'pass' };
    // Passing puts off the next discard, but does not avoid it.
    const later = Math.min(...KINDS.filter((k) => counts[k]).map((k) => cost[k]));
    const now = distance(counts, me.melds, view);
    let most = worth(counts, me.melds, now, true) - later;
    for (const a of legal) {
      if (a.type === 'pass') continue;
      const { after, meld } = claimed(a, kind, counts);
      const melds = [...me.melds, meld];
      let drop;
      if (a.type === 'kong') {
        const d = distance(after, melds, view);
        drop = { nearest: d, points: worth(after, melds, d, true) + (rules.instantPayouts ? 6 : 0) };
      } else drop = bestDiscard(after, melds);
      // Other claims can still pay: a pong or gang may shorten the wait or be safer, but a chi rarely does.
      if (a.type === 'chi' && drop.nearest >= now) continue;
      const points = drop.points + (drop.nearest < now ? CLOSER : 0);
      if (points > most) { best = a; most = points; }
    }
    return best;
  }

  const pass = legal.find((a) => a.type === 'pass');
  if (pass) return pass;
  const choice = bestDiscard(counts, me.melds);
  return kongWithin(choice.nearest, view, distance) ?? { type: 'discard', tile: hand.find((t) => kindOf(t) === choice.kind)! };
}
