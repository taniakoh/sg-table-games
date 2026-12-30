import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { PlayerView } from '@sg-table-games/mahjong';
import { TIMES, justStarted } from '../src/Dice.js';

const at = (over: Partial<PlayerView>) => ({ game: { version: 0, dice: [3, 4], result: null, phase: 'turn', ...over } as unknown as PlayerView });
const lobby = { game: null };

it('shows the roll only to people who were there when the game started', () => {
  expect(justStarted(lobby, at({}))).toBe(true);
  expect(justStarted(at({ version: 90, phase: 'game-over' }), at({}))).toBe(true);
  // Joined or reloaded after the start
  expect(justStarted(null, at({}))).toBe(false);
  // Came back to a game that moved on, or got the same view again
  expect(justStarted(lobby, at({ version: 3 }))).toBe(false);
  expect(justStarted(at({}), at({}))).toBe(false);
  // Later hands, and games saved before there were dice
  expect(justStarted(at({ version: 40, phase: 'hand-over' }), at({ version: 41 }))).toBe(false);
  expect(justStarted(lobby, at({ dice: null }))).toBe(false);
});

it('ends before the server starts the first timer', () => {
  const config = readFileSync(new URL('../../../packages/server/wrangler.jsonc', import.meta.url), 'utf8');
  const opening = Number(/"opening": (\d+)/.exec(config)![1]);
  expect(TIMES.tumble + 12 * TIMES.step + TIMES.hold).toBeLessThan(opening);
});
