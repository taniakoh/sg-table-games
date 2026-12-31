/** What only a real server can show: sockets, storage and the alarm. `made-up.ts` runs the rest without one. */
import { once } from 'node:events';
import { WebSocket as Browser } from 'ws';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { keenOnKongs, Player } from '../scripts/player.js';
import { begin, startServer, type Server } from './server.js';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const version = (p: Player) => p.latest!.game!.version;
const inTurn = (players: Player[]) => players[players[0].latest!.game!.turn];
const discardOf = (p: Player) => p.latest!.game!.legal.find((a) => a.type === 'discard')!;

describe('messages and seats', () => {
  let server: Server;
  beforeAll(async () => { server = await startServer(); }, 60_000);
  afterAll(() => server?.close());

  it('refuses malformed messages and anything sent before joining', async () => {
    const p = new Player(server.url.href, server.newTable());
    await p.open();
    const bad = [
      'nonsense', 'null', '[]', '{"type":"cheat"}', '{"type":"lobby","op":"sit","seat":4}', '{"type":"lobby","op":"sit"}', '{"type":"lobby","op":"show"}',
      '{"type":"action","id":"a","version":0,"action":{"type":"discard"}}',
      '{"type":"action","id":"a","version":0,"action":{"type":"chi","tiles":[1]}}',
      '{"type":"action","id":"","version":0,"action":{"type":"hu"}}',
      '{"type":"action","id":"a","version":"0","action":{"type":"hu"}}',
      `{"type":"join","instanceId":"x","token":"${'a'.repeat(3000)}"}`,
    ];
    for (const text of bad) expect(await p.nextError(() => p.sendRaw(text)), text).toBe('bad-message');
    expect(await p.nextError(() => p.send({ type: 'lobby', op: 'start' }))).toBe('not-joined');
    expect(await p.nextError(() => p.send({ type: 'join', token: p.token, instanceId: 'elsewhere' }))).toBe('wrong-table');
    expect(await p.nextError(() => p.send({ type: 'join', token: 'guess', instanceId: p.tableId }))).toBe('bad-token');
    p.close();
  });

  it('gives each seat to one player and never shares tokens', async () => {
    const id = server.newTable();
    const a = await new Player(server.url.href, id).join();
    const b = await new Player(server.url.href, id).join();
    expect(await a.nextError(() => a.send({ type: 'lobby', op: 'start' }))).toBe('not-seated');
    await a.sit(2);
    expect(await b.nextError(() => b.send({ type: 'lobby', op: 'sit', seat: 2 }))).toBe('seat-taken');
    await a.sit(0);
    await b.sit(2);
    expect(b.latest!.table.seats.map((s) => s.connected)).toEqual([true, false, true, false]);
    expect(JSON.stringify(b.log)).not.toContain(a.token);
    a.close();
    await b.until(() => !b.latest!.table.seats[0].connected, 'the other player to show as away');
    b.close();
  });

  it('takes the seat from the session, and refuses old, future and illegal moves', async () => {
    const players = await server.seated(server.newTable(), 4);
    await begin(players);
    const mover = inTurn(players);
    const other = players[(players.indexOf(mover) + 1) % 4];
    const move = discardOf(mover);
    const forged = JSON.stringify({ type: 'action', id: 'x', version: version(other), action: move, seat: players.indexOf(mover) });
    expect(await other.nextError(() => other.sendRaw(forged))).toBe('illegal');
    expect(await mover.nextError(() => mover.act({ type: 'hu' }))).toBe('illegal');
    expect(await mover.nextError(() => mover.act(move, version(mover) + 1))).toBe('stale');
    expect(await mover.nextError(() => mover.send({ type: 'lobby', op: 'back' }))).toBe('not-now');

    const old = version(mover);
    mover.act(move, old, 'same-id');
    await mover.until(() => version(mover) > old, 'the discard');
    const now = version(mover);
    // The repeat is dropped in silence, so the only answer is the one to the new ID.
    const from = mover.log.length;
    mover.act(move, old, 'same-id');
    expect(await mover.nextError(() => mover.act(move, old, 'new-id'))).toBe('stale');
    expect(mover.log.slice(from)).toMatchObject([{ type: 'error', id: 'new-id' }]);
    expect(version(mover)).toBe(now);
    for (const p of players) p.close();
  });

  it('gives a player their seat and hand back after a reload', async () => {
    const id = server.newTable();
    const players = await server.seated(id, 4);
    await begin(players);
    // The dice picked this player to go first, so nothing else moves until they do.
    const me = inTurn(players);
    const before = me.latest!;
    for (const p of players) p.close();
    const tab = await new Player(server.url.href, id, me.token).join();
    expect(tab.latest).toMatchObject({ table: { you: before.table.you }, game: before.game! });
    // The clock stopped while nobody was there, so there is as much time left as before, not less.
    const left = (s: typeof before) => s.deadline! - s.now;
    expect(left(tab.latest!)).toBeGreaterThan(left(before) - 1_000);
    expect(left(tab.latest!)).toBeLessThanOrEqual(left(before));
    tab.close();
  }, 30_000);

  it('resumes a hand after a restart', async () => {
    const id = server.newTable();
    const players = await server.seated(id, 2);
    for (const p of players) p.brain = keenOnKongs;
    await begin(players);
    await players[0].until(() => version(players[0]) > 20, 'the middle of a hand');
    await server.restart(id);
    const hand = players[0].latest!.game!;
    for (const p of players) await p.reconnect();
    const after = players[0].latest!.game!;
    expect(after.version).toBeGreaterThanOrEqual(hand.version);
    expect(after.seats[0].bonus).toEqual(expect.arrayContaining(hand.handNumber === after.handNumber ? hand.seats[0].bonus : []));
    await Promise.all(players.map((p) => p.until(() => p.latest!.game!.phase === 'game-over', 'the end of the game', 60_000)));
    for (const p of players) p.close();
  }, 90_000);
});

