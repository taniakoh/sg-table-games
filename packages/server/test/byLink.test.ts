import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Player } from '../scripts/player.js';
import { signToken } from '../src/identity.js';
import { find, guest, nameOf, newAddress, newTable, post, refusal } from './link-guests.js';
import { checkTogether } from './secrets.js';
import { begin, startServer, type Server } from './server.js';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
let server: Server;
beforeAll(async () => { server = await startServer({ hold: 300 }, { GUESTS: '', LINKS: 'on', DISCORD_CLIENT_SECRET: 'test-secret' }); }, 60_000);
afterAll(() => server?.close());

describe('making and finding a table', () => {
  it('lets four friends join by link or code and play, seeing no hidden tiles or tokens', async () => {
    const { id, code } = await newTable(server);
    expect(await find(server, `${code.slice(0, 3)}-${code.slice(3)}`.toLowerCase())).toBe(id);
    const players: Player[] = [];
    for (const [i, name] of ['Mei', ' mei\u200b ', 'Ah Huat', '陈大文'].entries()) {
      const p = await guest(server, id, name).join();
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
    expect(await refusal(server, 'web-AAAAAAAAAAAAAAAAAAAAAA', 'Mei')).toBe('no-table');
    const { code } = await newTable(server);
    const wrong = (code[0] === 'B' ? 'C' : 'B') + code.slice(1);
    for (const typed of [wrong, 'nonsense', '', null, 7]) expect(await find(server, typed)).toBe(404);
    expect((await fetch(new URL('/api/codes', server.url), { method: 'POST', body: 'nonsense', headers: { 'CF-Connecting-IP': newAddress() } })).status).toBe(404);
    expect((await fetch(new URL('/api/tables', server.url))).status).toBe(404);
  });
});

describe('a code', () => {
  it('belongs to one table at a time', async () => {
    const { CODES } = await server.env();
    const code = CODES.getByName('BBBBBB');
    expect(await code.take('web-first')).toBe(true);
    expect(await code.take('web-second')).toBe(false);
    expect(await code.find()).toBe('web-first');
    // Another table cannot give it away.
    await code.release('web-second');
    expect(await code.find()).toBe('web-first');
    await code.release('web-first');
    expect(await code.take('web-second')).toBe(true);
  });
});

describe('who may join', () => {
  it('keeps guests out of Discord tables, and Discord players out of link tables', async () => {
    expect(await refusal(server, 'i-1-gc-2-3', 'Mei')).toBe('bad-token');
    const { id } = await newTable(server);
    const discord = await signToken({ playerId: '101', name: 'Player 1', avatar: null }, 'test-secret');
    expect(await refusal(server, id, 'Mei', discord)).toBe('bad-token');
    expect(await refusal(server, id, 'Mei', 'guess')).toBe('bad-token');
  });

  it('refuses a name that is missing, blank or too long', async () => {
    const { id } = await newTable(server);
    for (const name of [undefined, '\u200b \u3164', 'a'.repeat(17), 'a'.repeat(500)]) expect(await refusal(server, id, name)).toBe('bad-name');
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
    const { code } = await newTable(server);
    await allowed('/api/codes');
    // Even the right code gets no answer, so there is no use in going on.
    expect(await find(server, code, address)).toBe(429);
    expect(await find(server, code)).not.toBe(429);
  });

  it('allows 12 connections to a table', async () => {
    const { id } = await newTable(server);
    const all: Player[] = [];
    for (let i = 0; i < 12; i++) all.push(await guest(server, id, 'Mei').join());
    const extra = guest(server, id, 'Mei');
    await extra.connect();
    await vi.waitFor(() => expect(extra.dropped).toBe(true), 4_000);
    expect(extra.log).toMatchObject([{ type: 'error', code: 'table-full' }]);
    all[0].close();
    await all[1].until(() => all[1].latest!.table.youHost, 'the first to go');
    all.push(await guest(server, id, 'Mei').join());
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
      const p = await guest(short, left.id, 'Mei').join();
      await wait(EMPTY + 500);
      expect(await find(short, unused.code)).toBe(404);
      expect(await find(short, left.code)).toBe(left.id);
      p.close();
      await wait(EMPTY + 500);
      expect(await find(short, left.code)).toBe(404);
      for (const { id } of [unused, left]) expect(await refusal(short, id, 'Mei')).toBe('no-table');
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
      // One that was made before they were switched off. Without that there would be nothing to refuse.
      const id = 'web-AAAAAAAAAAAAAAAAAAAAAA', code = 'K7M4PX';
      const { TABLES, CODES } = await off.env();
      expect(await CODES.getByName(code).take(id)).toBe(true);
      await TABLES.getByName(id).open(id, code);
      expect(await find(off, code)).toBe(404);
      expect(await refusal(off, id, 'Mei')).toBe('no-table');
      await guest(off, 'main', undefined).join().then((p) => p.close());
    } finally {
      await off.close();
    }
  }, 60_000);
});
