type Range = [min: number, max: number];

/** Milliseconds. Set in wrangler.jsonc. */
export interface Timings {
  /** The defaults for turns and claims. The host can change them for a table. */
  turn: number;
  claim: number;
  /** How long the next hand waits for people who have not pressed Ready */
  ready: number;
  /** At least this much of it is left once everyone's hand is shown, so that there is time to look */
  look: number;
  /** Added to the first move of a game, while the dice and the deal are shown, so that they cost nobody their time */
  opening: number;
  /** The same for the first move of every later hand, which has only a short deal */
  deal: number;
  /** How long bots appear to think */
  bot: Range;
  /** How long the result of a discard is held back from everyone */
  pause: Range;
  /** How long a seat is held for someone who dropped, before a bot plays it */
  hold: number;
  /** How long it is held for someone who closed the game, in case it was only a reload, before they lose it */
  exit: number;
  /** How long a table is kept once everyone has gone */
  empty: number;
  /** A connection that has sent nothing for this long is treated as dropped */
  silent: number;
}

/** An alarm this late means the server was down, not that the player was slow. */
const LATE = 2_000;

/** The deadline to use when a table is loaded. If it passed while the server was down, players get the time again. */
export const resumeDeadline = (deadline: number, limit: number, now: number): number =>
  now - deadline > LATE ? now + limit : deadline;

export function between([min, max]: Range): number {
  const [r] = crypto.getRandomValues(new Uint32Array(1));
  return min + Math.floor((r / 2 ** 32) * (max - min + 1));
}
