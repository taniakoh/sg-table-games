// @vitest-environment happy-dom
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { DEFAULT_RULES } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { found } from '../src/changes.js';
import { tablePlaces } from '../src/places.js';
import { Table } from '../src/Table.js';
import { hand, screen } from './watch.js';

const table = {
  you: 0,
  settings: { rules: DEFAULT_RULES, turn: 20_000, claim: 15_000, bots: 'normal' },
  seats: ['Ann', 'Ben', 'Cat', 'Dan'].map((name) => ({ name, avatar: null, bot: false, connected: true, ready: false, agreed: false, choice: null, away: false, next: null, left: null, host: false })),
} as unknown as Snapshot['table'];

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
  delete (Element.prototype as Partial<Element>).animate;
});

/** Looking at the page after changing it makes the browser work out the whole table again, which a slow phone shows as a stutter. */
it('looks at the whole table before it moves any of it', () => {
  let steps: string[] = [];
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(() => { steps.push('look'); return new DOMRect(10, 10, 20, 30); });
  const real = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation((el) => { steps.push('look'); return real(el); });
  for (const size of ['offsetWidth', 'offsetHeight'] as const) {
    vi.spyOn(HTMLElement.prototype, size, 'get').mockImplementation(() => { steps.push('look'); return 20; });
  }
  Element.prototype.animate = function () {
    // Someone's points bounce on their own, and nothing else on the table depends on them.
    if (!this.closest('.under')) steps.push('move');
    return { cancel() {} } as Animation;
  };

  const places = tablePlaces(), you = screen();
  const root = createRoot(document.body.appendChild(document.createElement('div')));
  const late: string[] = [];
  let throws = 0, draws = 0;
  for (const { now } of [...hand(7)].filter((s) => s.now.you === 0 && !s.now.result).slice(0, 60)) {
    const changes = you.see(now);
    steps = [];
    flushSync(() => root.render(createElement(Table, { table, game: now, changes, places, endsAt: null, waiting: false, act: () => {}, leave: () => {} })));
    // Flowers are rare, and look for themselves.
    if (found(changes, 'bonus') || !steps.includes('move')) continue;
    if (found(changes, 'threw') && places.table.current!.querySelector('.flying')) throws++;
    if (places.table.current!.querySelector('.drawing')) draws++;
    if (steps.lastIndexOf('look') > steps.indexOf('move')) late.push(changes.facts.map((f) => f.type).join());
  }
  expect(late).toEqual([]);
  expect(throws).toBeGreaterThan(3);
  expect(draws).toBeGreaterThan(1);
  flushSync(() => root.unmount());
}, 60_000);
