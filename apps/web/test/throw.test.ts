import { expect, it } from 'vitest';
import { SEATS, apply, botAction, createGame, viewFor, type PlayerView } from '@sg-table-games/mahjong';
import { newCall } from '../src/changes.js';
import { newThrow } from '../src/Throw.js';

/** A view from seat 0 in which each seat has thrown these tiles */
const view = (discards: number[][], latestDiscard: number | null, over: object = {}) => ({
  you: 0, handNumber: 0, result: null, latestDiscard, drawn: null,
  seats: [0, 1, 2, 3].map((seat) => ({ seat, hand: null, melds: [], bonus: [], discards: discards[seat] ?? [] })), ...over,
}) as unknown as PlayerView;

it('throws a new discard from whoever threw it', () => {
  expect(newThrow(view([], null), view([[8]], 8))).toEqual({ seat: 0, tile: 8 });
  expect(newThrow(view([[8]], 8), view([[8], [], [40]], 40))).toEqual({ seat: 2, tile: 40 });
});

it('throws it only once, however often the view changes after that', () => {
  expect(newThrow(view([[8]], 8), view([[8]], 8, { turn: 1 }))).toBeNull();
  expect(newThrow(view([[8]], 8), view([[]], null))).toBeNull();
});

it('throws nothing for someone who just joined or came back, or across hands', () => {
  expect(newThrow(null, view([[8]], 8))).toBeNull();
  expect(newThrow(view([[8]], 8), view([[40]], 40, { handNumber: 1 }))).toBeNull();
  expect(newThrow(view([[8]], 8), view([[8], [40]], 40, { result: { type: 'draw' } }))).toBeNull();
});

it('leaves the table to a cut-in', () => {
  const was = view([[125]], 125);
  const now = view([[], [], [40]], 40);
  now.seats[2].melds = [{ type: 'pong', tiles: [124, 125, 127] }] as never;
  expect(newThrow(was, now)).toBeNull();
});

it('plays for every discard in a real game, from all four seats, and for nothing else', () => {
  let state = createGame({}, '7'.padStart(64, '0')).state;
  let throws = 0;
  for (let step = 0; step < 400 && state.phase !== 'hand-over' && state.phase !== 'game-over'; step++) {
    const views = SEATS.map((s) => viewFor(state, s));
    const mover = views.find((v) => v.legal.length)!;
    const action = botAction(mover)!;
    const { state: next } = apply(state, mover.you, action);
    for (const was of views) {
      const now = viewFor(next, was.you);
      const thrown = newThrow(was, now);
      expect(thrown).toEqual(action.type === 'discard' && !now.result ? { seat: mover.you, tile: action.tile } : null);
      if (!thrown) continue;
      expect(newCall(was, now)).toBeNull();
      throws++;
    }
    state = next;
  }
  expect(throws).toBeGreaterThan(40);
});
