import { DEFAULT_RULES, botAction, createGame, nextHand, viewFor, type GameState, type Seat } from '@sg-table-games/mahjong';
import { expect, it } from 'vitest';
import { act, openingOf } from '../src/game.js';

const SEED = '1a'.repeat(32);

/** Bots play until the hand is over. Nothing they do on the way has an opening. */
function playOut(state: GameState): GameState {
  while (state.phase === 'turn' || state.phase === 'claim') {
    let moved = false;
    for (const seat of [0, 1, 2, 3] as Seat[]) {
      const action = botAction(viewFor(state, seat));
      const step = action && act(state, seat, action);
      if (!step) continue;
      expect(openingOf(step)).toBe(null);
      state = step.state;
      moved = true;
      break;
    }
    if (!moved) throw new Error('Nobody can move');
  }
  return state;
}

it('opens a game with the dice and the deal, and a later hand with the deal only', () => {
  const first = createGame(DEFAULT_RULES, SEED);
  expect(openingOf(first)).toBe('opening');
  const second = nextHand(playOut(first.state));
  expect(second.state.phase).toBe('turn');
  expect(openingOf(second)).toBe('deal');
});

it('has none if the hand ends while it is dealt', () => {
  const step = createGame(DEFAULT_RULES, SEED);
  expect(openingOf({ ...step, state: { ...step.state, phase: 'hand-over' } })).toBe(null);
});
