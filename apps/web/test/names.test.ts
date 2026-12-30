import { expect, it } from 'vitest';
import { apply, createGame, legalActions, viewFor } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { announcement } from '../src/names.js';

const seat = (name: string) => ({ name, avatar: null, bot: false, connected: true, ready: false, away: false, next: null });
const table = { you: 0, seats: ['Ann', 'Ben', 'Cat', 'Dan'].map(seat) } as unknown as Snapshot['table'];

it('announces discards, claims and your turn', () => {
  let { state } = createGame({}, '1'.padStart(64, '0'));
  const heard = new Set<string>();
  for (let i = 0; i < 60 && !state.result; i++) {
    const text = announcement(table, viewFor(state, 0));
    const mine = legalActions(state, 0).length > 0;
    expect(/Your turn|^Claim /.test(text)).toBe(mine);
    heard.add(text.replace(/(discarded|drew|Claim) [^.?]+?(?= from|[.?])/g, '$1 a tile'));
    const actor = ([0, 1, 2, 3] as const).find((s) => legalActions(state, s).length)!;
    const legal = legalActions(state, actor);
    state = apply(state, actor, legal.find((a) => a.type === 'pass') ?? legal.find((a) => a.type === 'discard')!).state;
  }
  expect(heard).toContain('Dan discarded a tile. Your turn. You drew a tile.');
  expect(heard).toContain('Ben discarded a tile.');
});
