// @vitest-environment happy-dom
import { act, createElement, type ComponentProps } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Door } from '../src/Door.js';

// There is nothing here to play music on.
vi.mock('../src/music.js', () => ({}));

const ID = 'web-AAAAAAAAAAAAAAAAAAAAAA';
let page: HTMLElement;
let root: ReturnType<typeof createRoot>;
let answer: () => void;
const enter = vi.fn<ComponentProps<typeof Door>['enter']>();
const button = (words: string) => [...page.querySelectorAll('button')].find((b) => b.textContent === words || b.getAttribute('aria-label') === words)!;
const press = (words: string) => act(async () => button(words).click());
function type(text: string) {
  const box = page.querySelector('input')!;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, text);
  return act(async () => { box.dispatchEvent(new Event('input', { bubbles: true })); });
}

beforeEach(async () => {
  enter.mockClear();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('fetch', () => new Promise<Response>((done) => { answer = () => done(Response.json({ id: ID })); }));
  page = document.body.appendChild(document.createElement('div'));
  root = createRoot(page);
  await act(async () => root.render(createElement(Door, { linked: null, refused: null, enter })));
  await type('Mei');
  await press('Join Table');
  await type('K7M4PX');
  await press('Join Table');
});
afterEach(async () => {
  await act(async () => root.unmount());
  page.remove();
  vi.unstubAllGlobals();
});

it('goes to the table once the server has found it', async () => {
  await act(async () => answer());
  expect(enter).toHaveBeenCalledWith(ID, 'Mei');
});

it('stays out if they went back while it was looking, and can look again', async () => {
  await press('Back');
  const late = answer;
  await act(async () => late());
  expect(enter).not.toHaveBeenCalled();
  expect(button('New Table').disabled).toBe(false);
  await press('New Table');
  await act(async () => answer());
  expect(enter).toHaveBeenCalledTimes(1);
});

it('stays out if the whole screen has gone', async () => {
  await act(async () => root.render(null));
  await act(async () => answer());
  expect(enter).not.toHaveBeenCalled();
});
