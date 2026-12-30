import { PLAYERS, parseAction, type Action, type GameEvent, type PlayerView, type Seat } from './game.js';

export type ClientMessage =
  | { type: 'join'; token: string; instanceId: string }
  | { type: 'action'; id: string; version: number; action: Action }
  | { type: 'lobby'; op: 'sit'; seat: Seat }
  | { type: 'lobby'; op: 'leave' | 'start' | 'ready' };

export interface SeatInfo {
  /** null for an empty seat */
  name: string | null;
  /** Image address, or null to draw a placeholder */
  avatar: string | null;
  bot: boolean;
  connected: boolean;
  /** Ready for the next round */
  ready: boolean;
}

/** Everything the client needs to draw the screen. */
export interface Snapshot {
  table: { you: Seat | null; seats: SeatInfo[] };
  /** null in the lobby, and for anyone without a seat */
  game: PlayerView | null;
  /** When the current timer runs out, on the server's clock; compare it with `now` */
  deadline: number | null;
  now: number;
}

export type ErrorCode =
  | 'bad-message' | 'not-joined' | 'bad-token' | 'not-in-session' | 'wrong-table' | 'not-seated' | 'seat-taken'
  | 'not-now' | 'stale' | 'illegal';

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
        ? { type: 'join', token: m.token, instanceId: m.instanceId }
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
      return m.op === 'leave' || m.op === 'start' || m.op === 'ready' ? { type: 'lobby', op: m.op } : null;
    default:
      return null;
  }
}
