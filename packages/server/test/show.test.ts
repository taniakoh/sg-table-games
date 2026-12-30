import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { botAction } from '@sg-table-games/mahjong';
import { Player } from '../scripts/player.js';
import { checkAlone, checkTogether } from './secrets.js';
import { begin, startServer, type Server } from './server.js';

const table = (p: Player) => p.latest!.table;
const game = (p: Player) => p.latest!.game!;
const show = (p: Player, on = true) => p.send({ type: 'lobby', op: 'show', on });
const ready = (p: Player) => p.send({ type: 'lobby', op: 'ready' });
const agreed = (p: Player) => table(p).seats.map((s) => s.agreed);
/** Which seats' hands this player can see */
const open = (p: Player) => game(p).seats.map((s) => s.hand !== null);
const ALL = [true, true, true, true];
const passive: Player['brain'] = (v) => v.legal.find((a) => a.type === 'pass') ?? v.legal.find((a) => a.type === 'discard') ?? null;
const closeAll = (players: Player[]) => players.forEach((p) => p.close());
const over = (p: Player) => p.until(() => game(p).phase === 'hand-over', 'the end of the hand', 30_000);
const everyone = (players: Player[], done: (p: Player) => boolean, what: string) => Promise.all(players.map((p) => p.until(() => done(p), what)));

/** People who have just played a hand that nobody won, or that a bot did. Nobody is ready. */
async function played(server: Server, people: number, id = server.newTable()) {
  const players = await server.seated(id, people);
  for (const p of players) { p.autoReady = false; p.brain = passive; }
  await begin(players);
  await Promise.all(players.map(over));
  return players;
}

