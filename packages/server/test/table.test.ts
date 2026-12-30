import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { botAction } from '@sg-table-games/mahjong';
import { keenOnKongs, Player, type Received } from '../scripts/player.js';
import type { Snapshot } from '../src/messages.js';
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
      'nonsense', 'null', '[]', '{"type":"cheat"}', '{"type":"lobby","op":"sit","seat":4}', '{"type":"lobby","op":"sit"}',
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
    expect(await mover.nextError(() => mover.send({ type: 'lobby', op: 'leave' }))).toBe('not-now');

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

  it('shows a visitor without a seat no game', async () => {
    const id = server.newTable();
    const [me] = await server.seated(id, 1);
    await begin([me]);
    const visitor = await new Player(server.url.href, id).join();
    expect(visitor.latest).toMatchObject({ game: null, table: { you: null } });
    me.close();
    visitor.close();
  });

  it('accepts a claim answer after somebody else has answered the same claim', async () => {
    const players = await server.seated(server.newTable(), 4);
    let found = false;
    await begin(players);
    for (let i = 0; i < 3000 && !found; i++) {
      const before = Math.max(...players.map(version));
      const waiting = players.filter((p) => p.latest!.game!.legal.length);
      const claiming = players[0].latest!.game!.phase === 'claim';
      if (claiming && waiting.length > 1) {
        // Passing keeps the claim open while anybody else has still to answer.
        for (const p of waiting.slice(0, -1)) p.act({ type: 'pass' }, before);
        const last = waiting.at(-1)!;
        await Promise.all(waiting.slice(0, -1).map((p) => p.until(() => version(p) > before, 'its answer')));
        expect(version(last)).toBe(before);
        last.act({ type: 'pass' }, before);
        await last.until(() => version(last) > before, 'the claim to settle');
        expect(last.log.filter((m) => m.type === 'error')).toEqual([]);
        found = true;
        break;
      }
      if (players[0].latest!.game!.phase === 'hand-over') {
        for (const p of players) p.send({ type: 'lobby', op: 'ready' });
      } else {
        // Avoid claims so that more discards are seen.
        const p = waiting[0];
        p.act(p.latest!.game!.legal.find((a) => a.type === 'pass') ?? discardOf(p));
      }
      await Promise.all(players.map((p) => p.until(() => version(p) > before, 'the next move')));
      if (players[0].latest!.game!.phase === 'game-over') await begin(players);
    }
    expect(found).toBe(true);
    for (const p of players) p.close();
  }, 60_000);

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

describe('the opening of a hand', () => {
  const OPENING = 1_500;
  const DEAL = 700;
  let server: Server;
  beforeAll(async () => { server = await startServer({ opening: OPENING, deal: DEAL }); }, 60_000);
  afterAll(() => server?.close());

  it('gives everyone the same roll and costs the dealer no time, but does not hold them up', async () => {
    const players = await server.seated(server.newTable(), 4);
    await begin(players);
    const { game, deadline, now } = players[0].latest!;
    expect(game!.dice).toHaveLength(2);
    expect(game!.dealer).toBe((game!.dice![0] + game!.dice![1] - 1) % 4);
    for (const p of players) expect(p.latest!.game).toMatchObject({ dice: game!.dice, dealer: game!.dealer });
    expect(deadline! - now).toBeGreaterThan(60_000 + OPENING - 500);

    const mover = inTurn(players);
    const before = version(mover);
    mover.act(discardOf(mover));
    await mover.until(() => version(mover) > before, 'the discard', 1_000);
    // Only the first move gets the extra time.
    expect(mover.latest!.deadline! - mover.latest!.now).toBeLessThanOrEqual(60_000);
    for (const p of players) p.close();
  }, 30_000);

  it('gives the first move of a later hand its own, shorter time', async () => {
    const players = await server.seated(server.newTable(), 4);
    for (const p of players) p.brain = botAction;
    await begin(players);
    const me = players[0];
    const next = () => me.log.find((m): m is Received & Snapshot => m.type === 'events'
      && m.events.some((e) => e.type === 'hand-started') && m.game!.handNumber > 0 && m.game!.phase === 'turn');
    await me.until(() => !!next(), 'the next hand', 60_000);
    const { deadline, now } = next()!;
    expect(deadline! - now).toBeGreaterThan(60_000 + DEAL - 300);
    expect(deadline! - now).toBeLessThanOrEqual(60_000 + DEAL);
    for (const p of players) p.close();
  }, 70_000);

  it('is over before a bot moves', async () => {
    // Bots hold three seats, so a bot deals first at most tables.
    for (let i = 0; i < 12; i++) {
      const [me] = await server.seated(server.newTable(), 1);
      await begin([me]);
      const { game } = me.latest!;
      if (game!.dealer === 0) { me.close(); continue; }
      const began = performance.now();
      const before = version(me);
      await me.until(() => version(me) > before, 'the bot');
      expect(performance.now() - began).toBeGreaterThan(OPENING - 300);
      me.close();
      return;
    }
    throw new Error('No bot dealt first in 12 games');
  }, 60_000);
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

describe('timers', () => {
  let server: Server;
  beforeAll(async () => { server = await startServer({ turn: 60, claim: 40, ready: 50 }); }, 60_000);
  afterAll(() => server?.close());

  it('plays on for people who do nothing, and starts the next hand without them', async () => {
    const players = await server.seated(server.newTable(), 4);
    await begin(players);
    await players[0].until(() => (players[0].latest!.game!.handNumber) > 0, 'the second hand', 50_000);
    expect(players[0].log.filter((m) => m.type === 'error')).toEqual([]);
    for (const p of players) p.close();
  }, 60_000);
});
