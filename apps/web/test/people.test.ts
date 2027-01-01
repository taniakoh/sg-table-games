import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_RULES, createGame, viewFor, type GameState, type PlayerView } from '@sg-table-games/mahjong';
import type { SeatInfo, Snapshot } from '@sg-table-games/server/messages';
import { QUIET } from '../src/changes.js';
import { HandResult } from '../src/HandResult.js';
import { Lobby } from '../src/Lobby.js';
import { endingSoon, peopleNews as say, seatNote, waitingFor } from '../src/names.js';
import { screen } from './watch.js';

/** What is said to someone who was there for both */
const peopleNews = (was: Snapshot['table'], now: Snapshot['table']) => {
  const s = screen();
  s.see(null, was);
  return say(s.see(null, now));
};

// They read their setting from the browser.
vi.mock('../src/Settings.js', () => ({ Settings: () => null }));

const person = (name: string, more: Partial<SeatInfo> = {}): SeatInfo =>
  ({ name, avatar: null, bot: false, connected: true, ready: false, agreed: false, choice: null, away: false, next: null, left: null, host: false, ...more });
const bot = (more: Partial<SeatInfo> = {}) => person('', { name: null, bot: true, connected: false, ...more });
const empty = person('', { name: null, connected: false });
const tableOf = (seats: SeatInfo[], more: Partial<Snapshot['table']> = {}): Snapshot['table'] => ({
  you: 0, me: { name: 'Ann', avatar: null }, seats, host: 'Ann', youHost: false, youStart: false, waitingFor: null, playing: true,
  progress: { prevailingWind: 0, handNumber: 2 }, playedForYou: false, settings: { rules: DEFAULT_RULES, turn: 20_000, claim: 15_000, bots: 'normal' }, code: null, ...more,
});

it('has one note for each thing that can happen to a seat', () => {
  expect(seatNote(person('Ben'))).toBe('');
  expect(seatNote(bot())).toBe('');
  expect(seatNote(empty)).toBe('');
  expect(seatNote(person('Ben', { connected: false }))).toBe('Away');
  expect(seatNote(person('Ben', { connected: false, away: true }))).toBe('Away, bot playing');
  expect(seatNote(bot({ left: 'Ben' }))).toBe('Ben left');
  expect(seatNote(bot({ left: 'Ben', next: 'Cat' }))).toBe('Cat is next');
});

describe('after the game', () => {
  const view = viewFor(createGame({}, '1'.padStart(64, '0')).state, 0);
  const show = (...choices: SeatInfo['choice'][]) => renderToStaticMarkup(createElement(HandResult, {
    changes: QUIET, table: tableOf(['Ann', 'Ben', 'Cat'].map((name, i) => person(name, { choice: choices[i] ?? null })).concat(bot())),
    game: { ...view, phase: 'game-over', result: { type: 'draw' } } as unknown as PlayerView, endsAt: null, hold: false, lobby: () => {},
  }));

  it('offers to continue or play again, and shows who wants which', () => {
    expect(show()).toContain('Game over');
    expect(show()).toMatch(/Continue<\/strong>Keep points.*Play again<\/strong>Start over/);
    expect(show()).not.toContain('next-step asked');
    expect(show(null, 'again', 'continue')).toMatch(/aria-label="Continue: Cat".*aria-label="Play again: Ben"/);
    expect(show(null, 'again')).toContain('next-step asked');
    expect(show('continue', 'again')).not.toContain('next-step asked');
  });

  it('lets you press only the one you have not chosen', () => {
    const off = (html: string) => [...html.matchAll(/<button[^>]*aria-label="(Continue|Play again)"[^>]*>/g)].filter(([tag]) => tag.includes('disabled')).map(([, label]) => label);
    expect(off(show())).toEqual([]);
    expect(off(show('continue'))).toEqual(['Continue']);
    expect(off(show('again'))).toEqual(['Play again']);
  });
});

it('warns when the last dealer is next, and says nothing before', () => {
  const view = viewFor(createGame({}, '1'.padStart(64, '0')).state, 0);
  const table = tableOf([person('Ann'), person('Ben'), person('Cat'), bot()]);
  expect(endingSoon(table, view)).toBeNull();
  expect(endingSoon(table, { ...view, lastDealer: 0 })).toBe('You deal last. The game ends when somebody else wins.');
  expect(endingSoon(table, { ...view, lastDealer: 1 })).toBe('Ben deals last. The game ends when somebody else wins.');
});

