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

  it('plays a discard, and a chime when it can be claimed', () => {
    expect(cuesFor(view({}), view({ version: 2, latestDiscard: 5 }))).toEqual(['discard']);
    expect(cuesFor(view({}), view({ version: 2, latestDiscard: 5, legal: [{ type: 'pass' }] }))).toEqual(['discard', 'turn']);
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
