import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_RULES, createGame, viewFor, type PlayerView } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { QUIET } from '../src/changes.js';
import { tablePlaces } from '../src/places.js';
import { Table } from '../src/Table.js';

const TIP = 'Tap twice to discard';
const { state } = createGame({}, '1'.padStart(64, '0'));
const start = viewFor(state, 0);
const discard = (tile: number) => ({ type: 'discard' as const, tile });
const yours: PlayerView = { ...start, phase: 'turn', turn: 0, winning: null, legal: start.seats[0].hand!.map(discard) };
const later: PlayerView = { ...yours, seats: yours.seats.map((s) => (s.seat === 0 ? { ...s, discards: [0] } : s)) as PlayerView['seats'] };

const table = {
  settings: { rules: DEFAULT_RULES, turn: 20_000, claim: 15_000, bots: 'normal' },
  seats: ['Ann', 'Ben', 'Cat', 'Dan'].map((name) => ({ name, avatar: null, bot: false, connected: true, ready: false, agreed: false, choice: null, away: false, next: null, left: null, host: false })),
} as unknown as Snapshot['table'];

const show = (game: PlayerView, left: number, waiting = false) =>
  renderToStaticMarkup(createElement(Table, { table, game, changes: QUIET, places: tablePlaces(), endsAt: Date.now() + left, waiting, act: () => {}, leave: () => {} }));

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('the discard tip', () => {
  it('shows for the whole of your first turn', () => {
    expect(show(yours, 20_000)).toContain(TIP);
  });

  it('then waits for the last 7 seconds', () => {
    expect(show(later, 7_001)).not.toContain(TIP);
    expect(show(later, 7_001)).toContain(`${later.tilesLeft} tiles left`);
    expect(show(later, 7_000)).toContain(TIP);
  });

  it('does not come back for the first turn of a later hand', () => {
    expect(show({ ...yours, handNumber: 1 }, 20_000)).not.toContain(TIP);
  });

  it('stays away on someone else\'s turn', () => {
    expect(show({ ...later, turn: 1, legal: [] }, 3_000)).not.toContain(TIP);
  });
});

it("shows everyone's points by their name", () => {
  const points = [1240, 980, -60, 1840];
  const page = show({ ...yours, seats: yours.seats.map((s, i) => ({ ...s, points: points[i] })) as PlayerView['seats'] }, 20_000);
  for (const p of points) expect(page).toContain(`aria-label="${p} points"`);
});

it('says nothing new when your move has only just left', () => {
  const page = show(later, 10_000, true);
  expect(page).toContain('Your turn');
  expect(page).not.toContain('Wait ah…');
});
