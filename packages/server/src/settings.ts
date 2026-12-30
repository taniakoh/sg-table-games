import type { HouseRules } from '@sg-table-games/mahjong';

/** Chosen by the host before the first hand. Times are in milliseconds. */
export interface Settings {
  /** The game's own options. The server only passes them on. */
  rules: HouseRules;
  /** null for no limit */
  turn: number | null;
  claim: number;
}

export const TURN_OPTIONS: readonly (number | null)[] = [10_000, 20_000, 40_000, null];
export const CLAIM_OPTIONS: readonly number[] = [5_000, 8_000, 12_000, 15_000];
