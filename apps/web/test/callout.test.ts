import { expect, it } from 'vitest';
import type { PlayerView } from '@sg-table-games/mahjong';
import { newPong } from '../src/Callout.js';

const pong = { type: 'pong', tiles: [124, 125, 127] };
const chi = { type: 'chi', tiles: [12, 16, 20] };
const kong = { type: 'kong', tiles: [124, 125, 126, 127] };
/** A view in which each seat has shown these sets */
const view = (melds: object[][], over: Partial<PlayerView> = {}) => ({
  handNumber: 0, result: null, latestDiscard: null, seats: [0, 1, 2, 3].map((seat) => ({ seat, melds: melds[seat] ?? [] })), ...over,
}) as unknown as PlayerView;

it('calls out a pong for whoever made it, and tells the taken tile from the pair', () => {
  expect(newPong(view([], { latestDiscard: 125 }), view([[], [], [pong]]))).toEqual({ seat: 2, taken: 125, pair: [124, 127] });
  expect(newPong(view([[chi]], { latestDiscard: 127 }), view([[chi, pong]]))).toEqual({ seat: 0, taken: 127, pair: [124, 125] });
});

it('says nothing for other sets, or a pong that was already there', () => {
  expect(newPong(view([]), view([[chi]]))).toBeNull();
  expect(newPong(view([]), view([[kong]]))).toBeNull();
  expect(newPong(view([[pong]]), view([[pong]]))).toBeNull();
  expect(newPong(view([[pong]]), view([[kong]]))).toBeNull();
  expect(newPong(view([[pong]]), view([[pong, chi]]))).toBeNull();
});

it('says nothing to someone who just joined, or once the hand is over', () => {
  expect(newPong(null, view([[pong]]))).toBeNull();
  expect(newPong(view([]), null)).toBeNull();
  expect(newPong(view([]), view([[pong]], { result: { type: 'win' } as never }))).toBeNull();
  expect(newPong(view([]), view([[pong]], { handNumber: 1 }))).toBeNull();
});
