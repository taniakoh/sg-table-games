import { describe, expect, it } from 'vitest';
import { MadeUpTable, TIMINGS, four, passive, playHand, played, type Guest } from './made-up.js';

/** Everything someone was sent after a point in their log holds no game. */
function expectNoGame(g: Guest, from: number) {
  const sent = g.log.slice(from);
  expect(sent.length).toBeGreaterThan(0);
  for (const m of sent) {
    if (m.type !== 'error') expect(m.game).toBeNull();
    if (m.type === 'events') expect(m.events).toEqual([]);
  }
}

describe('leaving midway', () => {
  it('has a bot play on at once with the same hand and points, on your own turn', () => {
    const at = new MadeUpTable();
    const { mover, others } = four(at);
    const [here] = others;
    const seat = mover.table.you!;
    const { name } = mover.player;
    const { host } = here.table;
    const before = here.game.seats[seat];
    const from = mover.log.length;
    mover.lobby('leave');
    expect(here.table.seats[seat]).toMatchObject({ bot: true, name: null, left: name, away: false });
    // Whoever has been here longest is still the host, seated or not.
    expect(here.table.host).toBe(host);
    expect(here.game.seats[seat]).toEqual(before);
    for (const g of others) g.brain = passive;
    at.until(() => here.game.version > 6, 'the game going on');
    expect(mover.latest).toMatchObject({ game: null, table: { you: null, playing: true } });
    expectNoGame(mover, from);
    expect(mover.refused(() => mover.act({ type: 'pass' }, 0))).toBe('not-seated');
  });

  it('has the bot answer a claim you leave open', () => {
    const at = new MadeUpTable();
    const { guests } = four(at);
    for (let i = 0; guests[0].game.phase !== 'claim'; i++) {
      if (i > 500) throw new Error('Nobody could claim');
      if (guests[0].game.phase === 'hand-over') for (const g of guests) g.lobby('ready');
      else guests[guests[0].game.turn].discard();
      at.pass(TIMINGS.pause[0]);
    }
    const [gone, ...rest] = guests.filter((g) => g.game.legal.length);
    const here = guests.find((g) => g !== gone)!;
    const before = Math.max(...guests.map((g) => g.game.version));
    const from = gone.log.length;
    gone.lobby('leave');
    for (const g of rest) g.act({ type: 'pass' });
    expect(here.game.phase).toBe('claim');
    at.pass(TIMINGS.bot[0]);
    expect(here.game.version).toBeGreaterThan(before);
    expect(here.game.phase).not.toBe('claim');
    expectNoGame(gone, from);
  });

  it('starts the next hand if everyone else is ready, and the seat can be taken again', () => {
    const at = new MadeUpTable();
    const [gone, ...rest] = played(at, 4);
    const [here] = rest;
    const late = at.guest();
    const { points } = here.game.seats[0];
    for (const g of rest) g.lobby('ready');
    expect(here.table.seats.filter((s) => s.ready)).toHaveLength(3);
    expect(here.game.handNumber).toBe(0);
    gone.lobby('leave');
    expect(here.game.handNumber).toBe(1);
    expect(here.table.seats[0]).toMatchObject({ bot: true, left: 'Guest 0' });
    // Opening bonus tiles can move some points at once.
    expect(Math.abs(here.game.seats[0].points - points)).toBeLessThan(600);

    // Anyone may ask for it now, and the one who left has no claim on it.
    late.sit(0);
    expect(late.table.waitingFor).toBe(0);
    expect(gone.refused(() => gone.sit(0))).toBe('seat-taken');
    late.lobby('leave');
    expect(gone.table.seats[0].next).toBeNull();
    gone.sit(0);
    expect(gone.table.waitingFor).toBe(0);
    playHand(at, rest);
    for (const g of rest) g.lobby('ready');
    expect(gone.latest!.game).not.toBeNull();
    expect(gone.table).toMatchObject({ you: 0 });
    expect(gone.table.seats[0]).toMatchObject({ bot: false, left: null });
  });

  it('ends the game when the last person leaves', () => {
    const at = new MadeUpTable();
    const [me] = at.playing(1);
    const watching = at.guest();
    me.lobby('leave');
    expect(me.latest).toMatchObject({ game: null, deadline: null, table: { you: null, youHost: true, playing: false } });
    for (const s of me.table.seats) expect(s).toMatchObject({ name: null, bot: false, left: null });
    // The table works as usual afterwards.
    expect(watching.table.playing).toBe(false);
    watching.sit(0);
    watching.lobby('start');
    expect(watching.latest!.game).not.toBeNull();
  });

  it('goes on for someone waiting to play, until they change their mind', () => {
    const at = new MadeUpTable();
    const [me] = at.playing(1);
    const next = at.guest();
    next.sit(2);
    me.lobby('leave');
    expect(next.table).toMatchObject({ playing: true, waitingFor: 2, seats: [{ bot: true }, {}, {}, {}] });
    next.lobby('leave');
    expect(next.table.playing).toBe(false);
  });

  it('goes on for someone who dropped, because their seat is still theirs', () => {
    const at = new MadeUpTable();
    const [me, dropped] = at.playing(2);
    dropped.drop();
    at.pass(TIMINGS.hold);
    expect(me.table.seats[1].away).toBe(true);
    me.lobby('leave');
    expect(me.table).toMatchObject({ you: null, playing: true });
    dropped.join();
    expect(dropped.table.you).toBe(1);
    expect(dropped.latest!.game).not.toBeNull();
  });

  it('does not let the bot move before the opening is over', () => {
    const at = new MadeUpTable();
    const { mover, others: [here] } = four(at);
    const { version } = here.game;
    mover.lobby('leave');
    at.pass(TIMINGS.opening + TIMINGS.bot[0] + TIMINGS.pause[0] - 1);
    expect(here.game.version).toBe(version);
    at.pass(1);
    expect(here.game.version).toBeGreaterThan(version);
  });
});

