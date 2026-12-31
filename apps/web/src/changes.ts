import { useState } from 'react';
import type { PlayerView, Seat, Tile } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { newCall, type Call } from './Callout.js';
import { handsShown } from './names.js';

/** One thing that just happened. What to show, play or say about it is up to whoever reads it. */
export type Fact =
  /** A hand began in front of you, with the roll for the first dealer if it opens a game */
  | { type: 'began'; roll: boolean }
  /** Someone took a tile from the wall. Null is a tile that only its owner may see. */
  | { type: 'drew'; seat: Seat; tile: Tile | null }
  | { type: 'threw'; seat: Seat; tile: Tile }
  /** Bonus tiles that were just laid down, or all of them when a hand begins */
  | { type: 'bonus'; tiles: Tile[] }
  /** A chi, pong, gang or hu */
  | { type: 'called'; call: Call }
  /** The hand ended and nobody won */
  | { type: 'tied' }
  /** Everyone's hands were turned over */
  | { type: 'opened' }
  /** You have a move to make: your own turn, or a tile you may take. Also said when you join or come back. */
  | { type: 'move'; kind: 'turn' | 'choice' };

export interface Changes {
  /** The view before this one, if it was of the same hand. Null for someone who has only now joined or come back. */
  before: PlayerView | null;
  facts: Fact[];
}

type Latest = Pick<Snapshot, 'table' | 'game'>;
/** What was last on the screen, and what was new in it */
export interface Followed { current: Latest | null; live: boolean; changes: Changes }

export const QUIET: Changes = { before: null, facts: [] };
export const START: Followed = { current: null, live: false, changes: QUIET };

/** The first fact of one type, if it happened. */
export const found = <T extends Fact['type']>({ facts }: Changes, type: T) =>
  facts.find((f): f is Extract<Fact, { type: T }> => f.type === type);

/** True until the first move of a hand */
export const unplayed = (game: PlayerView) => game.latestDiscard === null && !game.seats.some((s) => s.discards.length || s.melds.length);

const bonusTiles = (game: PlayerView) => game.seats.flatMap((s) => s.bonus);
const yourTurn = (game: PlayerView) => game.phase === 'turn' && game.turn === game.you;

/** A game of one hand can be followed by another one with the same number. */
const sameHand = (was: PlayerView, now: PlayerView) =>
  was.handNumber === now.handNumber && (was.phase !== 'game-over' || now.phase === 'game-over');

function threw(was: PlayerView, now: PlayerView): Fact | null {
  const tile = now.latestDiscard;
  if (now.result || tile === null || tile === was.latestDiscard) return null;
  const thrower = now.seats.find((s) => s.discards.at(-1) === tile);
  return thrower ? { type: 'threw', seat: thrower.seat, tile } : null;
}

function drew(was: PlayerView, now: PlayerView): Fact | null {
  if (now.result) return null;
  if (now.drawn !== null) return now.drawn === was.drawn ? null : { type: 'drew', seat: now.you, tile: now.drawn };
  // A claim also leaves someone with a tile to throw, but it does not add one to their hand.
  const other = now.seats.find((s) => s.seat !== now.you && s.handCount === was.seats[s.seat].handCount + 1);
  return other ? { type: 'drew', seat: other.seat, tile: null } : null;
}

function move(was: PlayerView | null, now: PlayerView, called: boolean): Fact | null {
  if (!now.legal.length) return null;
  if (!yourTurn(now)) return was?.legal.length ? null : { type: 'move', kind: 'choice' };
  // Your turn also starts straight after you pass. After you take a tile it is no news, because you just moved.
  return !was?.legal.length || (!yourTurn(was) && !called) ? { type: 'move', kind: 'turn' } : null;
}

function changesSince(was: Latest | null, { game }: Latest): Changes {
  if (!game) return QUIET;
  const before = was?.game && sameHand(was.game, game) ? was.game : null;
  const began = !!was && !before && game.phase === 'turn' && !game.result && unplayed(game);
  const call = before && newCall(before, game);

  const facts: (Fact | null)[] = [];
  if (began) facts.push({ type: 'began', roll: game.version === 0 && !!game.dice });
  if (call) facts.push({ type: 'called', call });
  if (before) facts.push(threw(before, game), drew(before, game));
  const old = before ? bonusTiles(before) : [];
  const bonus = before || began ? bonusTiles(game).filter((t) => !old.includes(t)) : [];
  if (bonus.length) facts.push({ type: 'bonus', tiles: bonus });
  if (before && !before.result && game.result?.type === 'draw') facts.push({ type: 'tied' });
  if (before && handsShown(game) && !handsShown(before)) facts.push({ type: 'opened' });
  facts.push(move(before, game, !!call));
  return { before, facts: facts.filter((f) => f !== null) };
}

/**
 * Takes in what is on the screen now. A drop makes everything before it old news, so the first view after one is
 * treated like joining: nothing in it just happened, but you may have a move to make.
 */
export function follow(last: Followed, current: Latest | null, live: boolean): Followed {
  if (last.current === current && last.live === live) return last;
  return { current, live, changes: live && current ? changesSince(last.live ? last.current : null, current) : QUIET };
}

/** What just happened at the table. A new object for every message, and the same one until the next. */
export function useChanges(current: Latest | null, live: boolean): Changes {
  const [last, setLast] = useState(START);
  const next = follow(last, current, live);
  // React starts this render again at once, before anything is drawn.
  if (next !== last) setLast(next);
  return next.changes;
}
