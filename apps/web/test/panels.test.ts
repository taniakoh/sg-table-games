// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_RULES } from '@sg-table-games/mahjong';
import type { SeatInfo, Snapshot } from '@sg-table-games/server/messages';
import { TOPICS } from '../src/Guide.js';
import { Lobby } from '../src/Lobby.js';
import { setSound } from '../src/sound.js';

// It starts the music, which needs a real browser.
vi.mock('../src/Settings.js', () => ({ Settings: () => null }));

const empty: SeatInfo = { name: null, avatar: null, bot: false, connected: false, ready: false, agreed: false, choice: null, away: false, next: null, left: null, host: false };
const table = (): Snapshot['table'] => ({
  you: null, me: { name: 'Ann', avatar: null }, seats: [empty, empty, empty, empty], host: 'Ann', youHost: true, youStart: false, waitingFor: null, playing: false,
  progress: null, playedForYou: false, settings: { rules: DEFAULT_RULES, turn: 20_000, claim: 15_000, bots: 'normal' }, code: null,
});

let page: HTMLElement;
let root: ReturnType<typeof createRoot>;
const button = (label: string) => page.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
const show = () => act(async () => root.render(createElement(Lobby, { title: 'T', table: table(), lobby: () => {}, toGames: () => {} })));

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  setSound(false); // A key press would start it, which needs a real browser.
  page = document.body.appendChild(document.createElement('div'));
  root = createRoot(page);
  await show();
});
afterEach(async () => {
  await act(async () => root.unmount());
  page.remove();
  vi.unstubAllGlobals();
});

it.each([['How to play', '.guide'], ['House rules', '.house']])('%s closes from inside the panel, or with Escape', async (label, panel) => {
  const open = () => act(async () => button(label)!.click());
  await open();
  expect(page.querySelector(panel)!.contains(button('Close'))).toBe(true);
  expect(page.querySelector(panel)!.contains(document.activeElement)).toBe(true);
  expect(button(label)).toBeNull();
  await act(async () => button('Close')!.click());
  expect(page.querySelector(panel)).toBeNull();
  expect(document.activeElement).toBe(button(label));

  await open();
  await act(async () => { document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
  expect(page.querySelector(panel)).toBeNull();
});

it('leaves the keyboard where it is when the table changes behind the house rules', async () => {
  await act(async () => button('House rules')!.click());
  const select = page.querySelector('select')!;
  select.focus();
  await show();
  expect(document.activeElement).toBe(select);
});

describe('finding your way in the guide', () => {
  const title = () => page.querySelector('.guide h3')!.textContent;
  const press = (b: HTMLElement) => act(async () => b.click());

  it('starts new players with the goal, and comes back to where you were', async () => {
    vi.resetModules();
    localStorage.clear();
    const { Lobby: Fresh } = await import('../src/Lobby.js');
    await act(async () => root.render(createElement(Fresh, { title: 'T', table: table(), lobby: () => {}, toGames: () => {} })));
    await press(button('How to play')!);
    expect(title()).toBe('Goal');
    await press(page.querySelector<HTMLButtonElement>('.next')!);
    expect(title()).toBe('Tiles');
    const text = page.querySelector<HTMLElement>('.page')!;
    await act(async () => { text.scrollTop = 120; text.dispatchEvent(new Event('scroll', { bubbles: true })); });
    await press(button('Close')!);
    await press(button('How to play')!);
    expect(title()).toBe('Tiles');
    expect(page.querySelector('.page')!.scrollTop).toBe(120);
  });

  it('opens another topic from its name in the text', async () => {
    await press(button('How to play')!);
    const tab = (name: string) => [...page.querySelectorAll<HTMLElement>('[role=tab]')].find((t) => t.textContent === name)!;
    await press(tab('Goal'));
    await press(page.querySelector<HTMLElement>('.to')!);
    expect(title()).toBe('Tai');
    expect(document.activeElement).toBe(page.querySelector('.page'));
    await press(tab('Controls'));
    expect(page.querySelector('.next')).toBeNull();
  });

  it('names only topics that exist', () => {
    const settings = table().settings;
    const named = TOPICS.flatMap(({ Body }) => [...renderToStaticMarkup(createElement(Body, { settings })).matchAll(/class="to">([^<]+)/g)].map((m) => m[1]));
    expect(named.length).toBeGreaterThan(0);
    expect(TOPICS.map((t) => t.name)).toEqual(expect.arrayContaining(named));
  });
});
