import { DEAD_WALL, availableWin, lastDealer, legalActions, seatWind } from './engine.js';
import { shownLines, type Score } from './score.js';
import { kindOf, type Tile } from './tiles.js';
import {
  SEATS, type Action, type BestHand, type Dice, type GameEvent, type GameState, type HandResult, type HouseRules, type Meld, type Seat, type TaiLine,
} from './types.js';

export interface SeatView {
  seat: Seat;
  wind: number;
  points: number;
  handCount: number;
  /** Your own tiles, the winner's once the hand is over, or everyone's if they agreed to show them. Otherwise null. */
  hand: Tile[] | null;
  /** An opponent's concealed kong has kind -1 and no tiles */
  melds: Meld[];
  bonus: Tile[];
  discards: Tile[];
  /** What their sets and bonus tiles on the table are worth already. Leaves out a concealed kong that you may not see. */
  tai: TaiLine[];
}

export interface PlayerView {
  you: Seat;
  version: number;
  rules: HouseRules;
  handNumber: number;
  prevailingWind: number;
  dealer: Seat;
  /** Who deals last, once they are the dealer or will be next. The game ends when somebody else wins. */
  lastDealer: Seat | null;
  /** The roll that picked the first dealer, or null in a game saved before there were dice */
  dice: Dice | null;
  phase: GameState['phase'];
  turn: Seat;
  drawn: Tile | null;
  /** Tiles still to be drawn before the hand is a draw */
  tilesLeft: number;
  /** The tile you may claim */
  claimable: { tile: Tile; from: Seat } | null;
  /** The last tile discarded, while it is still on the table */
  latestDiscard: Tile | null;
  legal: Action[];
  /** Tai you would score by choosing hu now */
  winning: Omit<Score, 'sets'> | null;
  seats: SeatView[];
  result: HandResult | null;
  /** The biggest win of the game so far */
  best: BestHand | null;
}

const hideKong = (m: Meld): Meld => ({ ...m, kind: -1, tiles: [] });

/**
 * Everything one player is allowed to know. Send this to clients, never GameState.
 * `showAll` opens every hand, concealed kongs included. It does nothing until the hand is over.
 */
export function viewFor(state: GameState, seat: Seat, showAll = false): PlayerView {
  const legal = legalActions(state, seat);
  const win = availableWin(state, seat);
  const over = state.phase === 'hand-over' || state.phase === 'game-over';
  const winner = state.result?.type === 'win' ? state.result.winner : null;
  return {
    you: seat,
    version: state.version,
    rules: { ...state.rules },
    handNumber: state.handNumber,
    prevailingWind: state.prevailingWind,
    dealer: state.dealer,
    lastDealer: lastDealer(state),
    dice: state.dice ?? null,
    phase: state.phase,
    turn: state.turn,
    drawn: state.turn === seat && state.phase === 'turn' ? state.drawn : null,
    tilesLeft: Math.max(0, state.wall.length - DEAD_WALL),
    claimable: state.claim && legal.length ? { tile: state.claim.tile, from: state.claim.from } : null,
    latestDiscard: state.latestDiscard ?? null,
    legal,
    winning: win && { tai: win.tai, lines: win.lines },
    seats: SEATS.map((s) => {
      const p = state.players[s];
      const open = s === seat || (over && (showAll || s === winner));
      return {
        seat: s,
        wind: seatWind(state, s),
        points: p.points,
        handCount: p.hand.length,
        hand: open ? p.hand.slice() : null,
        melds: p.melds.map((m) => (m.concealed && !open ? hideKong(m) : { ...m, tiles: m.tiles.slice() })),
        bonus: p.bonus.slice(),
        discards: p.discards.slice(),
        tai: shownLines(p.melds.filter((m) => open || !m.concealed), p.bonus.map(kindOf), seatWind(state, s), state.prevailingWind),
      };
    }),
    result: state.result,
    best: state.best ?? null,
  };
}

/** Removes hidden tiles from an event before it is sent to a player. */
export function eventFor(event: GameEvent, seat: Seat): GameEvent {
  if (event.type === 'drew' && event.seat !== seat) return { ...event, tile: null };
  if (event.type === 'kong' && event.meld.concealed && event.seat !== seat) return { ...event, meld: hideKong(event.meld) };
  return event;
}
