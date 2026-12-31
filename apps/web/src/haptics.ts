import type { Cue } from './sound.js';

/** What the phone does in your hand. Android only: iPhones have no `vibrate`. */
export type Buzz = 'pick' | 'discard' | 'start' | 'chi' | 'pong' | 'gang' | 'hu' | 'choice' | 'turn';

/** Milliseconds until the word of a call slams down. It follows SLAMS in sound.ts. */
const SLAMS = 400;
/** Milliseconds on, off, on and so on. A call is still for a moment first, then knocks as its word lands, as often as its tune does. */
const PATTERNS: Record<Buzz, number[]> = {
  pick: [20],
  discard: [45],
  start: [45],
  chi: [0, SLAMS, 40, 40, 40, 40, 40],
  pong: [0, SLAMS, 50, 50, 50, 50, 50],
  gang: [0, SLAMS, 50, 40, 50, 40, 50, 40, 50],
  hu: [0, SLAMS, 50, 60, 50, 60, 250],
  // Light, because a claim is only an offer
  choice: [30, 60, 30],
  // Twice, like the bell
  turn: [80, 120, 80],
};

/** What to feel when the view changes, if anything. Other people's discards and drawn hands are left out, so that a buzz always means something. */
export function buzzFor(cues: Cue[]): Buzz | null {
  // A new buzz cuts off the one before, so only what you have to act on is kept.
  for (const cue of ['turn', 'choice', 'hu', 'gang', 'pong', 'chi'] as const) if (cues.includes(cue)) return cue;
  return null;
}

/** Computers can have `vibrate` too, with nothing to shake. */
export const canBuzz = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && matchMedia('(pointer: coarse)').matches;

const KEY = 'haptics';
let on = read();
const listeners = new Set<() => void>();

/** Storage can be blocked inside Discord. The choice then lasts until the game is closed. */
function read(): boolean {
  try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; }
}

export const hapticsOn = () => on;
export const onHapticsChange = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

export function setHaptics(value: boolean) {
  on = value;
  try { localStorage.setItem(KEY, value ? 'on' : 'off'); } catch { /* see read() */ }
  listeners.forEach((f) => f());
  if (value) buzz('discard');
  else if (canBuzz) navigator.vibrate(0);
}

/** The browser ignores this until the first tap. */
export function buzz(kind: Buzz | null) {
  if (kind && on && canBuzz) navigator.vibrate(PATTERNS[kind]);
}
