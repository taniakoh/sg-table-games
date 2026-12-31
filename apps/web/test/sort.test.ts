import { expect, it } from 'vitest';
import type { PlayerView } from '@sg-table-games/mahjong';
import { inOrder, newSort } from '../src/Sort.js';
import { hand } from './watch.js';

const handOf = (view: PlayerView) => inOrder(view.seats[view.you].hand ?? [], view.drawn);

it('puts the tile you just drew at the end, and the rest in order', () => {
  expect(inOrder([9, 3, 5], 5)).toEqual([3, 9, 5]);
  expect(inOrder([9, 3, 5], null)).toEqual([3, 5, 9]);
});

it('slides your hand when it changes, and only then', () => {
  const seen = { draw: 0, discard: 0, claim: 0, crossed: 0 };
  for (const { was, now } of hand(7)) {
    // The table has gone by then.
    if (now.result) continue;
    const before = handOf(was), after = handOf(now);
    const sort = newSort(was, now);
    if (String(before) === String(after)) { expect(sort).toBeNull(); continue; }
    expect(sort!.stay).toEqual(after.filter((t) => before.includes(t)));
    if (now.seats[now.you].melds.length > was.seats[was.you].melds.length) seen.claim++;
    else if (after.length > before.length) seen.draw++;
    else seen.discard++;
    if (sort!.crosses === null) continue;
    seen.crossed++;
    expect(sort!.crosses).toBe(was.drawn);
    expect(after.indexOf(sort!.crosses)).toBeLessThan(after.length - 1);
  }
  for (const count of Object.values(seen)) expect(count).toBeGreaterThan(0);
});
