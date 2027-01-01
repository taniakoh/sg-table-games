import { useState } from 'react';
import { kindOf, type PlayerView, type Seat, type SeatView, type Tile } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { handsShown } from './names.js';

export interface Call {
  seat: Seat;
  type: 'chi' | 'pong' | 'gang' | 'hu';
  /** Left to right. Null is a tile of someone else's concealed gang, which only its owner may see. */
  tiles: (Tile | null)[];
  /** Which of them completes the set, and so moves */
  last: number;
  /** True if that one was somebody else's. Otherwise it came from the caller's own hand. */
  claimed: boolean;
  /** Which of the caller's sets it is. A hu makes none. */
  meld?: number;
  /** Whose hand it came from, for a hu that robs a gang */
  robbed?: Seat;
}

/** One thing that just happened. What to show, play or say about it is up to whoever reads it. */
export type Fact =
  /** A hand began in front of you, with the roll for the first dealer if it opens a game */
  | { type: 'began'; roll: boolean }
  /** Someone took a tile from the wall. Null is a tile that only its owner may see. */
  | { type: 'drew'; seat: Seat; tile: Tile | null }
  | { type: 'threw'; seat: Seat; tile: Tile }
  /** Bonus tiles that were just laid down, or all of them when a hand begins */
  | { type: 'bonus'; tiles: Tile[] }
  /** Tiles that someone just laid down are worth tai by themselves, such as their own wind. `at` is the tile, or which of their sets it is. */
  | { type: 'tai'; seat: Seat; names: string[]; tai: number; at: { tile: Tile } | { meld: number } }
  /** Points changed hands at once, such as for a gang. One change for each seat; a hand that ends has its own bill. */
  | { type: 'paid'; changes: number[] }
  /** A chi, pong, gang or hu */
  | { type: 'called'; call: Call }
  /** The hand ended and nobody won */
  | { type: 'tied' }
  /** Everyone's hands were turned over */
  | { type: 'opened' }
  /** You have a move to make: your own turn, or a tile you may take. Also said when you join or come back. */
  | { type: 'move'; kind: 'turn' | 'choice' }
  /** Something that happened to somebody else's seat. `name` is the person, also when a bot has the seat now. */
  | { type: 'person'; seat: Seat; name: string; news: 'away' | 'bot plays' | 'back' | 'sat' | 'took over' | 'left' | 'got up' | 'next' | 'not next' }
  /** You are the host now */
  | { type: 'host' };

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

/** A hu shows only the tile that won, because the result behind it shows the whole hand. */
function newHu(was: PlayerView, now: PlayerView): Call | null {
  const { result } = now;
  if (was.result || result?.type !== 'win') return null;
  const { winner, tile, from } = result;
  // Eight flowers win without a winning tile, so the last flower stands in for it.
  const last = tile ?? now.seats[winner].bonus.at(-1)!;
  const call = { seat: winner, type: 'hu' as const, tiles: [last], last: 0, claimed: from !== null };
  return from !== null && last !== was.latestDiscard ? { ...call, robbed: from } : call;
}

/** The set or win that was just made, if any */
function newCall(was: PlayerView, now: PlayerView): Call | null {
  if (now.result) return newHu(was, now);
  for (const { seat, melds } of now.seats) {
    const before = was.seats[seat].melds;
    // A new set, or a pong that a fourth tile has made into a gang
    const index = melds.findIndex((m, i) => m.type !== before[i]?.type);
    if (index < 0) continue;
    const { type, tiles, concealed } = melds[index];
    const pong = before[index];
    const claimed = !pong && !concealed;
    const call = { seat, type: type === 'kong' ? 'gang' as const : type, claimed, meld: index };
    if (!tiles.length) return { ...call, tiles: [null, null, null, null], last: 3 };
    const completes = pong ? tiles.find((t) => !pong.tiles.includes(t)) : tiles.find((t) => t === (claimed ? was.latestDiscard : was.drawn));
    const last = completes ?? tiles.at(-1)!;
    if (type === 'chi') return { ...call, tiles, last: tiles.indexOf(last) };
    const rest = tiles.filter((t) => t !== last);
    return type === 'pong' ? { ...call, tiles: [rest[0], last, rest[1]], last: 1 } : { ...call, tiles: [...rest, last], last: 3 };
  }
  return null;
}

