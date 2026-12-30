import { expect, it } from 'vitest';
import { apply, viewFor } from '../src/index.js';
import { table, tileIn } from './helpers.js';

it('shows everyone the latest discard until it is claimed', () => {
  const s = table(['19d 19b 19c ESWNRGH 5d', '147d 147b 147c SSWN', '55d 28b 28c 147c EWNR', '258d 369b 369c EERR']);
  const tile = tileIn(s, 0, '5d');
  expect(viewFor(s, 1).latestDiscard).toBeNull();

  const claim = apply(s, 0, { type: 'discard', tile }).state;
  for (const seat of [0, 1, 2, 3] as const) expect(viewFor(claim, seat).latestDiscard).toBe(tile);

  const passed = apply(claim, 2, { type: 'pass' }).state;
  expect(passed.phase).toBe('turn');
  expect(viewFor(passed, 0).latestDiscard).toBe(tile);

  const claimed = apply(claim, 2, { type: 'pong' }).state;
  expect(viewFor(claimed, 0).latestDiscard).toBeNull();
});
