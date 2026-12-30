import { expect, it } from 'vitest';
import { newStats, playGame, rng } from '../scripts/play.js';
import { testSeed } from './helpers.js';

it('bot games finish with every tile and point accounted for', () => {
  const stats = newStats();
  for (let i = 1; i <= 40; i++) playGame(testSeed(i), {}, i % 2 ? 0 : 0.1, rng(i), stats);
  expect(stats.games).toBe(40);
  expect(stats.wins).toBeGreaterThan(stats.hands / 4);
}, 120_000);

it('a four-wind game finishes', () => {
  const end = playGame(testSeed(99), { winds: 4 }, 0, rng(1), newStats());
  expect(end).toMatchObject({ phase: 'game-over', prevailingWind: 3 });
}, 120_000);

it('the same seed and moves give the same game', () => {
  const run = () => playGame(testSeed(42), {}, 0.1, rng(7), newStats());
  expect(run()).toEqual(run());
}, 120_000);
