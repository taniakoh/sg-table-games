import { PLAYERS, parseAction, parseLevel, parseRules, type Action, type GameEvent, type PlayerView, type Progress, type Seat } from './game.js';
import { CLAIM_OPTIONS, TURN_OPTIONS, type Settings } from './settings.js';

export type ClientMessage =
  /** `name` counts only at a table joined by link or code. */
  | { type: 'join'; token: string; instanceId: string; name?: string }
  | { type: 'action'; id: string; version: number; action: Action }
  | { type: 'lobby'; op: 'sit'; seat: Seat }
  /** After a game, `start` asks for a new one and `continue` for one more wind. Either waits until everyone wants the same.
   * `leave` during a game gives your seat to a bot. `back` returns a finished game to the lobby */
  | { type: 'lobby'; op: 'leave' | 'start' | 'continue' | 'ready' | 'back' }
  /** After a hand: agree to show everyone's hands, or take it back */
  | { type: 'lobby'; op: 'show'; on: boolean }
  | { type: 'lobby'; op: 'rules'; settings: Settings };

export type { Progress };

export interface SeatInfo {
  /** null for an empty seat */
  name: string | null;
  /** Image address, or null to draw a placeholder */
  avatar: string | null;
  bot: boolean;
  connected: boolean;
  /** Ready for the next round */
  ready: boolean;
  /** What they want after the game: one more wind with the same points, or a new game */
  choice: 'continue' | 'again' | null;
  /** Agrees to show everyone's hands. Bots always do, so for them this says nothing. */
  agreed: boolean;
  /** Gone long enough that a bot is playing for them */
  away: boolean;
  /** Who takes this bot's seat when the next hand starts */
  next: string | null;
  /** Who gave up this seat during the game, until another person takes it */
  left: string | null;
  /** Whoever sits here is the host */
  host: boolean;
}

/** Everything the client needs to draw the screen. */
export interface Snapshot {
  table: {
    you: Seat | null;
    /** Your own name and picture, so a free seat can show how you would look in it */
    me: { name: string; avatar: string | null };
    seats: SeatInfo[];
    /** The host's name, or null while nobody is here */
    host: string | null;
    youHost: boolean;
    /** You may press Start, or choose what to play after a game */
    youStart: boolean;
    /** The bot's seat you will take when the next hand starts */
    waitingFor: Seat | null;
    /** A game is under way, so seats and rules are locked */
    playing: boolean;
    /** How far the game has got, or null in the lobby. Everyone is told, seated or not. */
    progress: Progress | null;
    /** You are back, and a move was made for you while you were gone. True only once for each return. */
    playedForYou: boolean;
    settings: Settings;
    /** What friends can type to join, or null at a Discord table */
    code: string | null;
  };
  /** null in the lobby, and for anyone without a seat */
  game: PlayerView | null;
  /** When the current timer runs out, on the server's clock; compare it with `now` */
  deadline: number | null;
  now: number;
}

export type ErrorCode =
  | 'bad-message' | 'not-joined' | 'bad-token' | 'not-in-session' | 'wrong-table' | 'not-seated' | 'seat-taken'
  | 'not-host' | 'not-now' | 'stale' | 'illegal'
  /** Only at a table joined by link or code */
  | 'no-table' | 'table-full' | 'bad-name';

export type ServerMessage =
  | ({ type: 'view' } & Snapshot)
  | ({ type: 'events'; events: GameEvent[] } & Snapshot)
  /** `id` is the rejected action's ID */
  | { type: 'error'; code: ErrorCode; id?: string };

const MAX_LENGTH = 2000;
const isText = (v: unknown, max: number): v is string => typeof v === 'string' && v.length > 0 && v.length <= max;
const isWhole = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;

/** Returns null unless the message is well formed. Unknown fields are dropped. */
export function parseMessage(raw: string | ArrayBuffer): ClientMessage | null {
  if (typeof raw !== 'string' || raw.length > MAX_LENGTH) return null;
  let m: Record<string, unknown>;
  try {
    m = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof m !== 'object' || m === null) return null;

  switch (m.type) {
    case 'join':
      return isText(m.token, 1000) && isText(m.instanceId, 100)
        ? { type: 'join', token: m.token, instanceId: m.instanceId, ...(isText(m.name, 200) && { name: m.name }) }
        : null;
    case 'action': {
      const action = parseAction(m.action);
      return action && isText(m.id, 64) && isWhole(m.version)
        ? { type: 'action', id: m.id, version: m.version, action }
        : null;
    }
    case 'lobby':
      if (m.op === 'sit') {
        return isWhole(m.seat) && m.seat < PLAYERS ? { type: 'lobby', op: 'sit', seat: m.seat as Seat } : null;
      }
      if (m.op === 'show') return typeof m.on === 'boolean' ? { type: 'lobby', op: 'show', on: m.on } : null;
      if (m.op === 'rules') {
        const settings = parseSettings(m.settings);
        return settings && { type: 'lobby', op: 'rules', settings };
      }
      return m.op === 'leave' || m.op === 'start' || m.op === 'continue' || m.op === 'ready' || m.op === 'back' ? { type: 'lobby', op: m.op } : null;
    default:
      return null;
  }
}

function parseSettings(value: unknown): Settings | null {
  if (typeof value !== 'object' || value === null) return null;
  // A page opened before bots had levels does not send one.
  const { rules, turn, claim, bots = 'normal' } = value as Record<string, unknown>;
  const parsed = parseRules(rules);
  const level = parseLevel(bots);
  return parsed && level && TURN_OPTIONS.includes(turn as number | null) && CLAIM_OPTIONS.includes(claim as number)
    ? { rules: parsed, turn: turn as number | null, claim: claim as number, bots: level }
    : null;
}
