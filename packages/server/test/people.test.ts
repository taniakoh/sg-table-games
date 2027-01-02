import { DEFAULT_RULES } from '@sg-table-games/mahjong';
import { describe, expect, it, vi } from 'vitest';
import * as game from '../src/game.js';
import type { Settings } from '../src/settings.js';
import { MadeUpTable, TIMINGS, finish, four, passive, playHand, type Guest } from './made-up.js';

const settings: Settings = { rules: { ...DEFAULT_RULES, minTai: 2, startingPoints: 500 }, turn: null, claim: 5_000, bots: 'hard' };
const rules = (g: Guest) => g.send({ type: 'lobby', op: 'rules', settings });
const left = (g: Guest) => g.latest!.deadline! - g.latest!.now;

describe('hosts and house rules', () => {
  it('lets only the host set rules, and only before the game', () => {
    const at = new MadeUpTable();
    const [host, other] = at.seated(2);
    expect(other.table).toMatchObject({ host: 'Guest 0', youHost: false, settings: { rules: DEFAULT_RULES, bots: 'normal' } });
    expect(host.table.youHost).toBe(true);
    expect(other.refused(() => rules(other))).toBe('not-host');
    rules(host);
    expect(other.table.settings).toEqual(settings);
    host.lobby('start');
    expect(other.game.rules).toEqual(settings.rules);
    // The turn timer is off.
    expect(host.latest!.deadline).toBeNull();
    expect(host.refused(() => rules(host))).toBe('not-now');
  });

  it('lets only the host start', () => {
    const at = new MadeUpTable();
    const [host, other] = at.seated(2);
    const watching = at.guest();
    expect([host, other, watching].map((g) => g.table.youStart)).toEqual([true, false, false]);
    expect(other.refused(() => other.lobby('start'))).toBe('not-host');
    expect(watching.refused(() => watching.lobby('start'))).toBe('not-seated');
    host.lobby('start');
    expect(other.game.phase).toBeDefined();
    expect(host.table.youStart).toBe(false);
  });

  it('lets anyone seated start while the host has no seat', () => {
    const at = new MadeUpTable();
    const [host, other] = at.seated(2);
    host.lobby('leave');
    expect(host.table).toMatchObject({ youHost: true, youStart: false });
    expect(other.table.youStart).toBe(true);
    host.sit(2);
    expect(other.table.youStart).toBe(false);
    expect(other.refused(() => other.lobby('start'))).toBe('not-host');
    host.lobby('leave');
    other.lobby('start');
    expect(other.table.playing).toBe(true);
  });

  it('passes Start on with the host', () => {
    const at = new MadeUpTable();
    const [host, other] = at.seated(2);
    host.drop();
    at.pass(TIMINGS.hold - 1);
    expect(other.refused(() => other.lobby('start'))).toBe('not-host');
    at.pass(1);
    other.lobby('start');
    expect(other.table.playing).toBe(true);
  });

  it('starts a new game once everyone seated wants one, but lets only the host start from the lobby', () => {
    const at = new MadeUpTable();
    const [host, other] = at.playing(2);
    for (const g of [host, other]) g.brain = passive;
    finish(at, other);
    expect(other.table).toMatchObject({ youHost: false, youStart: true });
    other.lobby('start');
    expect(other.table).toMatchObject({ playing: false, seats: [{ choice: null }, { choice: 'again' }, {}, {}] });
    expect(host.game.phase).toBe('game-over');
    host.lobby('start');
    expect(other.table).toMatchObject({ playing: true, seats: [{ choice: null }, { choice: null }, {}, {}] });
    expect(other.game.handNumber).toBe(0);
    finish(at, other);
    other.lobby('back');
    expect(other.table.youStart).toBe(false);
    expect(other.refused(() => other.lobby('start'))).toBe('not-host');
  });

  it('passes the host on after the hold, and frees a seat in the lobby', () => {
    const at = new MadeUpTable();
    const [host, other] = at.seated(2);
    host.drop();
    at.pass(TIMINGS.hold - 1);
    expect(other.table).toMatchObject({ youHost: false, seats: [{ name: 'Guest 0', connected: false, host: true }, { host: false }, {}, {}] });
    at.pass(1);
    expect(other.table).toMatchObject({ youHost: true, seats: [{ name: null, host: false }, { host: true }, {}, {}] });
    expect(other.table.progress).toBeNull();
  });

  it('keeps the host through a reload', () => {
    const at = new MadeUpTable();
    const [host] = at.seated(2);
    host.drop();
    host.join();
    at.pass(TIMINGS.hold * 2);
    expect(host.table).toMatchObject({ youHost: true, you: 0 });
  });
});

