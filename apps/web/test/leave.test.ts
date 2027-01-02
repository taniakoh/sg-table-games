import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES, createGame, viewFor, type PlayerView } from '@sg-table-games/mahjong';
import type { SeatInfo, Snapshot } from '@sg-table-games/server/messages';
import { HandResult } from '../src/HandResult.js';
import { LeaveGame } from '../src/LeaveGame.js';
import { QUIET } from '../src/changes.js';
import { tablePlaces } from '../src/places.js';
import { Table } from '../src/Table.js';

const person = (name: string): SeatInfo => ({ name, avatar: null, bot: false, connected: true, ready: false, agreed: false, choice: null, away: false, next: null, left: null, host: false });
const bot = (more: Partial<SeatInfo> = {}): SeatInfo => ({ ...person(''), name: null, bot: true, connected: false, ...more });
const tableOf = (...seats: SeatInfo[]) => ({ you: 0, seats, playing: true, settings: { rules: DEFAULT_RULES, turn: 20_000, claim: 15_000 } }) as unknown as Snapshot['table'];
const game = viewFor(createGame({}, '1'.padStart(64, '0')).state, 0);
const left = tableOf(person('Ann'), bot({ left: 'Ben' }), person('Cat'), bot());

describe('the question before leaving', () => {
  const ask = (table: Snapshot['table']) => renderToStaticMarkup(createElement(LeaveGame, { table, leave: () => {} }));
  it('says a bot will take over', () => {
    expect(ask(left)).toContain('A bot will take your seat');
  });
  it('says the game will end if nobody else is playing', () => {
    expect(ask(tableOf(person('Ann'), bot(), bot({ left: 'Ben' }), bot()))).toContain('the game will end');
  });
  it('counts someone who is waiting to play', () => {
    expect(ask(tableOf(person('Ann'), bot({ next: 'Dan' }), bot(), bot()))).toContain('A bot will take your seat');
  });
});

describe('when someone has left', () => {
  it('says so by their old seat, until someone is next', () => {
    const show = (table: Snapshot['table']) => renderToStaticMarkup(createElement(Table, { table, game, changes: QUIET, places: tablePlaces(), endsAt: null, waiting: false, act: () => {}, leave: () => {} }));
    expect(show(left)).toContain('Ben left');
    expect(show(tableOf(person('Ann'), bot({ left: 'Ben', next: 'Dan' }), person('Cat'), bot()))).not.toContain('Ben left');
  });

  const result = (phase: PlayerView['phase']) => renderToStaticMarkup(createElement(HandResult, {
    changes: QUIET, table: left, game: { ...game, phase, result: { type: 'draw' } } as unknown as PlayerView, endsAt: null, hold: false, lobby: () => {},
  }));
  it('says so between hands, where you can leave too', () => {
    expect(result('hand-over')).toMatch(/Uncle Tan<small[^>]*>Ben left/);
    expect(result('hand-over')).toContain('Leave game');
  });
  it('ranks the bot at the end, where Back to lobby is the way out', () => {
    expect(result('game-over')).toContain('Uncle Tan');
    expect(result('game-over')).not.toContain('Ben left');
    expect(result('game-over')).not.toContain('Leave game');
    expect(result('game-over')).toContain('Back to the lobby?');
  });
});
