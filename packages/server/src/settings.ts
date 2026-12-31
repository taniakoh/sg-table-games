import type { BotLevel, BotSkill, HouseRules } from '@sg-table-games/mahjong';

/** Chosen by the host before the first hand. Times are in milliseconds. */
export interface Settings {
  /** The game's own options. The server only passes them on. */
  rules: HouseRules;
  /** null for no limit */
  turn: number | null;
  claim: number;
  /** How well bots play in the seats nobody took or somebody left */
  bots: BotLevel;
}

export const TURN_OPTIONS: readonly (number | null)[] = [10_000, 20_000, 40_000, null];
export const CLAIM_OPTIONS: readonly number[] = [5_000, 8_000, 12_000, 15_000];

/** The host's choices, with the usual value for anything missing: nothing chosen yet, or a table saved before the choice existed. */
export const withDefaults = (chosen: Partial<Settings> | null, usual: Settings): Settings => ({ ...usual, ...chosen });

/** Someone who dropped may come back, so the bot playing for them is Steady, whatever the table chose. It makes no slips on purpose, so dropping out costs them little. */
export const levelFor = (dropped: boolean, settings: Settings): BotSkill => (dropped ? 'steady' : settings.bots);