describe('playing on after a game', () => {
  const ended = (people: number) => {
    const at = new MadeUpTable();
    const guests = at.playing(people);
    for (const g of guests) g.brain = passive;
    finish(at, guests[0]);
    for (const g of guests) g.brain = null;
    return { at, guests, hands: guests[0].game.handNumber };
  };
  const points = (g: Guest) => g.game.seats.map((s) => s.points);

  it('keeps the points and starts the next wind without a roll, once everyone wants to', () => {
    const { guests: [a, b], hands } = ended(2);
    const before = points(a);
    a.lobby('continue');
    expect(b.table).toMatchObject({ playing: false, seats: [{ choice: 'continue' }, { choice: null }, {}, {}] });
    expect(b.game.phase).toBe('game-over');
    b.lobby('continue');
    expect(a.game).toMatchObject({ prevailingWind: 1, handNumber: hands + 1 });
    expect(a.table.seats.map((s) => s.choice)).toEqual([null, null, null, null]);
    const events = a.log.flatMap((m) => (m.type === 'events' && m.game?.handNumber === hands + 1 ? m.events : []));
    expect(events.some((e) => e.type === 'rolled')).toBe(false);
    // Opening bonus tiles can move some points at once.
    const paid = [0, 0, 0, 0];
    for (const e of events) if (e.type === 'instant-payout') paid.forEach((_, s) => { paid[s] += s === e.seat ? e.each * 3 : -e.each; });
    expect(points(a)).toEqual(before.map((p, i) => p + paid[i]));
  });

  it('waits while people want different things, and lets them change their mind', () => {
    const { at, guests: [a, b] } = ended(2);
    a.lobby('continue');
    b.lobby('start');
    at.pass(TIMINGS.hold * 2);
    expect(a.game.phase).toBe('game-over');
    a.lobby('start');
    expect(a.game.handNumber).toBe(0);
  });

  it('needs only one tap from someone alone with bots', () => {
    const { guests: [me], hands } = ended(1);
    me.lobby('continue');
    expect(me.game.handNumber).toBe(hands + 1);
  });

  it('is only for after a game, and only for people with a seat', () => {
    const at = new MadeUpTable();
    const [host] = at.seated(1);
    const watching = at.guest();
    expect(host.refused(() => host.lobby('continue'))).toBe('not-now');
    host.lobby('start');
    expect(host.refused(() => host.lobby('continue'))).toBe('not-now');
    host.brain = passive;
    finish(at, host);
    expect(watching.refused(() => watching.lobby('continue'))).toBe('not-seated');
  });

  it.each([['lost their connection', false], ['closed the game', true]])('does not wait for someone who %s', (_, exited) => {
    const { at, guests: [a, b] } = ended(2);
    a.lobby('continue');
    b.drop(exited);
    at.pass((exited ? TIMINGS.exit : TIMINGS.hold) - 1);
    expect(a.game.phase).toBe('game-over');
    at.pass(1);
    expect(a.table.playing).toBe(true);
    // As in the middle of a game, only closing it gives up the seat.
    expect(a.table.seats[1]).toMatchObject(exited ? { bot: true, name: null, left: 'Guest 1' } : { bot: false, name: 'Guest 1', away: true });
    b.join();
    expect(b.table.you).toBe(exited ? null : 1);
  });

  it('keeps the seat of someone who closed the game but came back to the result', () => {
    const { at, guests: [a, b] } = ended(2);
    b.drop(true);
    at.pass(TIMINGS.exit);
    b.join();
    a.lobby('continue');
    b.lobby('continue');
    expect(b.table).toMatchObject({ you: 1, playing: true });
  });
});

describe('a table joined by link', () => {
  const link = { id: 'web-x', code: 'K7M4PX' };
  const open = () => {
    const at = new MadeUpTable();
    at.tell({ type: 'opened', link });
    return at;
  };

  it('is deleted if nobody joins in time', () => {
    const at = open();
    at.pass(TIMINGS.empty - 1);
    expect(at.saved.link).toEqual(link);
    at.pass(1);
    expect(at.saved.link).toBeNull();
    expect(at.wakeAt).toBeNull();
  });

  it('shows its code to everyone there, and keeps it when a game ends', () => {
    const at = open();
    at.pass(TIMINGS.empty - 1);
    const [me] = at.playing(1);
    const visitor = at.guest();
    at.pass(TIMINGS.empty * 2);
    me.lobby('leave');
    expect(me.table.playing).toBe(false);
    for (const g of [me, visitor]) expect(g.table.code).toBe(link.code);
    at.restart();
    me.join();
    expect(me.table.code).toBe(link.code);
  });

  it('is the only kind with a code', () => {
    const [me] = new MadeUpTable().seated(1);
    expect(me.table.code).toBeNull();
  });
});