describe('between hands', () => {
  it('names only the people the next hand waits for', () => {
    const ann = person('Ann', { ready: true });
    expect(waitingFor([ann, person('Ben'), bot(), person('Dan', { away: true })])).toBe('Waiting for Ben');
    // Gone, but not yet for long enough that a bot plays for them
    expect(waitingFor([ann, person('Ben', { connected: false }), person('Cat'), bot()])).toBe('Waiting for Ben and Cat');
    expect(waitingFor([ann, person('Ben'), person('Cat'), person('Dan')])).toBe('Waiting for Ben, Cat and Dan');
  });

  it('shows who is away and who is next', () => {
    const game = { ...viewFor(createGame({}, '1'.padStart(64, '0')).state, 0), phase: 'hand-over', result: { type: 'draw' } } as unknown as PlayerView;
    const table = tableOf([person('Ann', { ready: true }), person('Ben', { connected: false }), person('Cat', { connected: false, away: true }), bot({ next: 'Dan' })]);
    const html = renderToStaticMarkup(createElement(HandResult, { changes: QUIET, table, game, endsAt: null, hold: false, lobby: () => {} }));
    for (const text of ['>Away<', '>Away, bot playing<', '>Dan is next<', 'Waiting for Ben<']) expect(html).toContain(text);
  });

  it('shows no seconds until the clock runs', () => {
    const game = { ...viewFor(createGame({}, '1'.padStart(64, '0')).state, 0), phase: 'hand-over', result: { type: 'draw' } } as unknown as PlayerView;
    const html = renderToStaticMarkup(createElement(HandResult, { changes: QUIET, table: tableOf([person('Ann'), person('Ben'), bot(), bot()]), game, endsAt: null, hold: false, lobby: () => {} }));
    expect(html).toContain('<strong>Ready</strong><span class="next">Next hand</span>');
  });

  it('shows who is ready, and asks you until you are', () => {
    const game = { ...viewFor(createGame({}, '1'.padStart(64, '0')).state, 0), phase: 'hand-over', result: { type: 'draw' } } as unknown as PlayerView;
    const show = (you: boolean, ben: boolean) => renderToStaticMarkup(createElement(HandResult, {
      changes: QUIET, table: tableOf([person('Ann', { ready: you }), person('Ben', { ready: ben }), person('Cat'), bot()]), game, endsAt: null, hold: false, lobby: () => {},
    }));
    expect(show(false, false)).not.toContain('aria-label="Ready: ');
    expect(show(false, true)).toContain('aria-label="Ready: Ben"');
    expect(show(false, true)).toContain('next-step asked');
    expect(show(true, true)).toMatch(/aria-label="Ready: [^"]+, Ben"/);
    expect(show(true, true)).not.toContain('next-step asked');
  });

  it('keeps the seconds, the names and the offer to show hands together', () => {
    const state: GameState = { ...createGame({}, '1'.padStart(64, '0')).state, phase: 'hand-over', result: { type: 'draw' } };
    const seats = [person('Ann', { ready: true }), person('Ben', { connected: false }), person('Cat', { connected: false, away: true }), bot({ left: 'Dan' })];
    const show = (all: boolean) =>
      renderToStaticMarkup(createElement(HandResult, { changes: QUIET, table: tableOf(seats), game: viewFor(state, 0, all), endsAt: Date.now() + 19_500, hold: false, lobby: () => {} }));
    const always = ['You&#x27;re ready', 'Next hand in <b>20</b>', 'Waiting for Ben<', '>Away<', '>Away, bot playing<', '>Dan left<'];
    for (const text of [...always, 'If everyone agrees']) expect(show(false)).toContain(text);
    for (const text of [...always, 'class="all-hands"']) expect(show(true)).toContain(text);
  });
});

