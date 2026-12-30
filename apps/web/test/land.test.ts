import { expect, it } from 'vitest';
import { EAST } from '@sg-table-games/mahjong';
import { sparkOf } from '../src/land.js';

it('gives each suit its own sparks, and stars to everything else', () => {
  // Four of each kind, nine kinds in a suit
  expect([0, 35, 36, 71, 72, 107].map(sparkOf)).toEqual(['ring', 'ring', 'leaf', 'leaf', 'stroke', 'stroke']);
  expect([EAST * 4, EAST * 4 + 30, null].map(sparkOf)).toEqual(['star', 'star', 'star']);
});
