import { once } from 'node:events';
import { WebSocket as Browser } from 'ws';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Player } from '../scripts/player.js';
import { checkAlone } from './secrets.js';
import { begin, startServer, type Server } from './server.js';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const table = (p: Player) => p.latest!.table;
const game = (p: Player) => p.latest!.game!;
const version = (p: Player) => game(p).version;
const leave = (p: Player) => p.send({ type: 'lobby', op: 'leave' });
const passive: Player['brain'] = (v) => v.legal.find((a) => a.type === 'pass') ?? v.legal.find((a) => a.type === 'discard') ?? null;
const visitor = (server: Server, id: string) => new Player(server.url.href, id).join();
const closeAll = (players: Player[]) => players.forEach((p) => p.close());

async function four(server: Server, id = server.newTable()) {
  const players = await server.seated(id, 4);
  await begin(players);
  const mover = players[game(players[0]).turn];
  return { id, players, mover, others: players.filter((p) => p !== mover) };
}

/** Everything someone was sent after a point in their log holds no game. */
function expectNoGame(p: Player, from: number) {
  const sent = p.log.slice(from);
  expect(sent.length).toBeGreaterThan(0);
  for (const m of sent) {
    checkAlone(m);
    if (m.type !== 'error') expect(m.game).toBeNull();
    if (m.type === 'events') expect(m.events).toEqual([]);
  }
}

