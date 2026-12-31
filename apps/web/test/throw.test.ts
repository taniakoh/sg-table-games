import { expect, it } from 'vitest';
import type { Fact } from '../src/changes.js';
import { toThrow } from '../src/Throw.js';

const threw: Fact = { type: 'threw', seat: 2, tile: 40 };
const called: Fact = { type: 'called', call: { seat: 2, type: 'pong', tiles: [124, 125, 127], last: 1, claimed: true } };

it('throws a new discard, but leaves the table to a cut-in', () => {
  expect(toThrow({ before: null, facts: [threw] })).toBe(threw);
  expect(toThrow({ before: null, facts: [called, threw] })).toBeUndefined();
  expect(toThrow({ before: null, facts: [] })).toBeUndefined();
});