describe('dropping out', () => {
  it('has a bot play for someone who is gone, until they come back', () => {
    const at = new MadeUpTable({ opening: 0 });
    const { mover: gone, others } = four(at);
    const [here] = others;
    const seat = gone.table.you!;
    const { version } = here.game;
    gone.drop();
    expect(here.table.seats[seat]).toMatchObject({ connected: false, away: false });
    at.pass(TIMINGS.hold - 1);
    expect(here.table.seats[seat].away).toBe(false);
    expect(here.game.version).toBe(version);
    at.pass(1);
    expect(here.table.seats[seat].away).toBe(true);
    expect(here.game.version).toBe(version);
    // The bot thinks, then its discard is held back like anyone's.
    at.pass(TIMINGS.bot[0] + TIMINGS.pause[0]);
    expect(here.game.version).toBeGreaterThan(version);

    gone.join();
    expect(gone.table).toMatchObject({ you: seat });
    expect(gone.table.seats[seat]).toMatchObject({ away: false, bot: false, connected: true });
    expect(gone.game.seats[seat].hand).not.toBeNull();
    // It is theirs again: the game now stops and waits for them.
    for (const g of others) g.brain = passive;
    at.until(() => gone.game.legal.length > 0, 'their next decision');
    const theirs = gone.game.version;
    at.pass(TIMINGS.bot[0] * 5);
    expect(gone.game.version).toBe(theirs);
  });

  it('finishes a game around someone who never returns, whose seat stays theirs', () => {
    const at = new MadeUpTable();
    const [gone, here] = at.playing(2);
    here.brain = passive;
    gone.drop();
    finish(at, here);
    expect(here.log.filter((m) => m.type === 'error')).toEqual([]);
    expect(here.table.seats[0]).toMatchObject({ name: 'Guest 0', bot: false, away: true });
  });

  it('stops the clock when everyone is gone, then closes the table', () => {
    const at = new MadeUpTable();
    const { guests, mover } = four(at);
    at.pass(3_000);
    const before = mover.latest!;
    for (const g of guests) g.drop();
    at.pass(TIMINGS.empty - 1);
    mover.join();
    expect(mover.game).toEqual(before.game);
    expect(left(mover)).toBe(before.deadline! - before.now - 3_000);
    mover.drop();
    at.pass(TIMINGS.empty);
    mover.join();
    expect(mover.latest).toMatchObject({ game: null, table: { you: null, playing: false } });
  });

  it('treats a dead connection as a drop from when it was last heard', () => {
    const at = new MadeUpTable({ hold: 60_000, turn: 200_000 });
    const [dead, here] = at.playing(2);
    const heard = at.now;
    at.pass(50_000);
    dead.connected = false;
    at.tell({ type: 'woke', silent: [{ playerId: dead.player.playerId, lastHeard: heard }] });
    expect(here.table.seats[0]).toMatchObject({ connected: false, away: false });
    at.pass(10_000);
    expect(here.table.seats[0].away).toBe(true);
  });
});

describe('a server restart', () => {
  it('holds seats, and carries on where the game stopped', () => {
    const at = new MadeUpTable();
    const { guests, mover } = four(at);
    at.pass(2_000);
    const before = guests.map((g) => g.game);
    const { deadline } = at.saved;
    at.restart();
    for (const g of guests) g.join();
    expect(guests.map((g) => g.game)).toEqual(before);
    expect(mover.latest!.deadline).toBe(deadline);
    at.pass(TIMINGS.hold);
    expect(mover.table.seats.every((s) => s.connected && !s.away)).toBe(true);
  });

  it('does not wait for ever for someone who never returns', () => {
    const at = new MadeUpTable();
    const [me] = at.playing(2);
    at.restart();
    me.join();
    expect(me.table.seats[1]).toMatchObject({ connected: false, away: false });
    at.pass(TIMINGS.hold);
    expect(me.table.seats[1].away).toBe(true);
  });

  it('gives the time again if it ran out while the server was down', () => {
    const at = new MadeUpTable();
    const { mover } = four(at);
    at.now += 60_000;
    at.restart();
    mover.join();
    expect(left(mover)).toBe(TIMINGS.turn);
  });

  it('changes nothing after only a sleep', () => {
    const at = new MadeUpTable();
    const { guests } = four(at);
    const { saved } = at;
    at.tell({ type: 'loaded', online: new Set(guests.map((g) => g.player.playerId)) });
    expect(at.saved).toBe(saved);
  });
});

