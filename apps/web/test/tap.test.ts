import { expect, it } from 'vitest';
import { createGame, viewFor, type PlayerView } from '@sg-table-games/mahjong';
import { SETTLE, lifted, tapOn } from '../src/tap.js';

const start = viewFor(createGame({}, '1'.padStart(64, '0')).state, 0);
const [a, b] = start.seats[0].hand!;
const discard = { type: 'discard' as const, tile: a };
const resting: PlayerView = { ...start, version: 5, phase: 'turn', turn: 1, legal: [] };
const yours: PlayerView = { ...start, version: 6, phase: 'turn', turn: 0, legal: [discard, { type: 'discard', tile: b }] };
const pick = { tile: a, version: 5, handNumber: start.handNumber };

it('lifts a tile on anyone\'s turn', () => {
  expect(tapOn(a, null, resting, false, 9999)).toEqual({ does: 'lift' });
  expect(tapOn(a, null, yours, false, 0)).toEqual({ does: 'lift' });
  expect(tapOn(b, pick, resting, false, 9999)).toEqual({ does: 'lift' });
});

it('refuses to throw before your turn, and says why', () => {
  expect(tapOn(a, pick, resting, false, 9999)).toEqual({ does: 'refuse', why: 'Not your turn yet!' });
  expect(tapOn(a, pick, { ...resting, legal: [{ type: 'pass' }] }, false, 9999)).toEqual({ does: 'refuse', why: 'Choose first!' });
});

it('throws a tile lifted early with one tap, once you have had time to see that it is your turn', () => {
  expect(tapOn(a, pick, yours, false, SETTLE - 1)).toEqual({ does: 'nothing' });
  expect(tapOn(a, pick, yours, false, SETTLE)).toEqual({ does: 'throw', action: discard });
});

it('throws at once when both taps are on your turn', () => {
  expect(tapOn(a, { ...pick, version: 6 }, yours, false, 0)).toEqual({ does: 'throw', action: discard });
});

it('does nothing while a move is on its way', () => {
  expect(tapOn(a, pick, yours, true, 9999)).toEqual({ does: 'nothing' });
  expect(tapOn(b, pick, yours, true, 9999)).toEqual({ does: 'nothing' });
});

it('keeps a tile lifted as others play, but not into the next hand', () => {
  expect(lifted(pick, yours)).toBe(a);
  expect(lifted(pick, { ...yours, handNumber: start.handNumber + 1 })).toBe(null);
});