describe('leaving midway', () => {
  let server: Server;
  beforeAll(async () => { server = await startServer({ hold: 300 }); }, 60_000);
  afterAll(() => server?.close());

  it('has a bot play on at once with the same hand and points, on your own turn', async () => {
    const { players, mover, others } = await four(server);
    const [here] = others;
    const seat = table(mover).you!;
    const name = table(here).seats[seat].name;
    const { host } = table(here);
    const before = game(here).seats[seat];
    const from = mover.log.length;
    leave(mover);
    await here.until(() => table(here).seats[seat].bot, 'the bot');
    expect(table(here).seats[seat]).toMatchObject({ name: null, left: name, away: false });
    // Whoever has been here longest is still the host, seated or not.
    expect(table(here).host).toBe(host);
    expect(game(here).seats[seat]).toMatchObject({ points: before.points, wind: before.wind });
    expect(game(here).seats[seat].bonus).toEqual(expect.arrayContaining(before.bonus));
    for (const p of others) p.brain = passive;
    for (const p of others) p.play();
    await here.until(() => version(here) > 6, 'the game to go on');
    expect(mover.latest).toMatchObject({ game: null, table: { you: null, playing: true } });
    expectNoGame(mover, from);
    expect(await mover.nextError(() => mover.act({ type: 'pass' }, 0))).toBe('not-seated');
    closeAll(players);
  }, 30_000);

  it('has the bot answer a claim you leave open', async () => {
    const { players } = await four(server);
    for (let i = 0; i < 3000; i++) {
      const before = Math.max(...players.map(version));
      const waiting = players.filter((p) => game(p).legal.length);
      if (game(players[0]).phase === 'claim') {
        const [gone, ...rest] = waiting;
        const from = gone.log.length;
        for (const p of rest) p.act({ type: 'pass' }, before);
        leave(gone);
        const here = players.find((p) => p !== gone)!;
        await here.until(() => version(here) > before && !(game(here).phase === 'claim' && game(here).claimable), 'the claim to settle');
        // Each player has their own connection, so theirs may arrive a moment later.
        await gone.until(() => gone.log.length > from, 'word to reach the one who left');
        expectNoGame(gone, from);
        closeAll(players);
        return;
      }
      if (game(players[0]).phase === 'hand-over') for (const p of players) p.send({ type: 'lobby', op: 'ready' });
      else waiting[0].act(passive(game(waiting[0]))!);
      await Promise.all(players.map((p) => p.until(() => version(p) > before, 'the next move')));
    }
    throw new Error('Nobody could claim');
  }, 60_000);

  it('starts the next hand if everyone else is ready, and the seat can be taken again', async () => {
    const { id, players } = await four(server);
    const late = await visitor(server, id);
    for (const p of players) { p.autoReady = false; p.brain = passive; p.play(); }
    await Promise.all(players.map((p) => p.until(() => game(p).phase === 'hand-over', 'the end of the hand', 30_000)));
    const [gone, here, ...rest] = players;
    const points = game(here).seats[0].points;
    for (const p of players) p.brain = null;
    for (const p of [here, ...rest]) p.send({ type: 'lobby', op: 'ready' });
    await here.until(() => table(here).seats.filter((s) => s.ready).length === 3, 'three to be ready');
    expect(game(here).handNumber).toBe(0);
    leave(gone);
    await here.until(() => game(here).handNumber === 1, 'the next hand');
    expect(table(here).seats[0]).toMatchObject({ bot: true, left: expect.any(String) });
    // Opening bonus tiles can move some points at once.
    expect(Math.abs(game(here).seats[0].points - points)).toBeLessThan(600);

    // Anyone may ask for it now, and the one who left has no claim on it.
    late.send({ type: 'lobby', op: 'sit', seat: 0 });
    await late.until(() => table(late).waitingFor === 0, 'the place in line');
    expect(await gone.nextError(() => gone.send({ type: 'lobby', op: 'sit', seat: 0 }))).toBe('seat-taken');
    late.send({ type: 'lobby', op: 'leave' });
    await gone.until(() => table(gone).seats[0].next === null, 'the line to clear');
    gone.send({ type: 'lobby', op: 'sit', seat: 0 });
    await gone.until(() => table(gone).waitingFor === 0, 'their place in line');
    for (const p of [here, ...rest]) { p.autoReady = true; p.brain = passive; p.play(); }
    await gone.until(() => !!gone.latest!.game, 'their next hand', 30_000);
    expect(table(gone)).toMatchObject({ you: 0 });
    expect(table(gone).seats[0]).toMatchObject({ bot: false, left: null });
    closeAll([...players, late]);
  }, 90_000);

  it('ends the game when the last person leaves', async () => {
    const id = server.newTable();
    const [me] = await server.seated(id, 1);
    const watching = await visitor(server, id);
    await begin([me]);
    leave(me);
    await me.until(() => !table(me).playing, 'the lobby');
    expect(me.latest).toMatchObject({ game: null, deadline: null, table: { you: null, youHost: true } });
    for (const s of table(me).seats) expect(s).toMatchObject({ name: null, bot: false, left: null });
    // The table works as usual afterwards.
    await watching.until(() => !table(watching).playing, 'the lobby');
    await watching.sit(0);
    await begin([watching]);
    closeAll([me, watching]);
  }, 30_000);

  it('goes on for someone waiting to play, until they change their mind', async () => {
    const id = server.newTable();
    const [me] = await server.seated(id, 1);
    await begin([me]);
    const next = await visitor(server, id);
    next.send({ type: 'lobby', op: 'sit', seat: 2 });
    await me.until(() => table(me).seats[2].next !== null, 'someone in line');
    leave(me);
    await next.until(() => table(next).seats[0].bot, 'the bot');
    expect(table(next)).toMatchObject({ playing: true, waitingFor: 2 });
    leave(next);
    await next.until(() => !table(next).playing, 'the end of the game');
    closeAll([me, next]);
  }, 30_000);

  it('goes on for someone who dropped, because their seat is still theirs', async () => {
    const id = server.newTable();
    const [me, dropped] = await server.seated(id, 2);
    await begin([me, dropped]);
    dropped.close();
    await me.until(() => table(me).seats[1].away, 'the hold to run out');
    leave(me);
    await me.until(() => table(me).you === null, 'the lobby');
    expect(table(me).playing).toBe(true);
    const back = await new Player(server.url.href, id, dropped.token).join();
    expect(table(back).you).toBe(1);
    expect(back.latest!.game).not.toBeNull();
    closeAll([me, back]);
  }, 30_000);
});