describe('a seat somebody is waiting for when the game ends', () => {
  /** `next` asked for seat 2 during the last hand of the game that `me` has just finished. */
  const ended = () => {
    const at = new MadeUpTable();
    const [me] = at.playing(1);
    const [next, third] = [at.guest(), at.guest()];
    me.brain = passive;
    // Each new hand gives them the seat, so they give it up and ask again. That leaves them waiting when the last hand ends.
    at.until(() => {
      if (me.game.phase === 'hand-over') me.lobby('ready');
      if (next.table.playing && next.table.you !== null) next.lobby('leave');
      if (next.table.playing && next.table.you === null && next.table.waitingFor === null) next.sit(2);
      return me.game.phase === 'game-over';
    }, 'the end of the game');
    expect(next.table).toMatchObject({ you: null, waitingFor: 2 });
    me.brain = null;
    return { at, me, next, third };
  };

  it('stays a bot\'s when a third person is refused it, so nobody sees its final hand', () => {
    const { next, third } = ended();
    expect(third.refused(() => third.sit(2))).toBe('seat-taken');
    third.drop();
    expect(next.latest).toMatchObject({ game: null, table: { you: null, waitingFor: 2 } });
  });

  it('stays a bot\'s if they stop waiting, and the result stays up', () => {
    const { me, next } = ended();
    next.lobby('leave');
    expect(next.latest).toMatchObject({ game: null, table: { you: null, waitingFor: null } });
    expect(me.game.phase).toBe('game-over');
    expect(next.refused(() => next.lobby('leave'))).toBe('not-seated');
    me.lobby('start');
    expect(next.latest).toMatchObject({ game: null, table: { you: null, waitingFor: null } });
    expect(me.table.seats[2]).toMatchObject({ bot: true, name: null });
  });

  it.each([2, 3] as const)('gives them only one seat if they then tap seat %i', (seat) => {
    const { me, next } = ended();
    next.sit(seat);
    expect(next.table).toMatchObject({ you: seat, waitingFor: null });
    const names = () => me.table.seats.map((s) => s.name);
    const expected = [me.player.name, null, null, null].map((name, i) => (i === seat ? next.player.name : name));
    expect(names()).toEqual(expected);
    me.lobby('start');
    expect(names()).toEqual(expected);
    expect(next.table.you).toBe(seat);
  });

  it('is free again once they have been gone too long', () => {
    const { at, me, next } = ended();
    next.drop();
    at.pass(TIMINGS.hold - 1);
    expect(me.table.seats[2].next).toBe(next.player.name);
    at.pass(1);
    expect(me.table.seats[2].next).toBeNull();
  });
});

describe('when everyone has gone and somebody comes back', () => {
  const AWAY = 60_000;

  it('gives the others the rest of their hold', () => {
    const at = new MadeUpTable();
    const [first, ...rest] = at.playing(4);
    first.drop();
    at.pass(2_000);
    for (const g of rest) g.drop();
    at.pass(AWAY);
    rest[0].join();
    at.pass(TIMINGS.hold - 2_001);
    expect(rest[0].table.seats[0]).toMatchObject({ connected: false, away: false });
    at.pass(1);
    expect(rest[0].table.seats[0].away).toBe(true);
    expect(rest[0].table.seats[1].away).toBe(false);
  });

  it('has a bot take the rest of its time to think', () => {
    const at = new MadeUpTable({ opening: 0 });
    const [me] = at.playing(1);
    me.brain = passive;
    at.until(() => at.saved.botAt !== null && !at.saved.held, 'a bot thinking');
    const { version } = me.game;
    const rest = at.saved.botAt! - at.now;
    me.drop();
    at.pass(AWAY);
    me.join();
    at.pass(rest + TIMINGS.pause[0] - 1);
    expect(me.game.version).toBe(version);
    at.pass(1);
    expect(me.game.version).toBeGreaterThan(version);
  });

  it('keeps bots waiting for the rest of the opening', () => {
    const at = new MadeUpTable();
    const { guests, mover, others: [here] } = four(at);
    const { version } = here.game;
    at.pass(1_000);
    for (const g of guests) g.drop();
    at.pass(AWAY);
    for (const g of guests) g.join();
    mover.lobby('leave');
    at.pass(TIMINGS.opening - 1_000 + TIMINGS.bot[0] + TIMINGS.pause[0] - 1);
    expect(here.game.version).toBe(version);
    at.pass(1);
    expect(here.game.version).toBeGreaterThan(version);
  });

  it('makes no move when the last connection turns out to be dead', () => {
    const at = new MadeUpTable({ opening: 0 });
    const [me] = at.playing(1);
    me.brain = passive;
    at.until(() => at.saved.botAt !== null && !at.saved.held, 'a bot thinking');
    const { state } = at.saved;
    at.now = at.saved.botAt!;
    me.connected = false;
    at.tell({ type: 'woke', silent: [{ playerId: me.player.playerId, lastHeard: at.now }] });
    expect(at.saved.state).toEqual(state);
    expect(at.wakeAt).toBe(at.now + TIMINGS.empty);
  });

  it('deletes a game saved before people were recorded, if nobody returns', () => {
    const at = new MadeUpTable();
    const [me] = at.playing(2);
    at.saved = { ...at.saved, people: [] };
    at.restart();
    at.pass(TIMINGS.empty);
    me.join();
    expect(me.latest).toMatchObject({ game: null, table: { you: null, playing: false } });
  });
});

