import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES, SEATS, createGame, viewFor, type GameState } from '@sg-table-games/mahjong';
import type { SeatInfo, Snapshot } from '@sg-table-games/server/messages';
import { handOrder, winningSets } from '../src/AllHands.js';
import { QUIET } from '../src/changes.js';
import { HandResult } from '../src/HandResult.js';
import { announcement } from '../src/names.js';
import { cuesFor } from '../src/sound.js';
import { between } from './watch.js';

const seat = (name: string, more: Partial<SeatInfo> = {}): SeatInfo =>
  ({ name, avatar: null, bot: false, connected: true, ready: false, agreed: false, choice: null, away: false, next: null, left: null, host: false, ...more });
const tableOf = (...seats: SeatInfo[]) => ({ you: 0, seats, playing: true, settings: { rules: DEFAULT_RULES, turn: 20_000, claim: 15_000 } }) as unknown as Snapshot['table'];
const bot = seat('', { name: null, bot: true, agreed: true });
const people = (...agreed: boolean[]) => tableOf(...['Ann', 'Ben', 'Cat'].map((n, i) => seat(n, { agreed: !!agreed[i] })), bot);
const dealt = createGame({}, '1'.padStart(64, '0')).state;
const draw: GameState = { ...dealt, phase: 'hand-over', result: { type: 'draw' } };
const show = (table: Snapshot['table'], state: GameState, all: boolean) =>
  renderToStaticMarkup(createElement(HandResult, { changes: QUIET, table, game: viewFor(state, 0, all), endsAt: null, hold: false, lobby: () => {} }));
const tilesIn = (html: string) => html.split('role="img" aria-label=').length - 1;

describe('agreeing to show hands', () => {
  it('names the people who have agreed, but no bots', () => {
    expect(show(people(), draw, false)).not.toContain('Want to show hands');
    expect(show(people(false, true, true), draw, false)).toContain('Want to show hands: Ben, Cat"');
  });
  it('stays pushed in once you agree, and can be pressed again', () => {
    const sign = (html: string) => html.match(/<button[^>]*Show everyone[^>]*>/)![0];
    expect(sign(show(people(), draw, false))).toContain('aria-pressed="false"');
    const on = sign(show(people(true), draw, false));
    expect(on).toContain('aria-pressed="true"');
    expect(on).not.toContain('disabled');
  });
  it('is also offered after the last hand', () => {
    const html = show(people(), { ...draw, phase: 'game-over' }, false);
    for (const label of ['Show everyone', 'Play again', 'Back to lobby']) expect(html).toContain(label);
  });
});

describe('everyone\'s hands', () => {
  it('take the place of the sign and the word, with every tile', () => {
    const html = show(people(true, true, true), draw, true);
    expect(html).not.toContain('Show everyone\'s hands"');
    expect(html).not.toContain('class="reaction');
    for (const name of ['Ann (you)', 'Ben', 'Cat', 'Uncle Raju']) expect(html).toContain(`aria-label="${name}, hand"`);
    expect(tilesIn(html)).toBe(dealt.players.reduce((n, p) => n + p.hand.length + p.bonus.length, 0));
  });
  it('start with the winner, or with the dealer if nobody won', () => {
    expect(handOrder({ result: { type: 'draw' }, dealer: 2 })).toEqual([2, 3, 0, 1]);
    expect(handOrder({ result: { type: 'win', winner: 3 } as never, dealer: 2 })).toEqual([3, 0, 1, 2]);
  });
  it('show a robbed tile once, with the winner', () => {
    const [robbed] = dealt.players[1].hand;
    const result = { type: 'win' as const, winner: 2 as const, tile: robbed, from: 1 as const, tai: 1, lines: [], payments: [0, 0, 0, 0] };
    const html = show(people(true, true, true), { ...draw, result }, true);
    expect(html.split('tile marked').length - 1).toBe(1);
    expect(tilesIn(html)).toBe(dealt.players.reduce((n, p) => n + p.hand.length + p.bonus.length, 0));
  });
  it('keep a winner\'s sets as they were scored', () => {
    const win = { type: 'win', tile: 9 } as never;
    expect(winningSets([4, 1, 9], win)).toEqual([[1, 4], [9]]);
    expect(winningSets([4, 1], { type: 'win', tile: null } as never)).toEqual([[1, 4]]);
    expect(winningSets([4, 1], { type: 'win', tile: 9, sets: [[1, 4, 9]] } as never)).toEqual([[1, 4, 9]]);
  });
  it('are heard and announced once, when they turn over', () => {
    const [hidden, shown] = [viewFor(draw, 0), viewFor(draw, 0, true)];
    expect(cuesFor(between(hidden, shown))).toEqual(['flip']);
    expect(cuesFor(between(shown, shown))).toEqual([]);
    expect(announcement(people(), hidden)).toBe('');
    expect(announcement(people(), shown)).toContain('hands are shown');
    expect(SEATS.every((s) => shown.seats[s].hand)).toBe(true);
  });
});