describe('leaving in the pause after a discard', () => {
  const PAUSE = 500;
  let server: Server;
  beforeAll(async () => { server = await startServer({ pause: [PAUSE, PAUSE] }); }, 60_000);
  afterAll(() => server?.close());

  it.each(['the player who discarded', 'somebody else'])('tells nobody anything early: %s', async (who) => {
    const { players, mover, others } = await four(server);
    const gone = who === 'somebody else' ? others[0] : mover;
    const seat = table(gone).you!;
    const counts = players.map((p) => p.log.length);
    const sent = performance.now();
    mover.act(game(mover).legal.find((a) => a.type === 'discard')!);
    await wait(50);
    leave(gone);
    await Promise.all(players.map((p, i) => p.until(() => p.log.length > counts[i], 'the discard')));
    const firsts = players.map((p, i) => p.log[counts[i]]);
    for (const m of firsts) {
      expect(m.type).toBe('events');
      expect(m.at - sent).toBeGreaterThanOrEqual(PAUSE - 5);
      expect((m as typeof m & { type: 'events' }).table.seats[seat]).toMatchObject({ bot: true, left: expect.any(String) });
    }
    expect(Math.max(...firsts.map((m) => m.at)) - Math.min(...firsts.map((m) => m.at))).toBeLessThan(100);
    expectNoGame(gone, counts[players.indexOf(gone)]);
    closeAll(players);
  }, 30_000);
});

describe('closing the game', () => {
  const EXIT = 700;
  let server: Server;
  beforeAll(async () => { server = await startServer({ exit: EXIT }); }, 60_000);
  afterAll(() => server?.close());

  /** Joins as this player over a socket that can close the way a browser does when its page goes. */
  async function browser(id: string, token: string) {
    const ws = new Browser(`${server.url.href.replace(/^http/, 'ws')}ws/${id}`);
    await once(ws, 'open');
    ws.send(JSON.stringify({ type: 'join', token, instanceId: id }));
    await once(ws, 'message');
    return ws;
  }
  /** Four people in a game, with the second playing in a browser */
  async function withBrowser() {
    const { id, players } = await four(server);
    const [here, gone] = players;
    const ws = await browser(id, gone.token);
    gone.close();
    await wait(100);
    expect(table(here).seats[1].connected).toBe(true);
    return { id, players, here, gone, ws };
  }

  it('gives up the seat, like Leave', async () => {
    const { id, players, here, gone, ws } = await withBrowser();
    const { name } = table(here).seats[1];
    ws.close(1001);
    await here.until(() => !table(here).seats[1].connected, 'the exit');
    expect(table(here).seats[1]).toMatchObject({ name, bot: false });
    await here.until(() => table(here).seats[1].bot, 'the bot', EXIT + 1_000);
    expect(table(here).seats[1]).toMatchObject({ name: null, left: name });
    const back = await new Player(server.url.href, id, gone.token).join();
    expect(back.latest).toMatchObject({ game: null, table: { you: null, playing: true } });
    closeAll([...players, back]);
  }, 30_000);

  it('keeps the seat through a reload', async () => {
    const { id, players, here, gone, ws } = await withBrowser();
    ws.close(1001);
    await here.until(() => !table(here).seats[1].connected, 'the exit');
    const back = await new Player(server.url.href, id, gone.token).join();
    await wait(EXIT + 300);
    expect(table(here).seats[1]).toMatchObject({ bot: false, connected: true, left: null });
    expect(table(back).you).toBe(1);
    // Losing the connection afterwards gets the full hold again.
    back.close();
    await wait(EXIT + 300);
    expect(table(here).seats[1]).toMatchObject({ bot: false, away: false, left: null });
    closeAll(players);
  }, 30_000);

  it('holds the seat when the connection is lost instead', async () => {
    const { players, here, ws } = await withBrowser();
    ws.terminate();
    await here.until(() => !table(here).seats[1].connected, 'the drop');
    await wait(EXIT + 300);
    expect(table(here).seats[1]).toMatchObject({ bot: false, left: null });
    closeAll(players);
  }, 30_000);
});

describe('leaving during the opening', () => {
  it('does not let the bot move before it is over', async () => {
    const OPENING = 1_500;
    const server = await startServer({ opening: OPENING });
    try {
      const began = performance.now();
      const { players, mover, others } = await four(server);
      const before = version(others[0]);
      leave(mover);
      await others[0].until(() => version(others[0]) > before, 'the bot');
      expect(performance.now() - began).toBeGreaterThan(OPENING - 100);
      closeAll(players);
    } finally {
      await server.close();
    }
  }, 60_000);
});
