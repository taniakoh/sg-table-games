import { expect, it } from 'vitest';
import { wayBetween } from '../src/Leaving.js';

it('steps back to the lobby, goes in to the table, and stays put between a hand and its result', () => {
  expect(wayBetween('table', 'lobby')).toBe('back');
  expect(wayBetween('result', 'lobby')).toBe('back');
  expect(wayBetween('lobby', 'table')).toBe('in');
  // Someone who was only watching arrives during the result.
  expect(wayBetween('lobby', 'result')).toBe('in');
  expect(wayBetween('table', 'result')).toBe('fade');
  expect(wayBetween('result', 'table')).toBe('fade');
});

it('goes in to a lobby from the games, and steps back out to them', () => {
  expect(wayBetween('games', 'lobby')).toBe('in');
  expect(wayBetween('lobby', 'games')).toBe('back');
  // A game started while they were still picking.
  expect(wayBetween('games', 'table')).toBe('in');
});
