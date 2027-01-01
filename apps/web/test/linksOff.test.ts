// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

class FakeSocket {
  static readonly OPEN = 1;
  static all: FakeSocket[] = [];
  readyState = 1;
  onopen = () => {};
  onclose = () => {};
  onmessage = (_: { data: string }) => {};
  constructor(readonly url: string) { FakeSocket.all.push(this); }
  send() {}
  close() { this.readyState = 3; }
}

let App: typeof import('../src/App.js').App;
// The whole app takes a while to load when other tests run at the same time.
beforeAll(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('WebSocket', FakeSocket);
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_LINKS', '');
  history.replaceState(null, '', '/?table=web-AAAAAAAAAAAAAAAAAAAAAA');
  ({ App } = await import('../src/App.js'));
}, 60_000);
afterAll(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it('says that a table has closed if links were switched off after it was shared', async () => {
  const page = document.createElement('div');
  const root = createRoot(page);
  await act(async () => root.render(createElement(App)));
  expect(page.textContent).toContain('Joining the table');
  const [socket] = FakeSocket.all;
  await act(async () => { socket.onopen(); socket.onmessage({ data: JSON.stringify({ type: 'error', code: 'no-table' }) }); });
  expect(page.textContent).toContain('This table has closed.');
  expect(page.textContent).not.toContain('Joining the table');
  await act(async () => root.unmount());
});
