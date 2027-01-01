// @vitest-environment happy-dom
import { createElement, type ComponentProps } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DEFAULT_RULES, createGame, viewFor, type PlayerView } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { QUIET } from '../src/changes.js';
import { tablePlaces } from '../src/places.js';
import { Table } from '../src/Table.js';

const drawn = vi.hoisted(() => ({ kinds: [] as number[] }));
vi.mock('../src/Art.js', async (original) => {
  const art = await original<typeof import('../src/Art.js')>();
  return { ...art, Picture: (props: ComponentProps<typeof art.Picture>) => { drawn.kinds.push(props.kind); return createElement(art.Picture, props); } };
});

const table = {
  you: 0,
  settings: { rules: DEFAULT_RULES, turn: 20_000, claim: 15_000, bots: 'normal' },
  seats: ['Ann', 'Ben', 'Cat', 'Dan'].map((name) => ({ name, avatar: null, bot: false, connected: true, ready: false, agreed: false, choice: null, away: false, next: null, left: null, host: false })),
} as unknown as Snapshot['table'];
const start = viewFor(createGame({}, '1'.padStart(64, '0')).state, 0);
const withSeat = (game: PlayerView, seat: number, change: object) =>
  ({ ...game, seats: game.seats.map((s) => (s.seat === seat ? { ...s, ...change } : s)) }) as PlayerView;

const FULL = 24;
/** The size at which each part fits. There is no layout here. */
const ROOM = { discards: 20, far: 13, side: 24 };
/** What the fitting did, in order: `reset`, `read` (the browser has to work out the table) or `shrink` */
let steps: { does: string; part: string }[];

const nameOf = (el: Element) => (el.classList.contains('discards') ? 'discards' : ['right', 'far', 'left'].find((s) => el.classList.contains(s))!);
const sizeOf = (el: Element) => parseFloat((el as HTMLElement).style.getPropertyValue('--small')) || FULL;

/** happy-dom keeps some of these on one class and some on the other. */
const owner = (name: string) => (Object.hasOwn(HTMLElement.prototype, name) ? HTMLElement : Element).prototype as HTMLElement;

beforeEach(() => {
  steps = [];
  drawn.kinds = [];
  const real = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation((el) => {
    if (!el.matches('.player, .discards')) return real(el);
    return { getPropertyValue: () => { steps.push({ does: 'read', part: nameOf(el) }); return `${sizeOf(el)}px`; } } as unknown as CSSStyleDeclaration;
  });
  const room = (el: Element) => (el.classList.contains('discards') ? ROOM.discards : el.classList.contains('far') ? ROOM.far : ROOM.side);
  for (const [scroll, client] of [['scrollHeight', 'clientHeight'], ['scrollWidth', 'clientWidth']] as const) {
    vi.spyOn(owner(scroll), scroll, 'get').mockImplementation(function (this: Element) { return sizeOf(this) > room(this) ? 200 : 100; });
    vi.spyOn(owner(client), client, 'get').mockReturnValue(100);
  }
});
afterEach(() => { document.body.replaceChildren(); vi.restoreAllMocks(); });

/** Writes down what happens to the size of each part from now on */
function watch(table: HTMLElement) {
  steps = [];
  for (const el of table.querySelectorAll<HTMLElement>('.top > :is(.player, .discards)')) {
    const real = el.style, part = nameOf(el);
    Object.defineProperty(el, 'style', { configurable: true, value: {
      getPropertyValue: (name: string) => real.getPropertyValue(name),
      removeProperty: (name: string) => { steps.push({ does: 'reset', part }); return real.removeProperty(name); },
      setProperty: (name: string, value: string) => { steps.push({ does: 'shrink', part }); real.setProperty(name, value); },
    } });
  }
}

function sit() {
  const root = createRoot(document.body.appendChild(document.createElement('div')));
  const places = tablePlaces();
  return {
    places,
    see: (game: PlayerView) => flushSync(() => root.render(createElement(Table, { table, game, changes: { ...QUIET }, places, endsAt: null, waiting: false, act: () => {}, leave: () => {} }))),
    leave: () => flushSync(() => root.unmount()),
  };
}

it('shrinks each part until its tiles fit, and resets them all before it reads any', () => {
  const { places, see, leave } = sit();
  see(start);
  const size = (selector: string) => [...places.table.current!.querySelectorAll<HTMLElement>(selector)].map(sizeOf);
  expect(size('.top > .discards')).toEqual([20, 20, 20, 20]);
  expect(size('.top > .player.far')).toEqual([13]);
  expect(size('.top > :is(.player.left, .player.right)')).toEqual([24, 24]);

  watch(places.table.current!);
  see(withSeat(withSeat(start, 1, { discards: [0] }), 2, { handCount: 11 }));
  expect(new Set(steps.map((s) => s.part))).toEqual(new Set(['far', 'discards']));
  const last = steps.map((s) => s.does).lastIndexOf('reset'), first = steps.findIndex((s) => s.does !== 'reset');
  expect(steps.some((s) => s.does === 'reset')).toBe(true);
  expect(last).toBeLessThan(first);
  expect(size('.top > .discards')).toEqual([20, 20, 20, 20]);
  leave();
});

it('fits only the parts whose tiles changed', () => {
  const { places, see, leave } = sit();
  see(start);
  watch(places.table.current!);
  see(withSeat(start, 1, { handCount: start.seats[1].handCount + 1 }));
  expect(new Set(steps.map((s) => s.part))).toEqual(new Set(['right']));
  steps = [];
  see({ ...start, version: start.version + 1, seats: withSeat(start, 1, { handCount: start.seats[1].handCount + 1 }).seats });
  expect(steps).toEqual([]);
  leave();
});

it('draws the art of a tile in your hand once, however often the table changes', () => {
  const { see, leave } = sit();
  see(start);
  const held = start.seats[0].hand!.length;
  expect(drawn.kinds).toHaveLength(held);
  see(withSeat(start, 1, { discards: [0] }));
  see(withSeat(start, 1, { discards: [0, 4] }));
  expect(drawn.kinds).toHaveLength(held);
  leave();
});
