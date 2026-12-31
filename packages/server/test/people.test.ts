import { DEFAULT_RULES } from '@sg-table-games/mahjong';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Player } from '../scripts/player.js';
import type { Settings } from '../src/settings.js';
import { begin, startServer, type Server } from './server.js';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const table = (p: Player) => p.latest!.table;
const version = (p: Player) => p.latest!.game!.version;
const settings: Settings = { rules: { ...DEFAULT_RULES, minTai: 2, startingPoints: 500 }, turn: null, claim: 5_000, bots: 'hard' };
const rules = (p: Player, s: unknown = settings) => p.sendRaw(JSON.stringify({ type: 'lobby', op: 'rules', settings: s }));
const visitor = (server: Server, id: string) => new Player(server.url.href, id).join();
/** Four people, so that no bot can move. The dice pick who deals; they come first, then the others. */
async function dealerFirst(server: Server, id: string): Promise<[Player, ...Player[]]> {
  const players = await server.seated(id, 4);
  await begin(players);
  const dealer = players[players[0].latest!.game!.turn];
  return [dealer, ...players.filter((p) => p !== dealer)];
}
const finish = (p: Player) => p.until(() => p.latest?.game?.phase === 'game-over', 'the end of the game', 60_000);

describe('hosts and house rules', () => {
  let server: Server;
  beforeAll(async () => { server = await startServer({ hold: 300 }); }, 60_000);
  afterAll(() => server?.close());

  it('lets only the host set rules, only before the game, and only from the options', async () => {
    const [host, other] = await server.seated(server.newTable(), 2);
    expect(table(other)).toMatchObject({ host: table(host).seats[0].name, youHost: false, settings: { rules: DEFAULT_RULES, bots: 'normal' } });
    expect(table(host).youHost).toBe(true);
    expect(await other.nextError(() => rules(other))).toBe('not-host');
    for (const bad of [
      null, {}, { ...settings, turn: 1 }, { ...settings, claim: null }, { ...settings, rules: { ...settings.rules, minTai: 9 } },
      { ...settings, rules: { minTai: 1 } }, { ...settings, rules: { ...settings.rules, winds: '1' } },
      { ...settings, bots: 'expert' }, { ...settings, bots: null },
    ]) expect(await host.nextError(() => rules(host, bad)), JSON.stringify(bad)).toBe('bad-message');

    rules(host, { ...settings, extra: 1, rules: { ...settings.rules, extra: 1 } });
    await other.until(() => table(other).settings.claim === 5_000, 'the new rules');
    expect(table(other).settings).toEqual(settings);
    await begin([host, other]);
    expect(other.latest!.game!.rules).toEqual(settings.rules);
    // The turn timer is off.
    expect(host.latest!.deadline).toBeNull();
    expect(await host.nextError(() => rules(host))).toBe('not-now');
    host.close();
    other.close();
  });

  it('passes the host on after the hold, and frees a seat in the lobby', async () => {
    const [host, other] = await server.seated(server.newTable(), 2);
    host.close();
    await other.until(() => !table(other).seats[0].connected, 'the host to drop');
    expect(table(other)).toMatchObject({ youHost: false, seats: [{ name: expect.any(String) }, {}, {}, {}] });
    await other.until(() => table(other).youHost, 'a new host');
    expect(table(other).seats[0].name).toBeNull();
    other.close();
  });

  it('keeps the host through a reload', async () => {
    const [host, other] = await server.seated(server.newTable(), 2);
    await host.reconnect();
    await wait(500);
    expect(table(host).youHost).toBe(true);
    host.close();
    other.close();
  });
});

