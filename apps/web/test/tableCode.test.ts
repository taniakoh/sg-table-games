// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TableCode } from '../src/TableCode.js';

let page: HTMLElement;
let root: ReturnType<typeof createRoot>;
const buttons = () => [...page.querySelectorAll('button')];
const show = () => act(async () => root.render(createElement(TableCode, { code: 'K7M4PX' })));

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  history.replaceState(null, '', '/?table=web-AAAAAAAAAAAAAAAAAAAAAA');
  page = document.body.appendChild(document.createElement('div'));
  root = createRoot(page);
});
afterEach(async () => {
  await act(async () => root.unmount());
  page.remove();
  vi.unstubAllGlobals();
});

it('has one button to copy the link and one to share it, and says so at the button pressed', async () => {
  const share = vi.fn(async () => {}), writeText = vi.fn(async () => {});
  vi.stubGlobal('navigator', { share, clipboard: { writeText } });
  await show();
  expect(buttons().map((b) => b.getAttribute('aria-label'))).toEqual(['Copy link', 'Share link']);
  const [copy, send] = buttons();
  await act(async () => copy.click());
  expect(writeText).toHaveBeenCalledTimes(1);
  expect(share).not.toHaveBeenCalled();
  expect(copy.parentElement!.textContent).toBe('Link copied!');
  expect(send.parentElement!.textContent).toBe('');
  await act(async () => send.click());
  expect(share).toHaveBeenCalledTimes(1);
  expect(writeText).toHaveBeenCalledTimes(1);
});

it('only copies where the browser has no share menu', async () => {
  vi.stubGlobal('navigator', { clipboard: {} });
  await show();
  expect(buttons().map((b) => b.getAttribute('aria-label'))).toEqual(['Copy link']);
});
