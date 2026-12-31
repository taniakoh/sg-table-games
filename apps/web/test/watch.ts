import { SEATS, apply, botAction, createGame, viewFor, type Action, type GameState, type PlayerView, type Seat } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { START, follow, type Changes, type Fact } from '../src/changes.js';

const NOBODY = { seats: [], playing: true } as unknown as Snapshot['table'];

/** One player's screen, from before they join. Each call gives what just happened on it. */
export function screen() {
  let last = START;
  return {
    see: (game: PlayerView | null, table = NOBODY): Changes => (last = follow(last, { table, game }, true)).changes,
    /** The last view stays on the screen while the connection is lost. */
    drop: (): Changes => (last = follow(last, last.current && { ...last.current }, false)).changes,
    again: (): Changes => (last = follow(last, last.current, last.live)).changes,
  };
}

/** What happened between two views for someone who was there for both */
export function between(was: PlayerView | null, now: PlayerView | null): Changes {
  const s = screen();
  s.see(was);
  return s.see(now);
}

export const types = ({ facts }: Changes): Fact['type'][] => facts.map((f) => f.type);

/** Plays a hand between bots, and gives every step as each seat sees it. */
export function* hand(seed: number, choose = (view: PlayerView): Action => botAction(view)!): Generator<{ was: PlayerView; now: PlayerView; mover: Seat; action: Action; before: GameState; after: GameState }> {
  let state = createGame({}, seed.toString(16).padStart(64, '0')).state;
  while (state.phase === 'turn' || state.phase === 'claim') {
    const views = SEATS.map((s) => viewFor(state, s));
    const mover = views.find((v) => v.legal.length)!;
    const action = choose(mover);
    const { state: next } = apply(state, mover.you, action);
    for (const was of views) yield { was, now: viewFor(next, was.you), mover: mover.you, action, before: state, after: next };
    state = next;
  }
}
