import { describe, expect, it } from 'vitest';
import type { PlayerView } from '@sg-table-games/mahjong';
import { newBonus } from '../src/Bonus.js';

const view = (bonus: number[][], over: object = {}) => ({
  latestDiscard: null, seats: bonus.map((b) => ({ bonus: b, discards: [], melds: [], ...over })),
} as unknown as PlayerView);

describe('placing bonus tiles', () => {
  it('places only the tiles that were not there before', () => {
    expect(newBonus(new Set([136]), view([[136, 140], [], [145], []]))).toEqual([140, 145]);
    expect(newBonus(new Set([136]), view([[136], [], [], []]))).toEqual([]);
  });
  it('places them all at the start of a hand, but not for someone who joins or comes back later', () => {
    expect(newBonus(null, view([[136], [], [144], []]))).toEqual([136, 144]);
    expect(newBonus(null, view([[136], [], [144], []], { discards: [4] }))).toEqual([]);
  });
});
