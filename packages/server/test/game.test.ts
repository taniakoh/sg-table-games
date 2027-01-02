import { afterAll, beforeAll, expect, it } from 'vitest';
import { keenOnKongs, type Player, type Received } from '../scripts/player.js';
import { checkAlone, checkTogether } from './secrets.js';
import { begin, startServer, type Server } from './server.js';

let server: Server;
beforeAll(async () => { server = await startServer(); }, 60_000);
afterAll(() => server?.close());

const eventsIn = (log: Received[]) => log.flatMap((m) => (m.type === 'events' ? m.events : []));
const finish = (players: Player[]) =>
  Promise.all(players.map((p) => p.until(() => p.latest?.game?.phase === 'game-over', 'the end of the game', 100_000)));

/** A claim can be settled by a stronger one before a slower answer arrives. Nothing else should be refused. */
const refusals = (log: Received[]) => log.flatMap((m) => (m.type === 'error' && m.code !== 'stale' ? [m.code] : []));

it('four players finish games over WebSockets and are never sent a hidden tile', async () => {
  const players = await server.seated(server.newTable(), 4);
  for (const p of players) p.brain = keenOnKongs;
  const seen = new Set<string>();
  const wanted = ['chi', 'pong', 'kong', 'hu'];

  // The shuffle is random, so play again if a game happens to lack one of the four.
  for (let games = 0; games < 8 && !wanted.every((w) => seen.has(w)); games++) {
    if (games) await new Promise((r) => setTimeout(r, 20));
    for (const p of players) p.log.length = 0;
    for (const p of games ? players : players.slice(0, 1)) p.send({ type: 'lobby', op: 'start' });
    await Promise.all(players.map((p) => p.until(() => !!p.latest?.game && p.latest.game.phase !== 'game-over', 'the deal')));
    await finish(players);

    const logs = players.map((p) => p.log);
    expect(checkTogether(logs)).toBeGreaterThan(200);
    for (const log of logs) expect(refusals(log)).toEqual([]);
    const finals = players.map((p) => p.latest!.game!.seats.map((s) => s.points));
    for (const points of finals) expect(points).toEqual(finals[0]);
    expect(finals[0].reduce((a, b) => a + b)).toBe(4000);

    for (const e of eventsIn(players[0].log)) {
      if (e.type === 'claimed') seen.add(e.meld.type);
      if (e.type === 'kong') seen.add('kong');
      if (e.type === 'hand-ended' && e.result.type === 'win') seen.add('hu');
    }
  }
  expect([...seen].sort()).toEqual([...wanted].sort());
  for (const p of players) p.close();
}, 120_000);

it('one person and three bots finish a game', async () => {
  const [me] = await server.seated(server.newTable(), 1);
  me.brain = keenOnKongs;
  await begin([me]);
  expect(me.latest!.table.seats.map((s) => s.bot)).toEqual([false, true, true, true]);
  await finish([me]);
  for (const m of me.log) checkAlone(m);
  expect(refusals(me.log)).toEqual([]);
  me.close();
}, 120_000);

it('the hidden-tile check notices leaks', async () => {
  const players = await server.seated(server.newTable(), 4);
  for (const p of players) p.log.length = 0;
  await begin(players);
  const logs = () => players.map((p) => structuredClone(p.log));
  expect(checkTogether(logs())).toBe(4);

  const leak = (change: (view: any, message: any) => void) => () => {
    const copy = logs();
    const message: any = copy[0].find((m) => m.type === 'events' && m.game);
    change(message.game, message);
    checkTogether(copy);
  };
  const theirs = players[1].latest!.game!.seats[1].hand!;
  const everyHand = players.flatMap((p, i) => [...p.latest!.game!.seats[i].hand!, ...p.latest!.game!.seats[i].bonus]);
  const inWall = Array.from({ length: 148 }, (_, t) => t).find((t) => !everyHand.includes(t))!;

  expect(leak((v) => { v.seats[1].hand = theirs; })).toThrow("seat 1's hand");
  expect(leak((v) => { v.seats[0].discards.push(theirs[0]); })).toThrow("seat 1's hand");
  expect(leak((v) => { v.seats[1].discards.push(inWall); })).toThrow('the wall');
  expect(leak((v) => { v.seats[0].discards.push(inWall); })).toThrow('unaccounted for');
  expect(leak((_, m) => { m.events.push({ type: 'drew', seat: 1, tile: theirs[0], replacement: false }); })).toThrow("seat 1's draw");
  expect(leak((v) => { v.wall = [inWall]; })).toThrow('Unexpected field');
  expect(leak((v) => { v.rules.seed = 'x'; })).toThrow('Unexpected field');
  expect(leak((_, m) => { m.table.seats[0].name = 'ab'.repeat(32); })).toThrow('looks like a seed');
  for (const p of players) p.close();
}, 30_000);
