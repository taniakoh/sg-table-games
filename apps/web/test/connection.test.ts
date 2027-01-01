import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ServerMessage } from '@sg-table-games/server/messages';
import { Connection } from '../src/connection.js';

class FakeSocket {
  static readonly OPEN = 1;
  static all: FakeSocket[] = [];
  static get last() { return FakeSocket.all.at(-1)!; }
  readyState = 0;
  sent: string[] = [];
  onopen = () => {};
  onclose = () => {};
  onmessage = (_: { data: string }) => {};
  constructor(readonly url: string) { FakeSocket.all.push(this); }
  send(text: string) { this.sent.push(text); }
  /** Like a dead network: closing does not call onclose. */
  close(code?: number) { this.readyState = 3; this.closedWith = code; }
  closedWith: number | undefined;
  accept() { this.readyState = 1; this.onopen(); }
  receive(message: unknown) { this.onmessage({ data: typeof message === 'string' ? message : JSON.stringify(message) }); }
  drop() { this.readyState = 3; this.onclose(); }
}

const join = { type: 'join', token: 'me', instanceId: 'main' } as const;
const view = { type: 'view', game: null };
let live: boolean[];
let messages: ServerMessage[];
let refused: string[];
let connection: Connection;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('WebSocket', FakeSocket);
  FakeSocket.all = [];
  live = [];
  messages = [];
  refused = [];
  connection = new Connection('ws://x/ws/main', join, { onLive: (l) => live.push(l), onMessage: (m) => messages.push(m), onRefused: (code) => refused.push(code) });
});
afterEach(() => {
  connection.stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const goLive = () => { FakeSocket.last.accept(); FakeSocket.last.receive(view); };

it('is live only once the server has sent a view', () => {
  FakeSocket.last.accept();
  expect(FakeSocket.last.sent).toEqual([JSON.stringify(join)]);
  expect(connection.send({ type: 'lobby', op: 'start' })).toBe(false);
  FakeSocket.last.receive(view);
  expect(live).toEqual([true]);
  expect(connection.send({ type: 'lobby', op: 'start' })).toBe(true);
});

it('rejoins as the same player after a drop', () => {
  goLive();
  FakeSocket.last.drop();
  expect(live).toEqual([true, false]);
  expect(connection.send({ type: 'lobby', op: 'start' })).toBe(false);
  vi.advanceTimersByTime(500);
  expect(FakeSocket.all).toHaveLength(2);
  goLive();
  expect(FakeSocket.last.sent).toEqual([JSON.stringify(join)]);
  expect(live).toEqual([true, false, true]);
});

it('keeps trying while the server is down, at most 5 seconds apart, then retries quickly next time', () => {
  goLive();
  FakeSocket.last.drop();
  for (let i = 0; i < 20; i++) {
    const tries = FakeSocket.all.length;
    vi.advanceTimersByTime(5_000);
    expect(FakeSocket.all.length).toBeGreaterThan(tries);
    if (FakeSocket.last.readyState !== 3) FakeSocket.last.drop();
  }
  vi.advanceTimersByTime(5_000);
  goLive();
  const tries = FakeSocket.all.length;
  FakeSocket.last.drop();
  vi.advanceTimersByTime(500);
  expect(FakeSocket.all).toHaveLength(tries + 1);
});

it('replaces a socket that looks open but has stopped answering', () => {
  goLive();
  const first = FakeSocket.last;
  vi.advanceTimersByTime(10_000);
  expect(first.sent.at(-1)).toBe('ping');
  first.receive('pong');
  vi.advanceTimersByTime(10_000);
  expect(live).toEqual([true]);
  vi.advanceTimersByTime(10_000);
  expect(live).toEqual([true, false]);
  vi.advanceTimersByTime(500);
  expect(FakeSocket.last).not.toBe(first);
  goLive();
  first.receive({ type: 'error', code: 'stale' });
  expect(messages.map((m) => m.type)).toEqual(['view', 'view']);
});

it('gives up on an attempt that never gets a view', () => {
  FakeSocket.last.accept();
  vi.advanceTimersByTime(10_500);
  expect(FakeSocket.all).toHaveLength(2);
});

it('does not retry when the server refuses the join', () => {
  FakeSocket.last.accept();
  FakeSocket.last.receive({ type: 'error', code: 'bad-token' });
  vi.advanceTimersByTime(60_000);
  expect(FakeSocket.all).toHaveLength(1);
  expect(messages).toEqual([{ type: 'error', code: 'bad-token' }]);
});

it('gives up on a table that has closed or a name that will not do, even after a drop', () => {
  for (const code of ['no-table', 'bad-name']) {
    goLive();
    FakeSocket.last.drop();
    vi.advanceTimersByTime(500);
    FakeSocket.last.accept();
    FakeSocket.last.receive({ type: 'error', code });
    const tries = FakeSocket.all.length;
    FakeSocket.last.drop();
    vi.advanceTimersByTime(60_000);
    expect(FakeSocket.all).toHaveLength(tries);
    expect(refused.at(-1)).toBe(code);
    connection.retryNow();
  }
});

it('gives up on a full table only if it never got in', () => {
  goLive();
  FakeSocket.last.drop();
  vi.advanceTimersByTime(500);
  // The server says so and hangs up.
  FakeSocket.last.accept();
  FakeSocket.last.receive({ type: 'error', code: 'table-full' });
  FakeSocket.last.drop();
  vi.advanceTimersByTime(5_000);
  expect(FakeSocket.all).toHaveLength(3);
  expect(refused).toEqual([]);

  const second = new Connection('ws://x/ws/web-x', join, { onLive: () => {}, onMessage: () => {}, onRefused: (code) => refused.push(code) });
  FakeSocket.last.accept();
  FakeSocket.last.receive({ type: 'error', code: 'table-full' });
  FakeSocket.last.drop();
  const tries = FakeSocket.all.length;
  vi.advanceTimersByTime(4_000);
  expect(refused).toEqual(['table-full']);
  expect(FakeSocket.all.length).toBe(tries);
  second.stop();
});

it('tells the server when they leave on purpose, but not when it replaces a dead connection', () => {
  goLive();
  const first = FakeSocket.last;
  vi.advanceTimersByTime(20_000);
  expect(first).toMatchObject({ readyState: 3, closedWith: undefined });
  vi.advanceTimersByTime(500);
  goLive();
  connection.stop();
  expect(FakeSocket.last.closedWith).toBe(1000);
});

it('retries at once when asked, and never after being stopped', () => {
  goLive();
  FakeSocket.last.drop();
  connection.retryNow();
  expect(FakeSocket.all).toHaveLength(2);
  connection.retryNow();
  expect(FakeSocket.all).toHaveLength(2);
  connection.stop();
  vi.advanceTimersByTime(60_000);
  expect(FakeSocket.all).toHaveLength(2);
});