it('keeps the names in a finished game when somebody closes it', () => {
  const at = new MadeUpTable();
  const [me, gone] = at.playing(2);
  for (const g of [me, gone]) g.brain = passive;
  finish(at, me);
  gone.drop(true);
  at.pass(TIMINGS.exit);
  expect(me.table.seats[1]).toMatchObject({ name: gone.player.name, bot: false, away: true, left: null });
});

it('uses the newest name of somebody who joins again', () => {
  const at = new MadeUpTable();
  const [me] = at.seated(1);
  at.tell({ type: 'joined', player: { ...me.player, name: 'New name' }, lastHeard: at.now });
  expect(me.table).toMatchObject({ you: 0, me: { name: 'New name' }, host: 'New name' });
});

it('goes on with the safest move if a bot cannot choose one', () => {
  const choose = vi.spyOn(game, 'bot').mockImplementation(() => { throw new Error('broken bot'); });
  const report = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const at = new MadeUpTable({ opening: 0 });
    const [me] = at.playing(1);
    me.brain = passive;
    const began = at.now;
    at.until(() => me.game.version > 6, 'the game going on');
    // At a bot's usual speed, not once each turn's time has run out
    expect(at.now - began).toBeLessThan(TIMINGS.turn);
    expect(report).toHaveBeenCalled();
  } finally {
    choose.mockRestore();
    report.mockRestore();
  }
});

describe('joining mid-game', () => {
  it('shows a visitor the round and hand, and nothing else about the game', () => {
    const at = new MadeUpTable();
    at.playing(1);
    const visitor = at.guest();
    expect(visitor.latest).toMatchObject({ game: null, table: { you: null, playing: true } });
    expect(visitor.table.progress).toEqual({ prevailingWind: 0, handNumber: 0 });
  });

  it("gives a newcomer a bot's seat and points at the next hand, and nothing before", () => {
    const at = new MadeUpTable();
    const people = at.playing(2);
    const [me] = people;
    const [late, later] = [at.guest(), at.guest()];
    expect(late.refused(() => late.sit(1))).toBe('seat-taken');
    late.sit(2);
    expect(late.table.waitingFor).toBe(2);
    expect(later.refused(() => later.sit(2))).toBe('seat-taken');
    // Changing their mind frees the first one.
    late.sit(3);
    expect(late.table.waitingFor).toBe(3);
    later.sit(2);
    expect(later.table.waitingFor).toBe(2);
    later.lobby('leave');
    expect(later.table.waitingFor).toBeNull();

    playHand(at, people);
    const { points } = me.game.seats[3];
    expect(late.latest!.game).toBeNull();
    expect(JSON.stringify(late.log)).not.toContain('"hand":[');
    for (const g of people) g.lobby('ready');
    expect(late.table).toMatchObject({ you: 3, waitingFor: null, seats: [{}, {}, { bot: true }, { bot: false, name: 'Guest 2' }] });
    expect(late.game.handNumber).toBe(1);
    // Opening bonus tiles can move some points at once.
    expect(Math.abs(late.game.seats[3].points - points)).toBeLessThan(600);
  });

  it('returns a finished game to the lobby with the same people and rules', () => {
    const at = new MadeUpTable();
    const [me] = at.seated(1);
    rules(me);
    expect(me.refused(() => me.lobby('back'))).toBe('not-now');
    me.lobby('start');
    expect(me.refused(() => me.lobby('back'))).toBe('not-now');
    me.brain = passive;
    finish(at, me);
    expect(me.game.best).toMatchObject({ tai: expect.any(Number) });
    me.lobby('back');
    expect(me.latest!.game).toBeNull();
    expect(me.table).toMatchObject({ you: 0, playing: false, settings, seats: [{ bot: false }, { bot: false, name: null }, {}, {}] });
  });
});
