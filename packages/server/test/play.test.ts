import { describe, expect, it } from 'vitest';
import { MadeUpTable, TIMINGS, four, passive, playHand, played, type Guest } from './made-up.js';

const left = (g: Guest) => g.latest!.deadline! - g.latest!.now;

describe('the opening of a hand', () => {
  it('gives everyone the same roll and costs the dealer no time, but does not hold them up', () => {
    const at = new MadeUpTable();
    const { guests, mover } = four(at);
    const { dice, dealer, version } = mover.game;
    expect(dice).toHaveLength(2);
    expect(dealer).toBe((dice![0] + dice![1] - 1) % 4);
    for (const g of guests) expect(g.game).toMatchObject({ dice, dealer });
    expect(left(mover)).toBe(TIMINGS.opening + TIMINGS.turn);
    mover.discard();
    at.pass(TIMINGS.pause[0]);
    expect(mover.game.version).toBeGreaterThan(version);
    // Only the first move gets the extra time.
    expect(left(mover)).toBeLessThanOrEqual(TIMINGS.turn);
  });

  it('gives the first move of a later hand its own, shorter time', () => {
    const people = played(new MadeUpTable(), 4);
    for (const g of people) g.lobby('ready');
    expect(people[0].game).toMatchObject({ handNumber: 1, phase: 'turn' });
    expect(left(people[0])).toBe(TIMINGS.deal + TIMINGS.turn);
  });

  it('is over before a bot moves', () => {
    const at = new MadeUpTable();
    const [me] = at.playing(1);
    // This shuffle's dice pick a bot.
    expect(me.game.dealer).not.toBe(0);
    const { version } = me.game;
    at.pass(TIMINGS.opening + TIMINGS.bot[0] + TIMINGS.pause[0] - 1);
    expect(me.game.version).toBe(version);
    at.pass(1);
    expect(me.game.version).toBeGreaterThan(version);
  });
});

describe('the clock between hands', () => {
  it('starts when the first person is ready, and not again for the next', () => {
    const at = new MadeUpTable();
    const people = played(at, 3);
    const [a, b, c] = people;
    at.pass(10 * TIMINGS.ready);
    for (const g of people) {
      expect(g.latest!.deadline).toBeNull();
      expect(g.game).toMatchObject({ handNumber: 0, phase: 'hand-over' });
    }
    a.lobby('ready');
    expect(left(c)).toBe(TIMINGS.ready);
    at.pass(10_000);
    b.lobby('ready');
    a.lobby('ready');
    expect(left(c)).toBe(TIMINGS.ready - 10_000);
    at.pass(TIMINGS.ready - 10_001);
    expect(c.game.handNumber).toBe(0);
    at.pass(1);
    expect(c.game.handNumber).toBe(1);
  });

  it('stops if the only one who was ready leaves', () => {
    const at = new MadeUpTable();
    const [a, b, c] = played(at, 3);
    a.lobby('ready');
    a.lobby('leave');
    expect(b.latest!.deadline).toBeNull();
    at.pass(2 * TIMINGS.ready);
    expect(b.game.handNumber).toBe(0);
    b.lobby('ready');
    expect(left(c)).toBe(TIMINGS.ready);
  });

  it('still waits after a restart', () => {
    const at = new MadeUpTable();
    const people = played(at, 2);
    at.restart();
    for (const g of people) g.join();
    at.pass(2 * TIMINGS.ready);
    expect(people[0].latest!.deadline).toBeNull();
    expect(people[0].game.handNumber).toBe(0);
  });
});

describe('claims', () => {
  it('stay open for others after one answer, which only the one who gave it hears about', () => {
    const at = new MadeUpTable();
    const { guests } = four(at);
    const claiming = () => guests.filter((g) => g.game.phase === 'claim' && g.game.legal.length);
    for (let i = 0; claiming().length < 2; i++) {
      if (i > 3_000) throw new Error('Two people could never claim at once');
      const [one] = claiming();
      if (one) one.act({ type: 'pass' });
      else if (guests[0].game.phase === 'hand-over') for (const g of guests) g.lobby('ready');
      else if (guests[0].game.phase === 'game-over') for (const g of guests) g.lobby('start');
      else { guests[guests[0].game.turn].discard(); at.pass(TIMINGS.pause[0]); }
    }
    const { version } = guests[0].game;
    const [first, ...rest] = claiming();
    const counts = guests.map((g) => g.log.length);
    first.act({ type: 'pass' });
    expect(guests.map((g, i) => g.log.length - counts[i])).toEqual(guests.map((g) => (g === first ? 1 : 0)));
    for (const g of rest) {
      expect(g.game.version).toBe(version);
      g.act({ type: 'pass' });
    }
    for (const g of guests) {
      expect(g.game.phase).not.toBe('claim');
      expect(g.log.filter((m) => m.type === 'error')).toEqual([]);
    }
  });
});

describe('timers', () => {
  it('play on for people who do nothing, and start the next hand without them once somebody is ready', () => {
    const at = new MadeUpTable();
    const { guests: [me], mover } = four(at);
    const { version } = mover.game;
    at.pass(TIMINGS.opening + TIMINGS.turn + TIMINGS.pause[0] - 1);
    expect(mover.game.version).toBe(version);
    at.pass(1);
    expect(mover.game.version).toBeGreaterThan(version);
    at.until(() => me.game.phase === 'hand-over', 'the end of the hand');
    me.lobby('ready');
    at.pass(TIMINGS.ready);
    expect(me.game.handNumber).toBe(1);
    expect(me.log.filter((m) => m.type === 'error')).toEqual([]);
  });

  it('look for dead connections only during a game, so an idle lobby can sleep', () => {
    const at = new MadeUpTable({ turn: 1_000_000 });
    const [me] = at.seated(4);
    expect(at.wakeAt).toBeNull();
    me.lobby('start');
    expect(at.wakeAt).toBe(at.now + TIMINGS.silent / 3);
  });

  it('do nothing if the table is woken twice', () => {
    const at = new MadeUpTable();
    const people = at.playing(2);
    for (const g of people) g.brain = passive;
    at.until(() => people[0].game.version > 10, 'the middle of a hand');
    const counts = people.map((g) => g.log.length);
    const { saved } = at;
    at.tell({ type: 'woke', silent: [] });
    expect(people.map((g) => g.log.length)).toEqual(counts);
    expect(at.saved).toEqual(saved);
    playHand(at, people);
  });
});