describe('leaving in the pause after a discard', () => {
  it.each(['the player who discarded', 'somebody else'])('tells nobody anything early: %s', (who) => {
    const at = new MadeUpTable();
    const { guests, mover, others } = four(at);
    const gone = who === 'somebody else' ? others[0] : mover;
    const seat = gone.table.you!;
    const counts = guests.map((g) => g.log.length);
    mover.discard();
    gone.lobby('leave');
    at.pass(TIMINGS.pause[0] - 1);
    expect(guests.map((g) => g.log.length)).toEqual(counts);
    at.pass(1);
    guests.forEach((g, i) => {
      expect(g.log[counts[i]]).toMatchObject({ type: 'events' });
      expect(g.table.seats[seat]).toMatchObject({ bot: true, left: gone.player.name });
    });
    expectNoGame(gone, counts[guests.indexOf(gone)]);
  });

  it('ends the game if nobody else is playing', () => {
    const at = new MadeUpTable({ opening: 0 });
    const [me] = at.playing(1);
    const watching = at.guest();
    at.until(() => at.saved.held !== null || me.game.legal.some((a) => a.type === 'discard'), 'a discard');
    if (!at.saved.held) me.discard();
    me.lobby('leave');
    for (const g of [me, watching]) expect(g.latest).toMatchObject({ game: null, deadline: null, table: { playing: false } });
    expect(at.wakeAt).toBeNull();
  });

  it('keeps the rest of the pause for when the last person comes back', () => {
    const at = new MadeUpTable();
    const { guests, mover } = four(at);
    const { version } = mover.game;
    mover.discard();
    at.pass(200);
    for (const g of guests) g.drop();
    at.pass(10_000);
    const from = mover.log.length;
    mover.join();
    at.pass(TIMINGS.pause[0] - 201);
    // Coming back must not reveal that a result is waiting.
    expect(mover.log.length).toBe(from);
    at.pass(1);
    expect(mover.game.version).toBeGreaterThan(version);
  });
});

describe('closing the game', () => {
  it('gives up the seat, like Leave, but only after a moment', () => {
    const at = new MadeUpTable();
    const [here, gone] = at.playing(4);
    gone.drop(true);
    at.pass(TIMINGS.exit - 1);
    expect(here.table.seats[1]).toMatchObject({ name: 'Guest 1', bot: false, connected: false });
    at.pass(1);
    expect(here.table.seats[1]).toMatchObject({ name: null, bot: true, left: 'Guest 1' });
    gone.join();
    expect(gone.latest).toMatchObject({ game: null, table: { you: null, playing: true } });
  });

  it('keeps the seat through a reload, and holds it in full if the connection is lost later', () => {
    const at = new MadeUpTable();
    const [here, gone] = at.playing(4);
    gone.drop(true);
    gone.join();
    at.pass(TIMINGS.exit * 2);
    expect(here.table.seats[1]).toMatchObject({ bot: false, connected: true, left: null });
    expect(gone.table.you).toBe(1);
    gone.drop();
    at.pass(TIMINGS.hold - 1);
    expect(here.table.seats[1]).toMatchObject({ bot: false, away: false, left: null });
    at.pass(1);
    expect(here.table.seats[1]).toMatchObject({ bot: false, away: true, left: null });
  });

  it('holds the seat in full if the connection dies after a reload', () => {
    const at = new MadeUpTable();
    const [here, gone] = at.playing(4);
    gone.drop(true);
    gone.join();
    gone.connected = false;
    at.tell({ type: 'woke', silent: [{ playerId: gone.player.playerId, lastHeard: at.now }] });
    at.pass(TIMINGS.hold);
    expect(here.table.seats[1]).toMatchObject({ bot: false, away: true, left: null });
  });

  it('loses nobody their seat if everyone goes', () => {
    const at = new MadeUpTable();
    const [a, b] = at.playing(2);
    a.drop(true);
    b.drop(true);
    at.pass(TIMINGS.exit * 10);
    a.join();
    b.join();
    expect([a.table.you, b.table.you]).toEqual([0, 1]);
  });
});
