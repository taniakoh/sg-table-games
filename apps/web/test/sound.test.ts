import { describe, expect, it } from 'vitest';
import type { PlayerView } from '@sg-table-games/mahjong';
import { cuesFor } from '../src/sound.js';

const view = (over: Partial<PlayerView>): PlayerView => ({
  version: 1, result: null, latestDiscard: null, legal: [], seats: [{ melds: [] }], ...over,
} as unknown as PlayerView);
const meld = (tiles: number[]) => [{ melds: [{ type: 'pong', tiles }] }] as unknown as PlayerView['seats'];

describe('sounds', () => {
  it('stays quiet on joining, on a repeat of the same view and when a new hand is dealt', () => {
    expect(cuesFor(null, view({}))).toEqual([]);
    expect(cuesFor(view({ latestDiscard: 4 }), view({ latestDiscard: 5 }))).toEqual([]);
    expect(cuesFor(view({ result: { type: 'draw' } as never }), view({ version: 2, legal: [{ type: 'pass' }] }))).toEqual([]);
  });

  it('plays a discard, and a light chime when it can be claimed', () => {
    expect(cuesFor(view({}), view({ version: 2, latestDiscard: 5 }))).toEqual(['discard']);
    expect(cuesFor(view({}), view({ version: 2, latestDiscard: 5, legal: [{ type: 'pass' }] }))).toEqual(['discard', 'choice']);
  });

  it('rings a bell when your turn starts, also straight after you pass', () => {
    const mine = { phase: 'turn', turn: 0, you: 0, legal: [{ type: 'discard', tile: 1 }] } as unknown as Partial<PlayerView>;
    expect(cuesFor(view({}), view({ version: 2, ...mine }))).toEqual(['turn']);
    expect(cuesFor(view({ phase: 'claim', legal: [{ type: 'pass' }] }), view({ version: 2, ...mine }))).toEqual(['turn']);
  });

  it('stays quiet when you take a tile, or gang on your own turn', () => {
    const mine = { phase: 'turn', turn: 0, you: 0, legal: [{ type: 'discard', tile: 1 }] } as unknown as Partial<PlayerView>;
    expect(cuesFor(view({ phase: 'claim', legal: [{ type: 'pass' }] }), view({ version: 2, ...mine, seats: meld([4, 5, 6]) }))).toEqual(['claim']);
    expect(cuesFor(view(mine), view({ version: 2, ...mine, seats: meld([4, 5, 6, 7]) }))).toEqual(['claim']);
  });

  it('plays a claim instead of a discard', () => {
    expect(cuesFor(view({ latestDiscard: 5 }), view({ version: 2, seats: meld([4, 5, 6]) }))).toEqual(['claim']);
  });

  it('plays the end of a hand once', () => {
    const won = view({ version: 2, latestDiscard: 5, result: { type: 'win' } as never });
    expect(cuesFor(view({}), won)).toEqual(['win']);
    expect(cuesFor(won, { ...won, version: 3 })).toEqual([]);
  });
});