function people(was: Snapshot['table'], now: Snapshot['table']): Fact[] {
  const facts: Fact[] = [];
  // Starting or ending a game fills or empties the seats, which is not people coming and going.
  if (was.playing === now.playing) {
    now.seats.forEach((s, i) => {
      const old = was.seats[i];
      if (i === now.you || i === was.you) return;
      const add = (name: string, news: Extract<Fact, { type: 'person' }>['news']) => facts.push({ type: 'person', seat: i as Seat, name, news });
      if (s.name !== null && s.name === old.name) {
        if (s.away && !old.away) add(s.name, 'bot plays');
        else if (!s.connected && old.connected) add(s.name, 'away');
        else if (s.connected && !old.connected) add(s.name, 'back');
      } else if (s.name !== null) {
        add(s.name, old.bot ? 'took over' : 'sat');
      } else if (s.left !== null && s.left !== old.left) {
        add(s.left, 'left');
      } else if (old.name !== null && !s.bot) {
        add(old.name, 'got up');
      }
      if (s.bot && s.next !== old.next && i !== now.waitingFor && i !== was.waitingFor) {
        if (s.next) add(s.next, 'next');
        else add(old.next!, 'not next');
      }
    });
  }
  if (now.youHost && !was.youHost) facts.push({ type: 'host' });
  return facts;
}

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

/** "Animals x2" is the same line as "Animal", worth one more. */
const lineName = (name: string) => name.replace(/s x\d$/, '');

/** Tai that one player's tiles on the table did not earn before: at most one for their bonus tiles and one for each set */
function newTai(old: SeatView | null, now: SeatView): Extract<Fact, { type: 'tai' }>[] {
  const facts: Extract<Fact, { type: 'tai' }>[] = [];
  const fresh = now.bonus.filter((t) => !old?.bonus.includes(t));
  for (const line of now.tai) {
    const name = lineName(line.name);
    const tai = line.tai - (old?.tai.find((l) => lineName(l.name) === name)?.tai ?? 0);
    if (tai <= 0) continue;
    const meld = now.melds.findIndex((m) => m.type !== 'chi' && line.kinds?.includes(m.kind));
    // At the last new tile that counts for it. All four animals name no tiles.
    const tile = fresh.filter((t) => line.kinds?.includes(kindOf(t))).at(-1) ?? fresh.at(-1);
    if (meld < 0 && tile === undefined) continue;
    const same = facts.find(({ at }) => (meld < 0 ? 'tile' in at : 'meld' in at && at.meld === meld));
    if (same) { same.names.push(name); same.tai += tai; }
    else facts.push({ type: 'tai', seat: now.seat, names: [name], tai, at: meld < 0 ? { tile: tile! } : { meld } });
  }
  return facts;
}

/** Points that moved without a win. A new game starts from everyone's first points, and a new hand from where the last one ended. */
function paid(was: PlayerView | null, now: PlayerView): Fact | null {
  if (!was && now.version > 0) return null;
  const changes = now.seats.map((s, i) => s.points - (now.version === 0 ? now.rules.startingPoints : was!.seats[i].points));
  return changes.some((n) => n) ? { type: 'paid', changes } : null;
}

function changesSince(was: Latest | null, { table, game }: Latest): Changes {
  const facts: (Fact | null)[] = was ? people(was.table, table) : [];
  if (!game) return { before: null, facts: facts.filter((f) => f !== null) };
  const before = was?.game && sameHand(was.game, game) ? was.game : null;
  const began = !!was && !before && game.phase === 'turn' && !game.result && unplayed(game);
  const call = before && newCall(before, game);

  if (began) facts.push({ type: 'began', roll: game.version === 0 && !!game.dice });
  if (call) facts.push({ type: 'called', call });
  if (before) facts.push(threw(before, game), drew(before, game));
  const old = before ? bonusTiles(before) : [];
  const bonus = before || began ? bonusTiles(game).filter((t) => !old.includes(t)) : [];
  if (bonus.length) facts.push({ type: 'bonus', tiles: bonus });
  if (!game.result && (before || began)) {
    for (const s of game.seats) facts.push(...newTai(before && before.seats[s.seat], s));
    facts.push(paid(was!.game, game));
  }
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
