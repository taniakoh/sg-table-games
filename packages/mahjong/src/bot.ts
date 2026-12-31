import { claimed, distance, kongWithin, shanten, usefulness, type Measure, type SetInfo } from './distance.js';
import { hardAction } from './hard.js';
import { EAST, countKinds, kindOf, type Kind } from './tiles.js';
import type { Action } from './types.js';
import type { PlayerView } from './view.js';

export const BOT_LEVELS = ['easy', 'normal', 'hard'] as const;
export type BotLevel = (typeof BOT_LEVELS)[number];

/** A beginner aims for any four sets and a pair, and forgets that they need tai. */
const anyHand: Measure = (counts, melds) => shanten(counts, 4 - melds.length);

function bestDiscard(counts: number[], melds: SetInfo[], view: PlayerView, measure: Measure): { kind: Kind; distance: number } {
  const seen = countKinds(view.seats.flatMap((s) => [...s.discards, ...s.melds.flatMap((m) => m.tiles)]));
  let best = { kind: -1, distance: Infinity };
  let bestUse = Infinity;
  for (let k = 0; k < 34; k++) {
    if (!counts[k]) continue;
    const use = usefulness(counts, k, seen);
    counts[k]--;
    const d = measure(counts, melds, view);
    counts[k]++;
    if (d < best.distance || (d === best.distance && use < bestUse)) {
      best = { kind: k, distance: d };
      bestUse = use;
    }
  }
  return best;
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
export function botAction(view: PlayerView, level: BotLevel = 'normal'): Action | null {
  const { legal } = view;
  if (!legal.length) return null;
  const hu = legal.find((a) => a.type === 'hu');
  if (hu) return hu;
  if (level === 'hard') return hardAction(view);
  const measure = level === 'easy' ? anyHand : distance;

  const me = view.seats[view.you];
  const hand = me.hand!;
  const counts = countKinds(hand);

  if (view.claimable) {
    const kind = kindOf(view.claimable.tile);
    let best: Action = { type: 'pass' };
    let bestDistance = measure(counts, me.melds, view);
    for (const a of legal) {
      if (a.type === 'pass' || (level === 'easy' && overlooked(a, kind, counts))) continue;
      const { after, meld } = claimed(a, kind, counts);
      const melds = [...me.melds, meld];
      const d = a.type === 'kong' ? measure(after, melds, view) : bestDiscard(after, melds, view, measure).distance;
      if (d < bestDistance) { best = a; bestDistance = d; }
    }
    return best;
  }

  const pass = legal.find((a) => a.type === 'pass');
  if (pass) return pass;
  const choice = bestDiscard(counts, me.melds, view, measure);
  const kong = kongWithin(choice.distance, view, measure);
  return kong ?? { type: 'discard', tile: hand.find((t) => kindOf(t) === choice.kind)! };
}
