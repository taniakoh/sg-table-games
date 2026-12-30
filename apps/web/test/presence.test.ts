import { describe, expect, it } from 'vitest';
import { createGame, viewFor, type PlayerView } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { presenceFor } from '../src/presence.js';

const game = viewFor(createGame({}, '1'.padStart(64, '0')).state, 0);
const seat = (name: string | null, bot = false) => ({ name, bot });
const table = (playing: boolean) => ({ playing, seats: [seat('Ann'), seat('Ben'), seat('Bot', true), seat(null)] }) as unknown as Snapshot['table'];
const win = (winner: number) => ({
  ...game, phase: 'hand-over', result: { type: 'win', winner, tile: 0, from: null, tai: 5, lines: [], payments: [0, 0, 0, 0] },
}) as unknown as PlayerView;

describe('Rich Presence', () => {
  it('counts the people in the lobby, not the bots', () => {
    expect(presenceFor({ table: table(false), game: null })).toEqual({ details: 'Waiting to start', state: 'In the lobby', picture: 'lobby', party: [2, 4] });
  });

  it('leaves the party out while nobody is seated', () => {
    const empty = { playing: false, seats: [seat(null), seat(null), seat(null), seat(null)] } as unknown as Snapshot['table'];
    expect(presenceFor({ table: empty, game: null }).party).toBeNull();
  });

  it('says when somebody is waiting for a seat', () => {
    expect(presenceFor({ table: table(true), game: null })).toMatchObject({ details: 'Waiting for the next hand', picture: 'lobby' });
  });

  it('shows the round and hand during a game', () => {
    expect(presenceFor({ table: table(true), game })).toEqual({ details: 'Playing mahjong', state: 'East round, hand 1', picture: 'mahjong', party: [2, 4] });
  });

  it('shows a hu to the winner only, and names nobody', () => {
    expect(presenceFor({ table: table(true), game: win(0) })).toMatchObject({ details: 'Hu! 5 tai', picture: 'hu' });
    const loser = presenceFor({ table: table(true), game: win(1) });
    expect(loser.picture).toBe('mahjong');
    expect(JSON.stringify(loser)).not.toContain('Ben');
  });

  it('stays the same from one move to the next', () => {
    expect(presenceFor({ table: table(true), game: { ...game, version: 9, turn: 2 } })).toEqual(presenceFor({ table: table(true), game }));
  });
});
