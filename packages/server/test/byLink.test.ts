import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Player } from '../scripts/player.js';
import { signToken } from '../src/identity.js';
import { checkTogether } from './secrets.js';
import { begin, startServer, type Server } from './server.js';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
let server: Server;
beforeAll(async () => { server = await startServer({ hold: 300 }, { GUESTS: '', LINKS: 'on', DISCORD_CLIENT_SECRET: 'test-secret' }); }, 60_000);
afterAll(() => server?.close());

let addresses = 0;
/** Each test comes from its own address, because the limits last a minute. */
const newAddress = () => `203.0.113.${++addresses}`;
const post = (at: Server, path: string, body: unknown, address: string) =>
  fetch(new URL(path, at.url), { method: 'POST', body: JSON.stringify(body), headers: { 'CF-Connecting-IP': address } });
async function newTable(at = server): Promise<{ id: string; code: string }> {
  const response = await post(at, '/api/tables', {}, newAddress());
  expect(response.status).toBe(200);
  return response.json() as Promise<{ id: string; code: string }>;
}
const find = async (code: unknown, address = newAddress(), at = server) => {
  const response = await post(at, '/api/codes', { code }, address);
  return response.ok ? ((await response.json()) as { id: string }).id : response.status;
};
function guest(id: string, name?: string, token?: string, at = server) {
  const p = new Player(at.url.href, id, token);
  p.name = name;
  return p;
}
async function refusal(id: string, name?: string, token?: string, at = server) {
  const p = guest(id, name, token, at);
  const code = await p.nextError(() => p.connect());
  expect(p.latest).toBeNull();
  p.close();
  return code;
}
const nameOf = (p: Player) => p.latest!.table.me.name;

describe('making and finding a table', () => {
  it('lets four friends join by link or code and play, seeing no hidden tiles or tokens', async () => {
    const { id, code } = await newTable();
    expect(await find(`${code.slice(0, 3)}-${code.slice(3)}`.toLowerCase())).toBe(id);
    const players: Player[] = [];
    for (const [i, name] of ['Mei', ' mei\u200b ', 'Ah Huat', '陈大文'].entries()) {
      const p = await guest(id, name).join();
      await p.sit(i as 0 | 1 | 2 | 3);
      players.push(p);
    }
    expect(players.map(nameOf)).toEqual(['Mei', 'mei 2', 'Ah Huat', '陈大文']);
    expect(players[3].latest!.table.code).toBe(code);
    await begin(players);
    expect(checkTogether(players.map((p) => p.log.filter((m) => m.type !== 'error' && m.game)))).toBeGreaterThan(3);
    for (const p of players) for (const other of players) expect(JSON.stringify(p.log)).not.toContain(other.token);

    // The same token gets the same seat back after a drop, under the name everyone knows.
    const [, second] = players;
    second.close();
    await players[0].until(() => players[0].latest!.table.seats[1].away, 'the hold to run out');
    second.name = 'Somebody else';
    await second.join();
    expect(second.latest!.table).toMatchObject({ you: 1, me: { name: 'mei 2' } });
    for (const p of players) p.close();
  }, 30_000);

  it('refuses a table that was never made, and a code that no table has', async () => {
    expect(await refusal('web-AAAAAAAAAAAAAAAAAAAAAA', 'Mei')).toBe('no-table');
    const { code } = await newTable();
    const wrong = (code[0] === 'B' ? 'C' : 'B') + code.slice(1);
    for (const typed of [wrong, 'nonsense', '', null, 7]) expect(await find(typed)).toBe(404);
    expect((await fetch(new URL('/api/codes', server.url), { method: 'POST', body: 'nonsense', headers: { 'CF-Connecting-IP': newAddress() } })).status).toBe(404);
    expect((await fetch(new URL('/api/tables', server.url))).status).toBe(404);
  });
});

describe('who may join', () => {
  it('keeps guests out of Discord tables, and Discord players out of link tables', async () => {
    expect(await refusal('i-1-gc-2-3', 'Mei')).toBe('bad-token');
    const { id } = await newTable();
    const discord = await signToken({ playerId: '101', name: 'Player 1', avatar: null }, 'test-secret');
    expect(await refusal(id, 'Mei', discord)).toBe('bad-token');
    expect(await refusal(id, 'Mei', 'guess')).toBe('bad-token');
  });

  it('refuses a name that is missing, blank or too long', async () => {
    const { id } = await newTable();
    for (const name of [undefined, '\u200b \u3164', 'a'.repeat(17), 'a'.repeat(500)]) expect(await refusal(id, name)).toBe('bad-name');
  });
});

describe('limits', () => {
  it('stops one address making tables or trying codes without end, and nobody else', async () => {
    const address = newAddress();
    /** How many are answered before the first refusal. More than 10 only if a new minute begins on the way. */
    const allowed = async (path: string) => {
      for (let i = 0; i < 21; i++) if ((await post(server, path, { code: 'BBBBBB' }, address)).status === 429) return i;
      return Infinity;
    };
    for (const path of ['/api/tables', '/api/codes']) {
      const count = await allowed(path);
      expect(count).toBeGreaterThanOrEqual(10);
      expect(count).toBeLessThanOrEqual(20);
    }
    const { code } = await newTable();
    await allowed('/api/codes');
    // Even the right code gets no answer, so there is no use in going on.
    expect(await find(code, address)).toBe(429);
    expect(await find(code)).not.toBe(429);
  });

  it('allows 12 connections to a table', async () => {
    const { id } = await newTable();
    const all: Player[] = [];
    for (let i = 0; i < 12; i++) all.push(await guest(id, 'Mei').join());
    const extra = guest(id, 'Mei');
    await extra.open();
    await vi.waitFor(() => expect(extra.dropped).toBe(true), 4_000);
    expect(extra.log).toMatchObject([{ type: 'error', code: 'table-full' }]);
    all[0].close();
    await all[1].until(() => all[1].latest!.table.youHost, 'the first to go');
    all.push(await guest(id, 'Mei').join());
    for (const p of all) p.close();
  }, 30_000);
});

describe('a table that is no longer used', () => {
  it('is deleted along with its code, whether everyone left or nobody came', async () => {
    const EMPTY = 4_000;
    const short = await startServer({ hold: 300, empty: EMPTY }, { GUESTS: '', LINKS: 'on' });
    try {
      await newTable(short);
      const left = await newTable(short), unused = await newTable(short);
      const p = await guest(left.id, 'Mei', undefined, short).join();
      await wait(EMPTY + 500);
      expect(await find(unused.code, newAddress(), short)).toBe(404);
      expect(await find(left.code, newAddress(), short)).toBe(left.id);
      p.close();
      await wait(EMPTY + 500);
      expect(await find(left.code, newAddress(), short)).toBe(404);
      for (const { id } of [unused, left]) expect(await refusal(id, 'Mei', undefined, short)).toBe('no-table');
    } finally {
      await short.close();
    }
  }, 60_000);
});

describe('with links off', () => {
  it('makes, finds and joins nothing', async () => {
    const off = await startServer({}, { GUESTS: 'on', LINKS: 'off' });
    try {
      for (const path of ['/api/tables', '/api/codes']) expect((await post(off, path, { code: 'BBBBBB' }, newAddress())).status).toBe(404);
      expect(await refusal('web-AAAAAAAAAAAAAAAAAAAAAA', 'Mei', undefined, off)).toBe('no-table');
      await guest('main', undefined, undefined, off).join().then((p) => p.close());
    } finally {
      await off.close();
    }
  }, 60_000);
});