describe('dropping out', () => {
  let server: Server;
  beforeAll(async () => { server = await startServer({ hold: 300, empty: 1_500 }); }, 60_000);
  afterAll(() => server?.close());

  it('has a bot play for someone who is gone, until they come back', async () => {
    const id = server.newTable();
    // They deal, so nothing can move until somebody plays for them.
    const [gone, ...others] = await dealerFirst(server, id);
    const [here] = others;
    const seat = table(gone).you!;
    const before = version(here);
    gone.close();
    await here.until(() => !table(here).seats[seat].connected, 'the drop');
    expect(table(here).seats[seat].away).toBe(false);
    expect(version(here)).toBe(before);
    await here.until(() => table(here).seats[seat].away && version(here) > before, 'a bot to play for them');

    const back = await new Player(server.url.href, id, gone.token).join();
    expect(table(back).you).toBe(seat);
    expect(table(back).seats[seat]).toMatchObject({ away: false, bot: false });
    expect(back.latest!.game!.seats[seat].hand).not.toBeNull();
    // It is theirs again: the game now stops and waits for them.
    for (const p of others) {
      p.brain = (v) => v.legal.find((a) => a.type === 'pass') ?? v.legal.find((a) => a.type === 'discard') ?? null;
      p.play();
    }
    await back.until(() => back.latest!.game!.legal.length > 0 || back.latest!.game!.phase === 'hand-over', 'their next decision', 20_000);
    const theirs = version(back);
    await wait(300);
    expect(version(back)).toBe(theirs);
    for (const p of [back, ...others]) p.close();
  }, 30_000);

  it('finishes a game around someone who never returns', async () => {
    const [gone, here] = await server.seated(server.newTable(), 2);
    here.brain = (v) => v.legal.find((a) => a.type === 'pass') ?? v.legal.find((a) => a.type === 'discard') ?? null;
    await begin([gone, here]);
    gone.close();
    await finish(here);
    expect(here.log.filter((m) => m.type === 'error' && m.code !== 'stale')).toEqual([]);
    here.close();
  }, 90_000);

  it('stops the clock when everyone is gone, then closes the table', async () => {
    const id = server.newTable();
    const players = await dealerFirst(server, id);
    const [me] = players;
    const before = me.latest!;
    for (const p of players) p.close();
    await wait(900);
    await me.reconnect();
    expect(me.latest!.game).toEqual(before.game);
    expect(me.latest!.deadline! - me.latest!.now).toBeGreaterThan(before.deadline! - before.now - 500);
    me.close();
    await wait(2_000);
    await me.reconnect();
    expect(me.latest).toMatchObject({ game: null, table: { you: null, playing: false } });
    me.close();
  }, 30_000);
});

describe('a server restart', () => {
  // The first connection after a restart shows the table that everyone has gone. On a slow machine the join can come seconds later, so this server keeps empty tables.
  let server: Server;
  beforeAll(async () => { server = await startServer({ hold: 300 }); }, 60_000);
  afterAll(() => server?.close());

  it('holds seats', async () => {
    const id = server.newTable();
    const [me] = await dealerFirst(server, id);
    const before = me.latest!.game!;
    await server.restart(id);
    await vi.waitFor(() => expect(me.dropped).toBe(true), 4_000);
    await wait(500);
    await me.reconnect();
    expect(me.latest!.game).toEqual(before);
    me.close();
  }, 60_000);
});

describe('a connection that dies without closing', () => {
  it('counts as dropped, and does not affect anyone who still answers', async () => {
    const server = await startServer({ hold: 300, silent: 1_500 });
    try {
      const [dead, here] = await server.seated(server.newTable(), 2);
      dead.pinging = false;
      const pings = setInterval(() => here.sendRaw('ping'), 300);
      await begin([dead, here]);
      await here.until(() => table(here).seats[0].away, 'the silence to be noticed');
      await wait(1_800);
      expect(here.dropped).toBe(false);
      expect(dead.dropped).toBe(true);
      clearInterval(pings);
      here.close();
      dead.close();
    } finally {
      await server.close();
    }
  }, 60_000);
});