describe('the lobby', () => {
  const show = (table: Snapshot['table']) => renderToStaticMarkup(createElement(Lobby, { title: 'T', table, lobby: () => {}, toGames: () => {} }));
  it('tells someone waiting how far the game has got', () => {
    expect(show(tableOf([person('Ben'), bot(), bot(), bot()], { you: null }))).toContain('East round, hand 3');
  });
  it('invites someone watching to take a seat only while a bot has one', () => {
    const open = show(tableOf([person('Ben'), bot(), bot(), bot()], { you: null }));
    expect(open).toContain('Take a seat to play');
    expect(open).toContain('Play from the next hand');
    const full = show(tableOf([person('Ben'), person('Cat'), person('Dan'), person('Eve')], { you: null }));
    expect(full).not.toContain('Take a seat to play');
    expect(full).toContain('Every seat is taken');
    const next = show(tableOf([person('Ben'), bot({ next: 'Ann' }), bot(), bot()], { you: null, waitingFor: 1 }));
    expect(next).not.toContain('Take a seat to play');
    expect(next).toContain('You play from the next hand');
  });
  it('marks the host before a game, but not during one', () => {
    const seats = [person('Ann', { host: true }), person('Ben'), empty, empty];
    expect(show(tableOf(seats, { playing: false, progress: null }))).toContain('You, host');
    expect(show(tableOf(seats, { playing: false, progress: null, you: 1 }))).toContain('<small>Host</small>');
    expect(show(tableOf(seats, { you: null }))).not.toContain('Host');
  });
  it('gives START only to whoever may press it, and tells the others who they wait for', () => {
    const before = { playing: false, progress: null };
    const seats = [person('Ann', { host: true }), person('Ben'), empty, empty];
    const starter = show(tableOf(seats, { ...before, youHost: true, youStart: true }));
    expect(starter).toContain('aria-label="Start"');
    expect(starter).not.toContain('Waiting for');
    const other = show(tableOf(seats, { ...before, you: 1 }));
    expect(other).not.toContain('aria-label="Start"');
    expect(other).toContain('Waiting for Ann to start');
    expect(show(tableOf(seats, { ...before, you: null }))).not.toContain('Waiting for');
  });
});

describe('what a screen reader hears', () => {
  const says = (was: SeatInfo, now: SeatInfo, more: Partial<Snapshot['table']> = {}) =>
    peopleNews(tableOf([person('Ann'), was, bot(), bot()], more), tableOf([person('Ann'), now, bot(), bot()], more));
  const ben = person('Ben'), dropped = person('Ben', { connected: false }), gone = person('Ben', { connected: false, away: true });
  it('follows someone who drops and comes back', () => {
    expect(says(ben, ben)).toBe('');
    expect(says(ben, dropped)).toBe('Ben is away.');
    expect(says(dropped, gone)).toBe('A bot is playing for Ben.');
    expect(says(gone, ben)).toBe('Ben is back.');
  });
  it('follows a seat that changes hands', () => {
    expect(says(ben, bot({ left: 'Ben' }))).toBe('Ben left. A bot is playing for them.');
    expect(says(bot(), bot({ next: 'Cat' }))).toBe('Cat takes over from Uncle Tan next hand.');
    expect(says(bot({ next: 'Cat' }), bot())).toBe('Cat is not waiting for a seat any more.');
    expect(says(bot({ next: 'Cat' }), person('Cat'))).toBe('Cat has taken over from Uncle Tan.');
    expect(says(empty, ben, { playing: false })).toBe('Ben sat down.');
    expect(says(ben, empty, { playing: false })).toBe('Ben got up.');
  });
  it('says nothing about seats when a game starts or ends', () => {
    const before = tableOf([person('Ann'), ben, empty, empty], { playing: false }), during = tableOf([person('Ann'), empty, person('Cat'), bot()]);
    expect(peopleNews(before, during)).toBe('');
    expect(peopleNews(during, before)).toBe('');
  });
  it('says nothing about your own seat, or the one kept for you', () => {
    const table = (me: SeatInfo) => tableOf([me, ben, bot(), bot()]);
    expect(peopleNews(table(person('Ann', { connected: false })), table(person('Ann')))).toBe('');
    const kept = (next: string | null, waitingFor: 2 | null) => tableOf([ben, person('Cat'), bot({ next }), bot()], { you: null, waitingFor });
    expect(peopleNews(kept(null, null), kept('Ann', 2))).toBe('');
    expect(peopleNews(kept('Ann', 2), kept(null, null))).toBe('');
  });
  it('says nothing about what changed during a drop', () => {
    const s = screen();
    s.see(null, tableOf([person('Ann'), ben, bot(), bot()]));
    s.drop();
    expect(s.see(null, tableOf([person('Ann'), gone, bot({ next: 'Cat' }), bot()], { youHost: true })).facts).toEqual([]);
  });
  it('tells a new host', () => {
    const seats = [person('Ann'), empty, empty, empty];
    expect(peopleNews(tableOf(seats, { playing: false }), tableOf(seats, { playing: false, youHost: true }))).toBe('You are the host now.');
    const host = tableOf(seats, { playing: false, youHost: true });
    expect(peopleNews(host, { ...host })).toBe('');
  });
});
