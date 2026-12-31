// @vitest-environment happy-dom
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it } from 'vitest';
import { DEFAULT_RULES, SEATS, type PlayerView, type Seat } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { QUIET } from '../src/changes.js';
import { playerName, tileName } from '../src/names.js';
import { SIDES, sideOf, tablePlaces } from '../src/places.js';
import { inOrder } from '../src/Sort.js';
import { Table } from '../src/Table.js';
import { hand } from './watch.js';

const NAMES = ['Ann', 'Ben', 'Cat', 'Dan'];
const table = (you: Seat) => ({
  you,
  settings: { rules: DEFAULT_RULES, turn: 20_000, claim: 15_000, bots: 'normal' },
  seats: NAMES.map((name) => ({ name, avatar: null, bot: false, connected: true, ready: false, agreed: false, away: false, next: null, left: null, host: false })),
}) as unknown as Snapshot['table'];

/** A real table on the page, which is drawn again for every view */
function sitAt(you: Seat) {
  const places = tablePlaces();
  const box = document.body.appendChild(document.createElement('div'));
  const root = createRoot(box);
  return {
    places,
    see: (game: PlayerView) => flushSync(() => root.render(createElement(Table, { table: table(you), game, changes: QUIET, places, endsAt: null, waiting: false, act: () => {}, leave: () => {} }))),
    leave: () => flushSync(() => root.unmount()),
  };
}

const label = (el: Element | null) => el?.getAttribute('aria-label') ?? null;
const labels = (els: Iterable<Element>) => [...els].map(label);

afterEach(() => { document.body.replaceChildren(); });

it('puts everyone on their side, in the order they play', () => {
  expect(SEATS.map((s) => sideOf(s, 0))).toEqual(SIDES);
  expect(SEATS.map((s) => sideOf(s, 2))).toEqual(['far', 'left', 'near', 'right']);
});

it('finds every place in real hands, from all four seats', () => {
  const seen = new Set<string>();
  // Between them, these have a set and a bonus tile on every side. Drawing is slow without a browser, so not every view is checked.
  for (const seed of [7, 9]) {
    const views = [...hand(seed)].map((s) => s.now).filter((v) => !v.result);
    const seats = SEATS.map(sitAt);
    for (const now of SEATS.flatMap((s) => views.filter((v) => v.you === s).filter((_, i) => i % 12 === 11))) {
      const { places, see } = seats[now.you];
      see(now);
      expect(places.table.current!.className).toMatch(/^table/);
      expect(places.middle()!.contains(places.marble())).toBe(true);
      expect(places.sign()!.querySelector('.prompt')).not.toBeNull();
      expect(places.table.current!.contains(places.sign())).toBe(true);

      const yours = inOrder(now.seats[now.you].hand!, now.drawn);
      expect(labels(places.held('near'))).toEqual(yours.map((t) => (t === now.drawn ? `${tileName(t)}, just drawn` : tileName(t))));
      expect(label(places.drawn())).toBe(now.drawn === null ? null : `${tileName(now.drawn)}, just drawn`);

      for (const { seat, handCount, melds, bonus } of now.seats) {
        const side = sideOf(seat, now.you);
        const name = playerName(table(now.you), seat);
        expect(label(places.playerAround(places.portrait(side)!))).toBe(name);
        expect(places.held(side)).toHaveLength(handCount);
        if (side !== 'near') {
          expect(label(places.playerAround(places.lastHeld(side)!))).toBe(name);
          expect(places.lastHeld(side)).toBe(places.held(side).at(-1));
        }
        melds.forEach((m, i) => {
          // Someone else's concealed gang shows only backs.
          expect(labels(places.set(side, i)!.children)).toEqual(m.tiles.length ? m.tiles.map(tileName) : [null, null, null, null]);
          // Two players can show the same kind of set.
          if (side !== 'near') expect(label(places.playerAround(places.set(side, i)!))).toBe(name);
          seen.add(`${side} set`);
        });
        expect(places.set(side, melds.length)).toBeNull();
        for (const t of bonus) {
          expect(label(places.bonus(t)!.firstElementChild)).toBe(tileName(t));
          expect(label(places.playerAround(places.bonus(t)!))).toBe(side === 'near' ? null : name);
          seen.add(`${side} bonus`);
        }
      }
      if (now.drawn !== null) seen.add('drawn');
    }
    seats.forEach((s) => s.leave());
  }
  expect([...seen].sort()).toEqual(['drawn', ...SIDES.flatMap((s) => [`${s} bonus`, `${s} set`])].sort());
}, 20_000);

it('ignores the fading picture of a table that has gone', () => {
  // The last view in which you hold a tile you drew, so that everything is on the table
  const now = [...hand(7)].map((s) => s.now).filter((v) => !v.result && v.drawn !== null && v.seats[v.you].bonus.length).at(-1)!;
  const { places, see, leave } = sitAt(now.you);
  see(now);
  const bonus = now.seats[now.you].bonus[0];
  const everything = () => [
    places.table.current, places.middle(), places.marble(), places.sign(), places.drawn(), places.bonus(bonus),
    ...SIDES.flatMap((s) => [places.portrait(s), places.set(s, 0), ...places.held(s)]),
    ...(['right', 'far', 'left'] as const).map((s) => places.lastHeld(s)),
  ].filter((el) => el !== null);
  const before = everything();
  expect(before.length).toBeGreaterThan(40);

  const old = document.createElement('div');
  old.className = 'gone';
  old.append(places.table.current!.cloneNode(true));
  // First on the page, where a search of the whole page would find it
  document.body.prepend(old);
  expect(document.querySelector('.table')).toBe(old.firstElementChild);
  expect(everything()).toEqual(before);
  expect(everything().some((el) => old.contains(el))).toBe(false);

  leave();
  expect(everything()).toEqual([]);
});
