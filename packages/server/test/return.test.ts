import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Player } from '../scripts/player.js';
import { begin, startServer, type Server } from './server.js';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const table = (p: Player) => p.latest!.table;
const version = (p: Player) => p.latest!.game!.version;
/** What each message to someone said about moves made for them, from a point in their log */
const told = (p: Player, from = 0) => p.log.slice(from).flatMap((m) => (m.type === 'error' ? [] : [m.table.playedForYou]));
const closeAll = (players: Player[]) => players.forEach((p) => p.close());

/** Four people, with whoever moves first in front */
async function four(server: Server, id = server.newTable()) {
  const players = await server.seated(id, 4);
  await begin(players);
  const mover = players[players[0].latest!.game!.turn];
  return { id, players, mover, others: players.filter((p) => p !== mover) };
}

describe('coming back after a bot took over', () => {
  let server: Server;
  beforeAll(async () => { server = await startServer({ hold: 300 }); }, 60_000);
  afterAll(() => server?.close());

  it('says once that a move was made for you, and only to you', async () => {
    const { players, mover, others } = await four(server);
    const before = version(others[0]);
    mover.close();
    await others[0].until(() => version(others[0]) > before, 'a bot to play for them');
    const from = mover.log.length;
    await mover.reconnect();
    // Somebody else going makes the server send everyone another view.
    others[2].close();
    await mover.until(() => told(mover, from).length > 1, 'another view');
    const [first, ...rest] = told(mover, from);
    expect(first).toBe(true);
    expect(rest).not.toContain(true);
    for (const p of others) expect(told(p)).not.toContain(true);
    closeAll(players);
  }, 30_000);

  it('says nothing if nobody had to move for you', async () => {
    const { players, others } = await four(server);
    const [gone, here] = others;
    gone.close();
    await here.until(() => table(here).seats[table(gone).you!].away, 'the hold to run out');
    const from = gone.log.length;
    await gone.reconnect();
    expect(told(gone, from)).not.toContain(true);
    closeAll(players);
  }, 30_000);
});

describe('coming back after your time ran out', () => {
  const TURN = 1_000, PAUSE = 600;
  let server: Server;
  beforeAll(async () => { server = await startServer({ turn: TURN, pause: [PAUSE, PAUSE] }); }, 60_000);
  afterAll(() => server?.close());

  it('says so after a short drop, but not before the pause after the discard is over', async () => {
    const { players, mover } = await four(server);
    const { deadline, now } = mover.latest!;
    mover.close();
    await wait(deadline! - now + 100);
    const from = mover.log.length;
    const back = performance.now();
    await mover.reconnect();
    expect(performance.now() - back).toBeGreaterThan(PAUSE - 300);
    expect(told(mover, from)[0]).toBe(true);
    closeAll(players);
  }, 30_000);

  it('says so when a lost signal left the old connection open', async () => {
    const { id, players, mover, others } = await four(server);
    const before = version(others[0]);
    mover.pinging = false;
    await others[0].until(() => version(others[0]) > before, 'their time to run out');
    const back = await new Player(server.url.href, id, mover.token).join();
    expect(told(back)[0]).toBe(true);
    closeAll([...players, back]);
  }, 30_000);

  it('says nothing if you were still there when it ran out', async () => {
    const { players, mover, others } = await four(server);
    const before = version(others[0]);
    await others[0].until(() => version(others[0]) > before, 'their time to run out');
    mover.close();
    await others[0].until(() => !table(others[0]).seats[table(mover).you!].connected, 'the drop');
    const from = mover.log.length;
    await mover.reconnect();
    expect(told(mover, from)).not.toContain(true);
    closeAll(players);
  }, 30_000);
});

describe('what everyone can see', () => {
  let server: Server;
  beforeAll(async () => { server = await startServer({ hold: 300 }); }, 60_000);
  afterAll(() => server?.close());

  it('tells people without a seat the round and hand, and nothing else about the game', async () => {
    const { id, players } = await four(server);
    const late = await new Player(server.url.href, id).join();
    expect(late.latest).toMatchObject({ game: null });
    expect(table(late).progress).toEqual({ prevailingWind: 0, handNumber: 0 });
    closeAll([...players, late]);
  }, 30_000);

  it('marks the seat of the host, and moves the mark when they are gone for good', async () => {
    const [host, other] = await server.seated(server.newTable(), 2);
    const hosts = () => table(other).seats.map((s) => s.host);
    expect(hosts()).toEqual([true, false, false, false]);
    expect(table(other).progress).toBeNull();
    host.close();
    await other.until(() => table(other).youHost, 'a new host');
    expect(hosts()).toEqual([false, true, false, false]);
    other.close();
  }, 30_000);
});
