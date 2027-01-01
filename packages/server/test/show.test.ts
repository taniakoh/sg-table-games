import { botAction } from '@sg-table-games/mahjong';
import { describe, expect, it } from 'vitest';
import { MadeUpTable, TIMINGS, playHand, played, type Guest } from './made-up.js';
import { checkAlone, checkTogether } from './secrets.js';

const agreed = (g: Guest) => g.table.seats.map((s) => s.agreed);
const NONE = [false, false, false, false];
const ALL = [true, true, true, true];
const left = (g: Guest) => g.latest!.deadline! - g.latest!.now;

describe('showing everyone\'s hands', () => {
  it('waits until every person agrees, also after a hand nobody won', () => {
    const at = new MadeUpTable();
    const people = at.playing(4);
    const [a, b, c, d] = people;
    expect(a.refused(() => a.show())).toBe('not-now');
    const visitor = at.guest();
    playHand(at, people);
    expect(a.game.result).toEqual({ type: 'draw' });
    expect(visitor.refused(() => visitor.show())).toBe('not-seated');

    for (const g of [a, b, c]) g.show();
    expect(agreed(d)).toEqual([true, true, true, false]);
    for (const g of people) expect(g.open.filter(Boolean)).toHaveLength(1);
    // Changing your mind
    a.show(false);
    expect(agreed(d)[0]).toBe(false);
    d.show();
    for (const g of people) expect(g.open.filter(Boolean)).toHaveLength(1);

    // The check notices hands that are sent while somebody has not agreed.
    const tooSoon = structuredClone(d.latest!);
    tooSoon.game!.seats[1].hand = [...b.game.seats[1].hand!];
    expect(() => checkAlone({ type: 'view', ...tooSoon })).toThrow("seat 1's hand");

    b.lobby('ready');
    expect(a.table.seats[1].ready).toBe(true);
    expect(a.latest!.deadline).not.toBeNull();
    a.show();
    for (const g of people) {
      expect(g.game.seats.map((s) => s.hand)).toEqual(people.map((q, i) => q.game.seats[i].hand));
      expect(g.open).toEqual(ALL);
      expect(g.game.seats.flatMap((s) => s.melds).every((m) => m.tiles.length > 2)).toBe(true);
      expect(agreed(g)).toEqual(ALL);
      expect(g.table.seats.some((s) => s.ready)).toBe(false);
      // Nobody is ready any more, so there is all the time they want to look.
      expect(g.latest!.deadline).toBeNull();
    }
    expect(visitor.latest!.game).toBeNull();

    // Too late to take back, and it says nothing about the next hand.
    const from = a.log.length;
    a.show(false);
    expect(a.log.length).toBe(from);
    for (const g of people) g.lobby('ready');
    for (const g of people) {
      expect(g.game.handNumber).toBe(1);
      expect(agreed(g)).toEqual(NONE);
      expect(g.open.filter(Boolean)).toHaveLength(1);
    }
    expect(checkTogether(people.map((g) => g.log))).toBeGreaterThan(100);
  });

  it('goes on to the next hand if everyone is ready before all have agreed', () => {
    const people = played(new MadeUpTable(), 2);
    people[0].show();
    for (const g of people) g.lobby('ready');
    for (const g of people) expect(g.game.handNumber).toBe(1);
  });

  it.each(['drops', 'leaves'])('counts a bot that takes over from someone who %s', (way) => {
    const at = new MadeUpTable();
    const [gone, here, other] = played(at, 3);
    for (const g of [here, other]) { g.show(); g.lobby('ready'); }
    expect(here.table.seats[2]).toMatchObject({ ready: true, agreed: true });
    const from = here.log.length;
    if (way === 'leaves') gone.lobby('leave');
    else { gone.drop(); at.pass(TIMINGS.hold); }
    // The hands come first, although nobody is left to wait for.
    const shown = here.log.slice(from).find((m) => m.type !== 'error' && m.game!.seats.every((s) => s.hand));
    expect(shown).toMatchObject({ game: { handNumber: 0 } });
    expect(here.game.handNumber).toBe(0);
    expect(here.table.seats.some((s) => s.ready)).toBe(false);
  });

  it('takes one tap from someone alone with bots, after a win and at the end of the game', () => {
    const at = new MadeUpTable();
    const [me] = at.playing(1);
    let wins = 0;
    for (;;) {
      me.brain = botAction;
      at.until(() => !!me.game.result, 'the end of a hand');
      me.brain = null;
      const { handNumber, phase, result } = me.game;
      const winner = result!.type === 'win' ? result!.winner : 0;
      expect(me.open.map((o, i) => o === (i === 0 || i === winner))).toEqual(ALL);
      me.show();
      expect(me.open).toEqual(ALL);
      if (result!.type === 'win') wins++;
      if (phase === 'game-over') break;
      me.lobby('ready');
      expect(me.game.handNumber).toBe(handNumber + 1);
    }
    expect(wins).toBeGreaterThan(0);
    expect(me.latest!.deadline).toBeNull();
    me.lobby('start');
    expect(me.game.phase).not.toBe('game-over');
    expect(me.open).toEqual([true, false, false, false]);
  });
});

describe('the clock', () => {
  it('starts afresh once hands are shown and somebody is ready, and shows nothing if it runs out first', () => {
    const at = new MadeUpTable();
    const [a, b] = played(at, 2);
    a.lobby('ready');
    at.pass(10_000);
    a.show();
    b.show();
    expect(a.open).toEqual(ALL);
    at.pass(2 * TIMINGS.ready);
    expect(a.game.handNumber).toBe(0);
    b.lobby('ready');
    expect(left(a)).toBe(TIMINGS.ready);
    at.pass(TIMINGS.ready);
    expect(a.game.handNumber).toBe(1);

    playHand(at, [a, b]);
    a.show();
    a.lobby('ready');
    at.pass(TIMINGS.ready);
    expect(b.game.handNumber).toBe(2);
    expect(agreed(b)).toEqual(NONE);
  });
});
