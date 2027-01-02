/**
 * The only file that knows which game is being played. Everything else in the
 * server treats states, actions, events and views as opaque values.
 */
import {
  BOT_LEVELS, DEFAULT_RULES, IllegalAction, RULE_OPTIONS, SEATS, apply, botAction, createGame, eventFor, legalActions, newSeed, nextHand, playOn, timeoutAction, viewFor,
  type Action, type BotLevel, type BotSkill, type GameEvent, type GameState, type HouseRules, type PlayerView, type Seat, type Step,
} from '@sg-table-games/mahjong';

export type { Action, BotLevel, BotSkill, GameEvent, GameState, HouseRules, PlayerView, Seat, Step };

export const PLAYERS = SEATS.length;

export { DEFAULT_RULES, newSeed };

/** Returns null unless every rule is one of its options. */
export function parseRules(value: unknown): HouseRules | null {
  if (typeof value !== 'object' || value === null) return null;
  const given = value as Record<string, unknown>;
  const rules: Record<string, unknown> = {};
  for (const [key, options] of Object.entries(RULE_OPTIONS)) {
    if (!(options as readonly unknown[]).includes(given[key])) return null;
    rules[key] = given[key];
  }
  return rules as unknown as HouseRules;
}

/** Returns null unless it is one of the levels. */
export const parseLevel = (value: unknown): BotLevel | null => BOT_LEVELS.find((level) => level === value) ?? null;

export const start = (rules: HouseRules, seed: string): Step => createGame(rules, seed);
export const nextRound = (state: GameState): Step => nextHand(state);
/** One more wind after a finished game, keeping the points */
export const continued = (state: GameState): Step => playOn(state);
export type Progress = Pick<GameState, 'prevailingWind' | 'handNumber'>;
/** How far the game has got, for people without a seat. It must hold nothing about anybody's tiles. */
export const progress = ({ prevailingWind, handNumber }: GameState): Progress => ({ prevailingWind, handNumber });

export const versionOf = (state: GameState): number => state.version;

/** Returns null if the action is not allowed. */
export function act(state: GameState, seat: Seat, action: Action): Step | null {
  try {
    return apply(state, seat, action);
  } catch (e) {
    if (e instanceof IllegalAction) return null;
    throw e;
  }
}

export const canAct = (state: GameState, seat: Seat): boolean => legalActions(state, seat).length > 0;
export const timeout = (state: GameState, seat: Seat): Action | null => timeoutAction(state, seat);
/** A bot sees only what a person in its seat would see. */
export const bot = (state: GameState, seat: Seat, level: BotSkill): Action | null => botAction(viewFor(state, seat), level);

/** Which timer applies now. */
export function stage(state: GameState): 'turn' | 'claim' | 'round-over' | 'game-over' {
  return state.phase === 'hand-over' ? 'round-over' : state.phase;
}

/** True if the only change is that one player answered a claim others are still answering. */
export const samePrompt = (before: GameState, after: GameState): boolean =>
  before.phase === 'claim' && after.phase === 'claim';

/** True if how soon the result arrives could reveal that somebody is able to claim. */
export const needsPause = (before: GameState, action: Action): boolean =>
  before.phase === 'turn' && (action.type === 'discard' || action.type === 'kong');

/** What everyone is shown before the first move: the dice and the deal in a new game, only the deal in a later hand. A hand that ends while it is dealt goes straight to its result. */
export function openingOf({ state, events }: Step): 'opening' | 'deal' | null {
  if (stage(state) !== 'turn') return null;
  if (events.some((e) => e.type === 'rolled')) return 'opening';
  return events.some((e) => e.type === 'hand-started') ? 'deal' : null;
}

/** `showAll` opens everyone's hand, once the round is over. */
export const view = (state: GameState, seat: Seat, showAll: boolean): PlayerView => viewFor(state, seat, showAll);
export const filterEvent = (event: GameEvent, seat: Seat): GameEvent => eventFor(event, seat);

/** Checks the shape only. Whether the move is allowed is for `act`. */
export function parseAction(value: unknown): Action | null {
  if (typeof value !== 'object' || value === null) return null;
  const a = value as Record<string, unknown>;
  const whole = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0;
  switch (a.type) {
    case 'hu':
    case 'pong':
    case 'pass':
      return { type: a.type };
    case 'discard':
      return whole(a.tile) ? { type: 'discard', tile: a.tile } : null;
    case 'kong':
      return whole(a.kind) ? { type: 'kong', kind: a.kind } : null;
    case 'chi':
      return Array.isArray(a.tiles) && a.tiles.length === 2 && a.tiles.every(whole)
        ? { type: 'chi', tiles: [a.tiles[0], a.tiles[1]] }
        : null;
    default:
      return null;
  }
}
