import { claimed, distance, kongWithin, shanten, usefulness, type Measure, type SetInfo } from './distance.js';
import { hardAction } from './hard.js';
import { EAST, countKinds, kindOf, type Kind } from './tiles.js';
import type { Action } from './types.js';
import type { PlayerView } from './view.js';

export const BOT_LEVELS = ['easy', 'normal', 'hard'] as const;
export type BotLevel = (typeof BOT_LEVELS)[number];
/** Steady is Normal without the slips. Nobody can choose it: it plays for people who lost their connection. */
export type BotSkill = BotLevel | 'steady';

/** How often a bot misses a claim it wants, and how often it throws a tile that sets it back. */
const SLIPS: Record<'easy' | 'normal', { claim: number; discard: number }> = {
  easy: { claim: 0.3, discard: 0.25 },
  normal: { claim: 0.2, discard: 0.15 },
};

/** An even-looking number from 0 to 1, made only from the bot's own tiles and the tile it may claim, so the same view always gives the same one. */
function luck(view: PlayerView): number {
  let h = 0x811c9dc5;
  for (const t of [...view.seats[view.you].hand!, view.claimable?.tile ?? 255]) h = Math.imul(h ^ t, 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 0x100000000;
}

/** A beginner aims for any four sets and a pair, and forgets that they need tai. */
const anyHand: Measure = (counts, melds) => shanten(counts, 4 - melds.length);

interface Discard { kind: Kind; distance: number; use: number }

/** Every kind the bot could throw, best first. */
function discards(counts: number[], melds: SetInfo[], view: PlayerView, measure: Measure): Discard[] {
  const seen = countKinds(view.seats.flatMap((s) => [...s.discards, ...s.melds.flatMap((m) => m.tiles)]));
  const options: Discard[] = [];
  for (let k = 0; k < 34; k++) {
    if (!counts[k]) continue;
    const use = usefulness(counts, k, seen);
    counts[k]--;
    options.push({ kind: k, distance: measure(counts, melds, view), use });
    counts[k]++;
  }
  return options.sort((a, b) => a.distance - b.distance || a.use - b.use);
}

/** A tile that looks fair to throw but sets the hand back a little. A bot that is ready to win does not slip. */
function slip(options: Discard[]): Discard {
  const [best] = options;
  if (best.distance <= 0) return best;
  return options.find((o) => o.distance > best.distance && o.distance <= best.distance + 1) ?? best;
}

/** Claims a beginner does not notice: a chi that fills a gap, and a pong of tiles that also sit next to others. */
function overlooked(a: Action, kind: Kind, counts: number[]): boolean {
  if (a.type === 'chi') {
    const [x, y] = a.tiles.map(kindOf);
    return Math.min(x, y) < kind && kind < Math.max(x, y);
  }
  if (a.type !== 'pong' || kind >= EAST) return false;
  const r = kind % 9;
  return (r > 0 && counts[kind - 1] > 0) || (r < 8 && counts[kind + 1] > 0);
}

/**
 * Picks a move from what the player can see. Returns null if it has nothing to do.
 * Every level calls hu whenever it can, and always makes the same move from the same view.
 */
export function botAction(view: PlayerView, level: BotSkill = 'normal'): Action | null {
  const { legal } = view;
  if (!legal.length) return null;
  const hu = legal.find((a) => a.type === 'hu');
  if (hu) return hu;
  if (level === 'hard') return hardAction(view);
  const measure = level === 'easy' ? anyHand : distance;
  const slips = level === 'steady' ? { claim: 0, discard: 0 } : SLIPS[level];

  const me = view.seats[view.you];
  const hand = me.hand!;
  const counts = countKinds(hand);

  if (view.claimable) {
    if (luck(view) < slips.claim) return { type: 'pass' };
    const kind = kindOf(view.claimable.tile);
    let best: Action = { type: 'pass' };
    let bestDistance = measure(counts, me.melds, view);
    for (const a of legal) {
      if (a.type === 'pass' || (level === 'easy' && overlooked(a, kind, counts))) continue;
      const { after, meld } = claimed(a, kind, counts);
      const melds = [...me.melds, meld];
      const d = a.type === 'kong' ? measure(after, melds, view) : discards(after, melds, view, measure)[0].distance;
      if (d < bestDistance) { best = a; bestDistance = d; }
    }
    return best;
  }

  const pass = legal.find((a) => a.type === 'pass');
  if (pass) return pass;
  const options = discards(counts, me.melds, view, measure);
  const kong = kongWithin(options[0].distance, view, measure);
  if (kong) return kong;
  const choice = luck(view) < slips.discard ? slip(options) : options[0];
  return { type: 'discard', tile: hand.find((t) => kindOf(t) === choice.kind)! };
}