describe('a seat somebody is waiting for when the game ends', () => {
  let server: Server;
  beforeAll(async () => { server = await startServer({ turn: 20, claim: 20, ready: 20 }); }, 60_000);
  afterAll(() => server?.close());

  it('stays a bot\'s when a third person is refused it, so nobody sees its final hand', async () => {
    const id = server.newTable();
    const [me] = await server.seated(id, 1);
    await begin([me]);
    const next = await visitor(server, id);
    const third = await visitor(server, id);
    // Each new hand gives them the seat, so they give it up and ask again. That leaves them waiting when the last hand ends.
    const ask = () => {
      if (!table(next).playing) return;
      if (table(next).you !== null) next.send({ type: 'lobby', op: 'leave' });
      else if (table(next).waitingFor === null) next.send({ type: 'lobby', op: 'sit', seat: 2 });
    };
    next.onMessage = ask;
    ask();
    await finish(me);
    await next.until(() => !table(next).playing, 'the end of the game');
    expect(table(next)).toMatchObject({ you: null, waitingFor: 2 });
    expect(await third.nextError(() => third.send({ type: 'lobby', op: 'sit', seat: 2 }))).toBe('seat-taken');
    // Makes the server send everyone another view.
    const from = next.log.length;
    third.close();
    await next.until(() => next.log.length > from, 'another view');
    expect(next.latest).toMatchObject({ game: null, table: { you: null, waitingFor: 2 } });
    for (const p of [me, next]) p.close();
  }, 90_000);
});

describe('joining mid-game', () => {
  let server: Server;
  beforeAll(async () => { server = await startServer({ hold: 300 }); }, 60_000);
  afterAll(() => server?.close());
  const passive: Player['brain'] = (v) => v.legal.find((a) => a.type === 'pass') ?? v.legal.find((a) => a.type === 'discard') ?? null;

  it("gives a newcomer a bot's seat and points at the next hand, and nothing before", async () => {
    const id = server.newTable();
    const [me, friend] = await server.seated(id, 2);
    await begin([me, friend]);
    const late = await visitor(server, id);
    const later = await visitor(server, id);
    expect(table(late)).toMatchObject({ you: null, playing: true });
    expect(await late.nextError(() => late.send({ type: 'lobby', op: 'sit', seat: 1 }))).toBe('seat-taken');
    late.send({ type: 'lobby', op: 'sit', seat: 2 });
    await late.until(() => table(late).waitingFor === 2, 'the place in line');
    expect(await later.nextError(() => later.send({ type: 'lobby', op: 'sit', seat: 2 }))).toBe('seat-taken');
    // Changing their mind frees the first one.
    late.send({ type: 'lobby', op: 'sit', seat: 3 });
    await late.until(() => table(late).waitingFor === 3, 'the other seat');
    later.send({ type: 'lobby', op: 'sit', seat: 2 });
    await later.until(() => table(later).waitingFor === 2, 'the freed seat');
    later.send({ type: 'lobby', op: 'leave' });
    await later.until(() => table(later).waitingFor === null, 'leaving the line');
    expect(late.latest!.game).toBeNull();

    for (const p of [me, friend]) { p.autoReady = false; p.brain = passive; p.play(); }
    await me.until(() => me.latest!.game!.phase === 'hand-over', 'the end of the hand', 30_000);
    const points = me.latest!.game!.seats[3].points;
    expect(late.latest!.game).toBeNull();
    const from = late.log.length;
    for (const p of [me, friend]) { p.brain = null; p.send({ type: 'lobby', op: 'ready' }); }
    await late.until(() => !!late.latest!.game, 'the next hand');
    expect(table(late)).toMatchObject({ you: 3, waitingFor: null, seats: [{}, {}, { bot: true }, { bot: false, name: table(late).seats[3].name }] });
    expect(late.latest!.game!.handNumber).toBe(1);
    // Opening bonus tiles can move some points at once.
    expect(Math.abs(late.latest!.game!.seats[3].points - points)).toBeLessThan(600);
    expect(JSON.stringify(late.log.slice(0, from))).not.toContain('"hand":[');
    for (const p of [me, friend, late, later]) p.close();
  }, 60_000);

  it('returns a finished game to the lobby with the same people and rules', async () => {
    const [me] = await server.seated(server.newTable(), 1);
    rules(me);
    me.brain = passive;
    await begin([me]);
    expect(await me.nextError(() => me.send({ type: 'lobby', op: 'back' }))).toBe('not-now');
    await finish(me);
    expect(me.latest!.game!.best).toMatchObject({ tai: expect.any(Number) });
    me.send({ type: 'lobby', op: 'back' });
    await me.until(() => me.latest!.game === null, 'the lobby');
    expect(table(me)).toMatchObject({ you: 0, playing: false, settings, seats: [{ bot: false }, { bot: false, name: null }, {}, {}] });
    me.close();
  }, 90_000);
});
