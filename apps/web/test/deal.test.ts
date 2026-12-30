import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { PlayerView } from '@sg-table-games/mahjong';
import { FULL, LATE, SHORT, handfuls, inWall, justDealt, lasts } from '../src/Deal.js';
import { countTimes, rollLasts } from '../src/Dice.js';

const SEAT = { discards: [], melds: [], bonus: [] };
const at = (over: object) => ({
  game: { handNumber: 0, phase: 'turn', result: null, latestDiscard: null, seats: [SEAT, SEAT, SEAT, SEAT], ...over } as unknown as PlayerView,
});
const lobby = { game: null };
const over = at({ handNumber: 2, phase: 'hand-over', result: { type: 'draw' } });

it('deals at the start of every hand to people who are there', () => {
  expect(justDealt(lobby, at({}))).toBe(true);
  expect(justDealt(over, at({ handNumber: 3 }))).toBe(true);
  // Another game at the same table, even if the last one had a single hand
  expect(justDealt(at({ phase: 'game-over', result: { type: 'draw' } }), at({}))).toBe(true);
});

it('does not deal to someone who joins or reconnects, or again in the same hand', () => {
  expect(justDealt(null, at({}))).toBe(false);
  expect(justDealt(null, at({ handNumber: 3 }))).toBe(false);
  expect(justDealt(at({}), at({}))).toBe(false);
  expect(justDealt(lobby, lobby)).toBe(false);
});

it('does not deal once somebody has moved, or if the hand ended while it was dealt', () => {
  expect(justDealt(over, at({ handNumber: 3, latestDiscard: 5 }))).toBe(false);
  expect(justDealt(over, at({ handNumber: 3, seats: [{ ...SEAT, melds: [{}] }] }))).toBe(false);
  expect(justDealt(over, at({ handNumber: 3, phase: 'hand-over', result: { type: 'win' } }))).toBe(false);
});

it('goes round from the dealer, and gives everyone all their tiles', () => {
  const counts = [13, 13, 14, 13];
  const out = handfuls(2, counts);
  expect(out.slice(0, 5).map((h) => h.seat)).toEqual([2, 3, 0, 1, 2]);
  counts.forEach((count, seat) => {
    const got = out.filter((h) => h.seat === seat).flatMap((h) => Array.from({ length: h.to - h.from }, (_, i) => h.from + i));
    expect(got).toEqual(Array.from({ length: count }, (_, i) => i));
  });
});

it('deals the wall away a whole column at a time', () => {
  const column = (from: number) => [0, 1, 2, 3].map((i) => inWall(from + i, 24));
  expect(new Set(column(0).map((t) => t.x)).size).toBe(1);
  expect(new Set(column(0).map((t) => t.y)).size).toBe(4);
  expect(column(4)[0]!.x - column(0)[0]!.x).toBe(24);
  // The wall is centred.
  expect(column(0)[0]!.x).toBe(-column(68)[0]!.x);
});

it('counts every number of the roll, and only ever slows down', () => {
  for (let total = 2; total <= 12; total++) {
    const times = countTimes(total);
    expect(times).toHaveLength(total);
    const gaps = times.slice(1).map((t, i) => t - times[i]!);
    expect(gaps).toEqual([...gaps].sort((a, b) => a - b));
    expect(gaps[0]).toBeGreaterThan(0);
  }
});

it('ends before the server starts the first timer', () => {
  const config = readFileSync(new URL('../../../packages/server/wrangler.jsonc', import.meta.url), 'utf8');
  const time = (name: string) => Number(new RegExp(`"${name}": (\\d+)`).exec(config)![1]);
  expect(rollLasts(12) + lasts(FULL) + LATE).toBeLessThan(time('opening'));
  expect(lasts(SHORT) + LATE).toBeLessThan(time('deal'));
});
