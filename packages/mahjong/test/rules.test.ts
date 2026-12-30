import { expect, it } from 'vitest';
import { DEFAULT_RULES, RULE_OPTIONS, createGame, viewFor, type HouseRules } from '../src/index.js';
import { newStats, playGame, rng } from '../scripts/play.js';
import { testSeed } from './helpers.js';

const keys = Object.keys(RULE_OPTIONS) as (keyof HouseRules)[];

it('offers the defaults, and starts a game with any choice', () => {
  for (const key of keys) {
    expect(RULE_OPTIONS[key], key).toContain(DEFAULT_RULES[key]);
    for (const value of RULE_OPTIONS[key]) {
      expect(createGame({ [key]: value }, testSeed(1)).state.rules).toEqual({ ...DEFAULT_RULES, [key]: value });
    }
  }
});

it('finishes games at both ends of every choice', () => {
  for (const pick of [0, -1]) {
    const rules = Object.fromEntries(keys.map((k) => [k, RULE_OPTIONS[k].at(pick)]));
    for (let i = 1; i <= 2; i++) playGame(testSeed(200 + i), rules, 0, rng(i), newStats());
  }
}, 120_000);

it('remembers the biggest hand of the game', () => {
  for (let i = 1; i <= 5; i++) {
    const stats = newStats();
    const end = playGame(testSeed(300 + i), {}, 0, rng(i), stats);
    const biggest = Math.max(...Object.keys(stats.tai).map(Number));
    expect(viewFor(end, 0).best).toMatchObject({ tai: biggest });
  }
  expect(viewFor(createGame({}, testSeed(1)).state, 0).best).toBeNull();
}, 60_000);
