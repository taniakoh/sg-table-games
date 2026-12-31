import { describe, expect, it } from 'vitest';
import { MadeUpTable, TIMINGS, four, type Guest } from './made-up.js';

/** What each message to someone said about moves made for them, from a point in their log */
const told = (g: Guest, from = 0) => g.log.slice(from).flatMap((m) => (m.type === 'error' ? [] : [m.table.playedForYou]));
/** From a discard being due to everyone seeing it */
const PAUSE = TIMINGS.pause[0];

describe('coming back after a bot took over', () => {
  it('says once that a move was made for you, and only to you', () => {
    const at = new MadeUpTable({ opening: 0 });
    const { mover, others } = four(at);
    mover.drop();
    at.pass(TIMINGS.hold + TIMINGS.bot[0] + PAUSE);
    const from = mover.log.length;
    mover.join();
    // Makes the server send everyone another view.
    others[2].drop();
    expect(told(mover, from)).toEqual([true, false]);
    for (const g of others) expect(told(g)).not.toContain(true);
  });

  it('says nothing if nobody had to move for you', () => {
    const at = new MadeUpTable();
    const { others: [gone, here] } = four(at);
    gone.drop();
    at.pass(TIMINGS.hold);
    expect(here.table.seats[gone.table.you!].away).toBe(true);
    const from = gone.log.length;
    gone.join();
    expect(told(gone, from)).toEqual([false]);
  });
});

describe('coming back after your time ran out', () => {
  const setUp = () => {
    const at = new MadeUpTable({ opening: 0, hold: 60_000 });
    return { at, ...four(at) };
  };

  it('says so after a short drop, but not before the pause after the discard is over', () => {
    const { at, mover } = setUp();
    mover.drop();
    at.pass(TIMINGS.turn);
    const from = mover.log.length;
    mover.join();
    at.pass(PAUSE - 1);
    expect(mover.log.length).toBe(from);
    at.pass(1);
    expect(told(mover, from)).toEqual([true]);
  });

  it('says so when a lost signal left the old connection open', () => {
    const { at, mover } = setUp();
    const heard = at.now;
    at.pass(TIMINGS.turn + PAUSE);
    const from = mover.log.length;
    mover.join(heard);
    expect(told(mover, from)).toEqual([true]);
  });

  it('says nothing if you were still there when it ran out', () => {
    const { at, mover } = setUp();
    at.pass(TIMINGS.turn + PAUSE);
    mover.drop();
    const from = mover.log.length;
    mover.join();
    expect(told(mover, from)).toEqual([false]);
  });

  it('says nothing about it if you dropped later and were gone too long', () => {
    const at = new MadeUpTable({ opening: 0 });
    const { mover, others: [here] } = four(at);
    at.pass(TIMINGS.turn + PAUSE);
    mover.drop();
    at.pass(TIMINGS.hold);
    expect(here.table.seats[mover.table.you!].away).toBe(true);
    const from = mover.log.length;
    mover.join();
    expect(told(mover, from)).toEqual([false]);
  });

  it('still says so if everyone else was gone for a while too', () => {
    const { at, mover, others } = setUp();
    mover.drop();
    at.pass(TIMINGS.turn + PAUSE);
    for (const g of others) g.drop();
    at.pass(80_000);
    others[0].join();
    const from = mover.log.length;
    mover.join();
    expect(told(mover, from)).toEqual([true]);
  });

  it('says so if you dropped at the very moment it ran out', () => {
    const { at, mover, others: [here] } = setUp();
    const { version } = here.game;
    at.now += TIMINGS.turn;
    mover.drop();
    at.pass(PAUSE);
    expect(here.game.version).toBeGreaterThan(version);
    const from = mover.log.length;
    mover.join();
    expect(told(mover, from)).toEqual([true]);
  });
});
