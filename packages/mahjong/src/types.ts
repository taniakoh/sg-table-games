import type { Kind, Tile } from './tiles.js';

export type Seat = 0 | 1 | 2 | 3;
export const SEATS: readonly Seat[] = [0, 1, 2, 3];

/** Two dice, each 1 to 6 */
export type Dice = [number, number];

export interface HouseRules {
  minTai: number;
  taiLimit: number;
  /** true: the discarder pays for everyone */
  shooterPaysAll: boolean;
  instantPayouts: boolean;
  /** Extra tai for a hand with no claimed sets: 0 or 1 */
  concealedHandTai: number;
  /** 1 = East only, 4 = full game */
  winds: number;
  startingPoints: number;
}

export const DEFAULT_RULES: HouseRules = {
  minTai: 1,
  taiLimit: 5,
  shooterPaysAll: true,
  instantPayouts: true,
  concealedHandTai: 0,
  winds: 1,
  startingPoints: 1000,
};

/** What a table may choose from. */
export const RULE_OPTIONS: { [K in keyof HouseRules]: readonly HouseRules[K][] } = {
  minTai: [1, 2, 3],
  taiLimit: [5, 8, 10],
  shooterPaysAll: [true, false],
  instantPayouts: [true, false],
  concealedHandTai: [0, 1],
  winds: [1, 4],
  startingPoints: [500, 1000, 2000],
};

export interface Meld {
  type: 'chi' | 'pong' | 'kong';
  /** Lowest kind in the set */
  kind: Kind;
  tiles: Tile[];
  concealed: boolean;
  from: Seat | null;
}

export interface PlayerState {
  points: number;
  hand: Tile[];
  melds: Meld[];
  bonus: Tile[];
  discards: Tile[];
  /** Kinds this player cannot claim for hu, pong or kong until after their next turn */
  barred: Kind[];
}

export type Action =
  | { type: 'discard'; tile: Tile }
  | { type: 'hu' }
  | { type: 'chi'; tiles: [Tile, Tile] }
  | { type: 'pong' }
  | { type: 'kong'; kind: Kind }
  | { type: 'pass' };

export interface TaiLine {
  name: string;
  tai: number;
  /** What is printed on the tiles that earned it, where it is down to a few tiles and not the whole hand */
  kinds?: Kind[];
}

export interface PendingClaim {
  type: 'discard' | 'added-kong' | 'concealed-kong';
  tile: Tile;
  from: Seat;
  options: Partial<Record<Seat, Action[]>>;
  responses: Partial<Record<Seat, Action>>;
}

export type HandResult =
  | { type: 'draw' }
  | {
      type: 'win';
      winner: Seat;
      /** null for an eight-flowers win */
      tile: Tile | null;
      /** null for a self-draw */
      from: Seat | null;
      tai: number;
      lines: TaiLine[];
      /** The concealed tiles and the winning tile as they were scored: each set, then the pair. Left out if the hand is not made of sets. */
      sets?: Tile[][];
      /** Change in points for each seat */
      payments: number[];
    };

/** The highest-scoring win so far. The first one keeps the title if another equals it. */
export interface BestHand { seat: Seat; handNumber: number; tai: number; lines: TaiLine[] }

export interface GameState {
  rules: HouseRules;
  seed: string;
  /** Goes up by one with every accepted action */
  version: number;
  handNumber: number;
  /** 0 East to 3 North */
  prevailingWind: number;
  dealer: Seat;
  /** The roll that picked the first dealer. Missing from games saved before there were dice. */
  dice?: Dice;
  /** How many times the deal has passed in this wind */
  dealPasses: number;
  /** The wind that ends the game, once people have played on past the house rules */
  finalWind?: number;
  wall: Tile[];
  phase: 'turn' | 'claim' | 'hand-over' | 'game-over';
  turn: Seat;
  /** Tile just drawn by the player in turn; null after a chi or pong */
  drawn: Tile | null;
  drawnAsReplacement: boolean;
  discardCount: number;
  /** Any chi, pong or kong so far this hand */
  interrupted: boolean;
  claim: PendingClaim | null;
  players: PlayerState[];
  result: HandResult | null;
  /** Missing from games saved before this was recorded */
  best?: BestHand | null;
  /** The last tile discarded this hand, until somebody claims it. Missing from older saved games. */
  latestDiscard?: Tile | null;
}

export type GameEvent =
  | { type: 'rolled'; dice: Dice; dealer: Seat }
  | { type: 'hand-started'; handNumber: number; dealer: Seat; prevailingWind: number }
  | { type: 'drew'; seat: Seat; tile: Tile | null; replacement: boolean }
  | { type: 'bonus'; seat: Seat; tile: Tile }
  | { type: 'instant-payout'; seat: Seat; reason: string; each: number }
  | { type: 'discarded'; seat: Seat; tile: Tile }
  | { type: 'claimed'; seat: Seat; meld: Meld }
  | { type: 'kong'; seat: Seat; meld: Meld }
  | { type: 'hand-ended'; result: HandResult }
  | { type: 'game-ended'; points: number[] };

export class IllegalAction extends Error {}