describe('the pause after a discard', () => {
  const PAUSE = 400;
  let server: Server;
  beforeAll(async () => { server = await startServer({ pause: [PAUSE, PAUSE] }); }, 60_000);
  afterAll(() => server?.close());

  it('tells nobody anything early, including a player who reloads', async () => {
    const players = await server.seated(server.newTable(), 4);
    await begin(players);
    const mover = inTurn(players);
    const reloading = players[(players.indexOf(mover) + 1) % 4];
    const probing = players[(players.indexOf(mover) + 2) % 4];
    const before = version(mover);
    const counts = players.map((p) => p.log.length);

    const sent = performance.now();
    mover.act(discardOf(mover));
    await wait(50);
    reloading.close();
    await reloading.connect();
    // Naming the unseen version must not reveal whether this player can claim.
    expect(await probing.nextError(() => probing.act({ type: 'pass' }, before + 1))).toBe('stale');
    expect(performance.now() - sent).toBeLessThan(PAUSE);

    await Promise.all(players.map((p) => p.until(() => version(p) > before, 'the discard')));
    const firsts = players.map((p, i) => p.log.slice(counts[i]).find((m) => m.type !== 'error')!);
    for (const m of firsts) {
      expect(m).toMatchObject({ type: 'events', events: expect.arrayContaining([expect.objectContaining({ type: 'discarded' })]) });
      expect(m.at - sent).toBeGreaterThanOrEqual(PAUSE - 5);
    }
    const times = firsts.map((m) => m.at);
    expect(Math.max(...times) - Math.min(...times)).toBeLessThan(100);
    for (const p of players) p.close();
  }, 30_000);
});

describe('connections that end', () => {
  const EXIT = 700, SILENT = 1_500;
  let server: Server;
  beforeAll(async () => { server = await startServer({ hold: 300, exit: EXIT, silent: SILENT, empty: 1_500 }); }, 60_000);
  afterAll(() => server?.close());
  const seats = (p: Player) => p.latest!.table.seats;

  /** Joins as this player over a socket that can close the way a browser does when its page goes. */
  async function browser(id: string, token: string) {
    const ws = new Browser(`${server.url.href.replace(/^http/, 'ws')}ws/${id}`);
    await once(ws, 'open');
    ws.send(JSON.stringify({ type: 'join', token, instanceId: id }));
    return ws;
  }

  it('gives up the seat of someone who closed the game, but not of someone who still has another tab', async () => {
    const id = server.newTable();
    const [here, gone] = await server.seated(id, 2);
    await begin([here, gone]);
    const pings = setInterval(() => { for (const p of [here, gone]) if (!p.dropped) p.sendRaw('ping'); }, 300);
    const ws = await browser(id, gone.token);
    await once(ws, 'message');
    gone.close();
    await wait(100);
    expect(seats(here)[1].connected).toBe(true);
    ws.close(1001);
    await here.until(() => !seats(here)[1].connected, 'the exit');
    // Longer than the hold for a lost connection, which would have let a bot play without taking the seat
    expect(seats(here)[1]).toMatchObject({ bot: false });
    await here.until(() => seats(here)[1].bot, 'the bot', EXIT + 1_000);
    expect(seats(here)[1].left).toEqual(expect.any(String));
    clearInterval(pings);
    here.close();
  }, 30_000);

  it('counts one that dies without closing as dropped, and does not affect anyone who still answers', async () => {
    const [dead, here] = await server.seated(server.newTable(), 2);
    dead.pinging = false;
    const pings = setInterval(() => here.sendRaw('ping'), 300);
    await begin([dead, here]);
    await here.until(() => seats(here)[0].away, 'the silence to be noticed');
    await wait(SILENT + 300);
    expect(here.dropped).toBe(false);
    expect(dead.dropped).toBe(true);
    clearInterval(pings);
    here.close();
    dead.close();
  }, 30_000);

  it('are forgotten with the table once everyone has been gone too long', async () => {
    const id = server.newTable();
    const [me] = await server.seated(id, 1);
    await begin([me]);
    me.close();
    await wait(3_000);
    await me.reconnect();
    expect(me.latest).toMatchObject({ game: null, table: { you: null, playing: false } });
    me.close();
  }, 30_000);
});

describe('a phone that lost its signal', () => {
  it('is told of a move made for it since its old connection last said anything', async () => {
    const server = await startServer({ turn: 1_000 });
    try {
      const id = server.newTable();
      const players = await server.seated(id, 4);
      await begin(players);
      const mover = inTurn(players);
      const other = players.find((p) => p !== mover)!;
      const before = version(other);
      await other.until(() => version(other) > before, 'their time to run out');
      const back = await new Player(server.url.href, id, mover.token).join();
      expect(back.latest!.table.playedForYou).toBe(true);
      for (const p of [...players, back]) p.close();
    } finally {
      await server.close();
    }
  }, 60_000);
});
