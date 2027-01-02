// @vitest-environment happy-dom
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { DEFAULT_RULES, SEATS, type PlayerView, type Seat } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { QUIET, type Changes } from '../src/changes.js';
import { playerName, tileName } from '../src/names.js';
import { SIDES, sideOf, tablePlaces } from '../src/places.js';
import { inOrder } from '../src/Sort.js';
import { Table } from '../src/Table.js';
import { hand } from './watch.js';

const NAMES = ['Ann', 'Ben', 'Cat', 'Dan'];
const table = (you: Seat) => ({
  you,
  settings: { rules: DEFAULT_RULES, turn: 20_000, claim: 15_000, bots: 'normal' },
  seats: NAMES.map((name) => ({ name, avatar: null, bot: false, connected: true, ready: false, agreed: false, choice: null, away: false, next: null, left: null, host: false })),
}) as unknown as Snapshot['table'];

/** A real table on the page, which is drawn again for every view */
function sitAt(you: Seat) {
  const places = tablePlaces();
  const box = document.body.appendChild(document.createElement('div'));
  const root = createRoot(box);
  return {
    places,
    see: (game: PlayerView, changes: Changes = QUIET) => flushSync(() => root.render(createElement(Table, { table: table(you), game, changes, places, endsAt: null, waiting: false, act: () => {}, leave: () => {} }))),
    leave: () => flushSync(() => root.unmount()),
  };
}

const label = (el: Element | null) => el?.getAttribute('aria-label') ?? null;
const labels = (els: Iterable<Element>) => [...els].map(label);

afterEach(() => { document.body.replaceChildren(); vi.restoreAllMocks(); });

it('puts everyone on their side, in the order they play', () => {
  expect(SEATS.map((s) => sideOf(s, 0))).toEqual(SIDES);
  expect(SEATS.map((s) => sideOf(s, 2))).toEqual(['far', 'left', 'near', 'right']);
});

it('finds every place in real hands, from all four seats', () => {
  const seen = new Set<string>();
  // Between them, these have a set and a bonus tile on every side. Drawing is slow without a browser, so only some views are checked.
  for (const seed of [7, 9]) {
    const views = [...hand(seed)].map((s) => s.now).filter((v) => !v.result);
    const seats = SEATS.map(sitAt);
    const some = SEATS.flatMap((s) => {
      const theirs = views.filter((v) => v.you === s);
      return [theirs.find((v) => v.claimable), ...theirs.filter((_, i) => i % 20 === 19), theirs.at(-1)].filter((v) => v !== undefined);
    });
    for (const now of some) {
      const { places, see } = seats[now.you];
      see(now);
      expect(places.table.current!.className).toMatch(/^table/);
      expect(places.middle()!.contains(places.marble())).toBe(true);
      expect(places.sign()!.querySelector('.prompt')).not.toBeNull();
      expect(places.table.current!.contains(places.sign())).toBe(true);

      const yours = inOrder(now.seats[now.you].hand!, now.drawn);
      expect(labels(places.held('near'))).toEqual(yours.map((t) => (t === now.drawn ? `${tileName(t)}, just drawn` : tileName(t))));
      const newest = now.latestDiscard;
      expect(label(places.discard())?.replace(', latest discard', '') ?? null).toBe(newest === null ? null : tileName(newest));
      if (newest !== null) seen.add(now.claimable ? 'tile to claim' : 'discard');
      expect(label(places.drawn())).toBe(now.drawn === null ? null : `${tileName(now.drawn)}, just drawn`);

      for (const { seat, handCount, melds, bonus, points, tai } of now.seats) {
        const side = sideOf(seat, now.you);
        const name = playerName(table(now.you), seat);
        expect(label(places.playerAround(places.portrait(side)!))).toBe(name);
        expect(label(places.points(side))).toBe(`${points} points`);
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
        if (side === 'near') expect(places.tai()?.textContent ?? '0 tai').toBe(`${tai.reduce((n, l) => n + l.tai, 0)} tai`);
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
  expect([...seen].sort()).toEqual(['discard', 'drawn', 'tile to claim', ...SIDES.flatMap((s) => [`${s} bonus`, `${s} set`])].sort());
}, 60_000);

it('ignores the fading picture of a table that has gone', () => {
  // The last view in which you hold a tile you drew, so that everything is on the table
  const now = [...hand(7)].map((s) => s.now).filter((v) => !v.result && v.drawn !== null && v.seats[v.you].bonus.length).at(-1)!;
  const { places, see, leave } = sitAt(now.you);
  see(now);
  const bonus = now.seats[now.you].bonus[0];
  const everything = () => [
    places.table.current, places.middle(), places.marble(), places.sign(), places.discard(), places.drawn(), places.bonus(bonus), places.tai(),
    ...SIDES.flatMap((s) => [places.portrait(s), places.points(s), places.set(s, 0), ...places.held(s)]),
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

it('measures the tiles once for each change, and remembers where they lay before it', () => {
  // There is no layout here, so every tile lies where its name says.
  const names: string[] = [];
  const looked = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return new DOMRect(names.push(label(this) ?? this.className));
  });
  const views = [...hand(7)].map((s) => s.now).filter((v) => v.you === 0 && !v.result);
  // You hold a tile you drew, which lies at the end, and then throw one.
  const at = views.findIndex((v, i) => v.drawn !== null && v.latestDiscard !== null && views[i + 1]?.seats[0].discards.length === v.seats[0].discards.length + 1);
  const [was, now] = [views[at], views[at + 1]];
  const { places, see, leave } = sitAt(0);
  const [first, second, third]: Changes[] = [1, 2, 3].map(() => ({ before: null, facts: [] }));

  expect(places.before(first)).toBeNull();
  see(was, first);
  // The table has measured already, so asking again looks at nothing.
  looked.mockClear();
  const before = places.measure(was, first);
  expect(looked).not.toHaveBeenCalled();
  expect(places.before(first)).toBeNull();
  expect(names[before.discard!.x - 1]).toBe(label(places.discard()));
  expect([...before.hand.keys()]).toEqual(inOrder(was.seats[0].hand!, was.drawn));

  // The same answer before and after the new measurement
  expect(places.before(second)).toBe(before);
  see(now, second);
  expect(places.before(second)).toBe(before);
  const after = places.measure(now, second);
  expect(after).not.toBe(before);
  expect([...after.hand.keys()]).toEqual(inOrder(now.seats[0].hand!, now.drawn));

  // Once the table has gone there is nothing to measure, but a call can still start from where the tiles lay.
  leave();
  expect(places.measure(now, third)).toEqual({ discard: null, sign: null, hand: new Map(), handWidth: 0, right: null, far: null, left: null });
  expect(places.before(third)).toBe(after);
});
