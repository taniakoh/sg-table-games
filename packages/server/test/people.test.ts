import { DEFAULT_RULES } from '@sg-table-games/mahjong';
import { describe, expect, it } from 'vitest';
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
  it('stays a bot\'s when a third person is refused it, so nobody sees its final hand', () => {
    const at = new MadeUpTable();
    const [me] = at.playing(1);
    const [next, third] = [at.guest(), at.guest()];
    me.brain = passive;
    // Each new hand gives them the seat, so they give it up and ask again. That leaves them waiting when the last hand ends.
    at.until(() => {
      if (next.table.playing && next.table.you !== null) next.lobby('leave');
      if (next.table.playing && next.table.you === null && next.table.waitingFor === null) next.sit(2);
      return me.game.phase === 'game-over';
    }, 'the end of the game');
    expect(next.table).toMatchObject({ you: null, waitingFor: 2 });
    expect(third.refused(() => third.sit(2))).toBe('seat-taken');
    third.drop();
    expect(next.latest).toMatchObject({ game: null, table: { you: null, waitingFor: 2 } });
  });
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
