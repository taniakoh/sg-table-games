import { expect, it } from 'vitest';
import { apply, createGame, legalActions, viewFor } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { actionName, announcement, setTiles } from '../src/names.js';

const seat = (name: string) => ({ name, avatar: null, bot: false, connected: true, ready: false, agreed: false, choice: null, away: false, next: null, left: null, host: false });
const table = { you: 0, seats: ['Ann', 'Ben', 'Cat', 'Dan'].map(seat) } as unknown as Snapshot['table'];

it('announces discards, claims and your turn', () => {
  let { state } = createGame({}, '1'.padStart(64, '0'));
  const heard = new Set<string>();
  for (let i = 0; i < 60 && !state.result; i++) {
    const text = announcement(table, viewFor(state, 0));
    const mine = legalActions(state, 0).length > 0;
    expect(/Your turn|Take it\?/.test(text)).toBe(mine);
    heard.add(text.replace(/(discarded|drew) [^.?]+?(?=[.?])/g, '$1 a tile'));
    const actor = ([0, 1, 2, 3] as const).find((s) => legalActions(state, s).length)!;
    const legal = legalActions(state, actor);
    state = apply(state, actor, legal.find((a) => a.type === 'pass') ?? legal.find((a) => a.type === 'discard')!).state;
  }
  expect(heard).toContain('Dan discarded a tile. Your turn. You drew a tile.');
  expect(heard).toContain('Ben discarded a tile.');
});

it('shows the set each claim would make', () => {
  const { state } = createGame({}, '1'.padStart(64, '0'));
  // Four tiles share a kind: 8 to 11 are 3 circles, 0 is a 1, 4 a 2, 12 a 4 and 16 a 5.
  const hand = [0, 4, 8, 9, 10, 12, 16];
  const view = viewFor({ ...state, players: state.players.map((p, i) => (i ? p : { ...p, hand, melds: [] })) }, 0);
  const claim = { ...view, claimable: { tile: 11, from: 3 as const } };
  expect(setTiles({ type: 'pong' }, claim)).toEqual([8, 9, 11]);
  expect(setTiles({ type: 'kong', kind: 2 }, claim)).toEqual([8, 9, 10, 11]);
  expect(setTiles({ type: 'chi', tiles: [4, 12] }, claim)).toEqual([4, 11, 12]);
  expect(actionName({ type: 'chi', tiles: [12, 16] }, claim)).toBe('Chi 3 circles, 4 circles, 5 circles');
  expect(actionName({ type: 'kong', kind: 2 }, claim)).toBe('Gang 3 circles');

  const seats = view.seats.map((s) => (s.seat ? s : { ...s, hand: [11], melds: [{ type: 'pong' as const, kind: 2, tiles: [8, 9, 10], concealed: false, from: 1 as const }] }));
  expect(setTiles({ type: 'kong', kind: 2 }, { ...view, claimable: null, seats })).toEqual([11, 8, 9, 10]);
});