describe('showing everyone\'s hands', () => {
  let server: Server;
  beforeAll(async () => { server = await startServer({ hold: 300 }); }, 60_000);
  afterAll(() => server?.close());

  it('waits until every person agrees, also after a hand nobody won', async () => {
    const id = server.newTable();
    const early = await server.seated(id, 4);
    await begin(early);
    expect(await early[0].nextError(() => show(early[0]))).toBe('not-now');
    expect(await early[0].nextError(() => early[0].sendRaw('{"type":"lobby","op":"show"}'))).toBe('bad-message');
    const visitor = await new Player(server.url.href, id).join();
    for (const p of early) { p.autoReady = false; p.brain = passive; p.play(); }
    await Promise.all(early.map(over));
    const [a, b, c, d] = early;
    expect(game(a).result).toEqual({ type: 'draw' });
    expect(await visitor.nextError(() => show(visitor))).toBe('not-seated');

    for (const p of [a, b, c]) show(p);
    await everyone(early, (p) => agreed(p).join() === 'true,true,true,false', 'three to agree');
    for (const p of early) expect(open(p).filter(Boolean)).toHaveLength(1);
    // Changing your mind
    show(a, false);
    await d.until(() => !agreed(d)[0], 'one to take it back');
    show(d);
    await everyone(early, (p) => agreed(p)[3], 'the fourth');
    for (const p of early) expect(open(p).filter(Boolean)).toHaveLength(1);

    // The check notices hands that are sent while somebody has not agreed.
    const tooSoon = structuredClone(d.latest!);
    tooSoon.game!.seats[1].hand = [...game(b).seats[1].hand!];
    expect(() => checkAlone({ type: 'view', ...tooSoon })).toThrow("seat 1's hand");

    ready(b);
    await a.until(() => table(a).seats[1].ready, 'one to be ready');
    const { deadline } = a.latest!;
    show(a);
    await everyone(early, (p) => open(p).every(Boolean), 'the hands');
    for (const p of early) {
      expect(game(p).seats.map((s) => s.hand)).toEqual(early.map((q, i) => game(q).seats[i].hand));
      expect(game(p).seats.flatMap((s) => s.melds).every((m) => m.tiles.length > 2)).toBe(true);
      expect(agreed(p)).toEqual(ALL);
      expect(table(p).seats.some((s) => s.ready)).toBe(false);
      // There was more time left than anyone needs to look.
      expect(p.latest!.deadline).toBe(deadline);
    }
    expect(visitor.latest!.game).toBeNull();

    // Too late to take back, and it says nothing about the next hand.
    show(a, false);
    for (const p of early) { p.brain = null; ready(p); }
    await everyone(early, (p) => game(p).handNumber === 1, 'the next hand');
    for (const p of early) {
      expect(agreed(p)).toEqual([false, false, false, false]);
      if (!game(p).result) expect(open(p).filter(Boolean)).toHaveLength(1);
    }
    expect(checkTogether(early.map((p) => p.log))).toBeGreaterThan(100);
    closeAll([...early, visitor]);
  }, 60_000);

  it('goes on to the next hand if everyone is ready before all have agreed', async () => {
    const players = await played(server, 2);
    show(players[0]);
    players.forEach((p) => { p.brain = null; ready(p); });
    await everyone(players, (p) => game(p).handNumber === 1, 'the next hand');
    for (const p of players) for (const m of p.log) checkAlone(m);
    closeAll(players);
  }, 60_000);

  it('counts a bot that takes over from someone who dropped or left', async () => {
    for (const way of ['drops', 'leaves']) {
      const [gone, here, other] = await played(server, 3);
      show(here);
      show(other);
      ready(here);
      ready(other);
      await here.until(() => agreed(here)[2] && table(here).seats[2].ready, 'the others');
      if (way === 'drops') gone.close();
      else gone.send({ type: 'lobby', op: 'leave' });
      await here.until(() => open(here).every(Boolean), `the hands after somebody ${way}`);
      // The hands come first, although nobody is left to wait for.
      expect(game(here).handNumber).toBe(0);
      expect(table(here).seats.some((s) => s.ready)).toBe(false);
      for (const m of here.log) checkAlone(m);
      closeAll([gone, here, other]);
    }
  }, 60_000);

  it('takes one tap from someone alone with bots, after a win and at the end of the game', async () => {
    const [me] = await server.seated(server.newTable(), 1);
    me.autoReady = false;
    me.brain = botAction;
    await begin([me]);
    let wins = 0;
    for (;;) {
      await me.until(() => !!game(me).result, 'the end of a hand', 30_000);
      const { handNumber, phase, result } = game(me);
      const winner = result!.type === 'win' ? result!.winner : 0;
      expect(open(me).map((o, i) => o === (i === 0 || i === winner))).toEqual(ALL);
      show(me);
      await me.until(() => open(me).every(Boolean), 'the hands');
      if (result!.type === 'win') wins++;
      if (phase === 'game-over') break;
      ready(me);
      await me.until(() => game(me).handNumber > handNumber, 'the next hand');
    }
    expect(wins).toBeGreaterThan(0);
    expect(me.latest!.deadline).toBeNull();
    for (const m of me.log) checkAlone(m);
    me.send({ type: 'lobby', op: 'start' });
    await me.until(() => game(me).phase !== 'game-over', 'a new game');
    if (!game(me).result) expect(open(me)).toEqual([true, false, false, false]);
    me.close();
  }, 120_000);
});

describe('when time is short', () => {
  const READY = 1_200, LOOK = 2_500;
  let server: Server;
  beforeAll(async () => { server = await startServer({ ready: READY, look: LOOK }); }, 60_000);
  afterAll(() => server?.close());

  it('leaves time to look once all agree, and shows nothing if they never do', async () => {
    const players = await played(server, 2);
    const [a, b] = players;
    show(a);
    await a.until(() => agreed(a)[0], 'the first');
    show(b);
    await everyone(players, (p) => open(p).every(Boolean), 'the hands');
    expect(b.latest!.deadline! - b.latest!.now).toBeGreaterThan(LOOK - 200);
    const shownAt = performance.now();
    await a.until(() => game(a).handNumber === 1, 'the next hand');
    expect(performance.now() - shownAt).toBeGreaterThan(LOOK - 300);

    await Promise.all(players.map((p) => p.until(() => game(p).phase === 'hand-over' || game(p).handNumber > 1, 'the end of the hand', 30_000)));
    show(a);
    await b.until(() => game(b).handNumber === 2, 'the hand after');
    expect(agreed(b)).toEqual([false, false, false, false]);
    for (const p of players) for (const m of p.log) checkAlone(m);
    closeAll(players);
  }, 60_000);
});
