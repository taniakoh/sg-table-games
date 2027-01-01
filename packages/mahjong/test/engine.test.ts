import { describe, expect, it } from 'vitest';
import {
  DEFAULT_RULES, IllegalAction, apply, botAction, createGame, eventFor, firstDealer, kindOf, lastDealer, legalActions, nextHand, playOn, timeoutAction, viewFor,
  type Action, type GameState, type Seat,
} from '../src/index.js';
import { shuffledWall } from '../src/random.js';
import { kind, table, testSeed, tileIn } from './helpers.js';

const types = (s: GameState, seat: Seat) => [...new Set(legalActions(s, seat).map((a) => a.type))].sort();
const discard = (s: GameState, seat: Seat, t: string) => apply(s, seat, { type: 'discard', tile: tileIn(s, seat, t) }).state;
const act = (s: GameState, seat: Seat, a: Action) => apply(s, seat, a).state;

const JUNK = '147d 258b 369c ESWN'; // no claims on most tiles
const JUNK2 = '258d 369b 147c ESWN';

describe('claims', () => {
  it('only the next player can chi, and pong beats chi', () => {
    let s = table(['5c 147d 258b 369c ESWN', '46c 11d 22b 33b 99d 88d G', '55c 11b 44b 66b 77b 99b H', JUNK2]);
    s = discard(s, 0, '5c');
    expect(types(s, 1)).toEqual(['chi', 'pass']);
    expect(types(s, 2)).toEqual(['pass', 'pong']);
    expect(types(s, 3)).toEqual([]);
    const chi = legalActions(s, 1).find((a) => a.type === 'chi')!;
    s = act(s, 1, chi);
    expect(s.phase).toBe('claim'); // waits for the pong
    s = act(s, 2, { type: 'pong' });
    expect(s.turn).toBe(2);
    expect(s.players[2].melds[0]).toMatchObject({ type: 'pong', from: 0, kind: kind('5c') });
    expect(s.players[0].discards).toEqual([]);
    expect(types(s, 2)).toEqual(['discard']);
  });

  it('settles as soon as nobody can outrank the best claim', () => {
    let s = table(['5c 147d 258b 369c ESWN', '46c 11d 22b 33b 99d 88d G', '55c 11b 44b 66b 77b 99b H', JUNK2]);
    s = discard(s, 0, '5c');
    s = act(s, 2, { type: 'pong' }); // seat 1 could only chi
    expect(s.turn).toBe(2);
  });

  it('two players calling hu: the next in turn order wins, whoever answers first', () => {
    const ready = '456b 678b 345c 99b'; // waits on 1d or 4d with 23d
    let s = table(['4d 178d 258b 69c ESWN', '111b ESWN 111c 789c', `23d ${ready}`, '23d 234b 567c 345d 88c']);
    s = discard(s, 0, '4d');
    s = act(s, 3, { type: 'hu' });
    expect(s.phase).toBe('claim');
    s = act(s, 2, { type: 'hu' });
    expect(s.result).toMatchObject({ type: 'win', winner: 2, from: 0, tai: 4 });
    expect(s.players.map((p) => p.points)).toEqual([680, 1000, 1320, 1000]);
  });

  it('does not offer hu below the minimum tai', () => {
    const hands = ['3d 147d 258b 69c ESWN', '12d 456b 777c 345c 99b', JUNK2, JUNK];
    expect(legalActions(discard(table(hands), 0, '3d'), 1)).not.toContainEqual({ type: 'hu' });
  });

  it('a player who passes cannot claim that tile again until after their next turn', () => {
    let s = table(['4d 178d 258b 69c ESWN', '4d 11b 22b ESWN 11c 88c', '23d 456b 678b 345c 99b', JUNK2], { next: '7c 1b' });
    s = discard(s, 0, '4d');
    s = act(s, 2, { type: 'pass' });
    expect(s.turn).toBe(1);
    s = discard(s, 1, '4d');
    expect(types(s, 2)).not.toContain('hu');
    expect(s.players[2].barred).toContain(kind('4d'));
  });

  it('a player cannot win on a tile they just discarded, but can self-draw it', () => {
    let s = table(['23d 4d 456b 678b 345c 99b', '4d 11b 22b ESWN 11c 88c', JUNK, JUNK2], { next: '7c' });
    s = discard(s, 0, '4d');
    while (s.phase === 'claim') for (const x of [1, 2, 3] as Seat[]) if (legalActions(s, x).length) s = act(s, x, { type: 'pass' });
    s = discard(s, 1, '4d');
    expect(types(s, 0)).not.toContain('hu');
  });
});

describe('kongs', () => {
  it('a concealed kong pays 40 each and draws a replacement from the back', () => {
    const s0 = table(['5555c 123d 456b 78b HH', JUNK, JUNK2, '147d 258b 369c ESW R'], { back: ['9b'] });
    const { state: s, events } = apply(s0, 0, { type: 'kong', kind: kind('5c') });
    expect(s.players.map((p) => p.points)).toEqual([1120, 960, 960, 960]);
    expect(kindOf(s.drawn!)).toBe(kind('9b'));
    const kong = events.find((e) => e.type === 'kong')!;
    expect(eventFor(kong, 1)).toMatchObject({ meld: { kind: -1, tiles: [] } });
    expect(eventFor(kong, 0)).toMatchObject({ meld: { kind: kind('5c') } });
    // 9b completes 789b: the hand is worth only the replacement tai
    expect(viewFor(s, 0).winning).toMatchObject({ tai: 1 });
  });

  it('a kong from a discard pays 20 each', () => {
    let s = table(['5c 147d 258b 369c ESWN', '11d 22b 33b 99d 88d G RR 7b', '555c 11b 44b 66b 77b H N', JUNK2]);
    s = discard(s, 0, '5c');
    s = act(s, 2, { type: 'kong', kind: kind('5c') });
    expect(s.players.map((p) => p.points)).toEqual([980, 980, 1060, 980]);
    expect(s.players[2].melds[0].tiles).toHaveLength(4);
  });

  const robbery = () => {
    const s = table(['4d 789d 258b 1c EE', '23d 456b 678b 345c 99b', JUNK2, '147c 258c 369c ESWN']);
    const all = s.wall.filter((t) => kindOf(t) === kind('4d')); // the other three 4 dots
    expect(all).toHaveLength(3);
    s.wall = s.wall.filter((t) => !all.includes(t));
    s.players[0].melds = [{ type: 'pong', kind: kind('4d'), tiles: all, concealed: false, from: 1 }];
    return s;
  };
  it('an added kong can be robbed, and then pays nothing', () => {
    let s = act(robbery(), 0, { type: 'kong', kind: kind('4d') });
    expect(s.phase).toBe('claim');
    expect(s.players[0].points).toBe(1000);
    expect(types(s, 1)).toEqual(['hu', 'pass']);
    s = act(s, 1, { type: 'hu' });
    expect(s.result).toMatchObject({ winner: 1, from: 0, tai: 5 });
    expect(s.players[0].points).toBe(1000 - 640);
  });
  it('an added kong pays 20 each once nobody robs it', () => {
    let s = act(robbery(), 0, { type: 'kong', kind: kind('4d') });
    s = act(s, 1, { type: 'pass' });
    expect(s.players[0].points).toBe(1060);
    expect(s.players[0].melds[0]).toMatchObject({ type: 'kong', concealed: false });
  });
  it('only thirteen wonders can rob a concealed kong', () => {
    const wonders = table(['1111d 258b 369c 456c E', '9d 19b 19c ESWNRGHH', '23d 456b 678b 345c 99b', '258d 47b 47c 22d 33b 66b']);
    const s = act(wonders, 0, { type: 'kong', kind: kind('1d') });
    expect(types(s, 1)).toEqual(['hu', 'pass']);
    expect(types(s, 2)).toEqual([]);
    expect(viewFor(s, 2).claimable).toBeNull();
  });
});

describe('end of the wall', () => {
  it('the last tile can win but is not discarded', () => {
    const win = table(['N 147d 258b 369c ESW', '23d 456b 678b 345c 99b', JUNK, '258d 369b 147c ESW R'], { next: '4d', wallLeft: 16 });
    let s = discard(win, 0, 'N');
    while (s.phase === 'claim') for (const x of [1, 2, 3] as Seat[]) if (legalActions(s, x).length) s = act(s, x, { type: 'pass' });
    expect(types(s, 1)).toEqual(['hu', 'pass']);
    const won = act(s, 1, { type: 'hu' });
    expect(won.result).toMatchObject({ tai: 5 }); // ping hu 4 + last tile 1
    // The sets hold exactly the winner's own tiles, the winning one included.
    const { sets } = won.result as Extract<GameState['result'], { type: 'win' }>;
    expect(sets!.map((set) => set.length)).toEqual([3, 3, 3, 3, 2]);
    expect(sets!.flat().sort((a, b) => a - b)).toEqual([...won.players[1].hand].sort((a, b) => a - b));
    expect(act(s, 1, { type: 'pass' }).result).toEqual({ type: 'draw' });
  });
  it('ends in a draw automatically if the last tile does not win', () => {
    const s = discard(table(['N 147d 258b 369c ESW', '23d 456b 678b 345c 99b', JUNK, '258d 369b 147c ESW R'], { next: '9d', wallLeft: 16 }), 0, 'N');
    expect(s.result).toEqual({ type: 'draw' });
    expect(s.phase).toBe('hand-over');
  });
});

describe('special deals', () => {
  it('heavenly and earthly hands score the limit', () => {
    const hand = '123d 456b 777c 345c 99b';
    const heavenly = { ...table([hand, JUNK, JUNK2, JUNK]), discardCount: 0, interrupted: false };
    expect(viewFor(heavenly, 0).winning).toMatchObject({ tai: 5, lines: [{ name: 'Heavenly hand' }] });
    let s: GameState = { ...table(['3d 147d 258b 69c ESWN', '12d 456b 777c 345c 99b', JUNK2, JUNK]), discardCount: 0, interrupted: false };
    s = discard(s, 0, '3d');
    expect(viewFor(s, 1).winning).toMatchObject({ tai: 5, lines: [{ name: 'Earthly hand' }] });
  });
  it('eight flowers win at once for the limit', () => {
    const s = table(['N 147d 258b 369c ESW', '159d 159b 159c RGHR', JUNK, JUNK2], { back: [] });
    const eighth = 143;
    s.players[1].bonus = [136, 137, 138, 139, 140, 141, 142];
    s.wall.unshift(eighth);
    const r = discard(s, 0, 'N');
    const done = r.phase === 'claim' ? act(r, r.claim!.options[2] ? 2 : 3, { type: 'pass' }) : r;
    expect(done.result).toMatchObject({ type: 'win', winner: 1, from: null, tai: 5, lines: [{ name: 'Eight flowers' }] });
  });
});

describe('the first dealer', () => {
  const rolls = Array.from({ length: 200 }, (_, i) => createGame({}, testSeed(i)));
  it('is picked by counting the dice round the table from seat 0', () => {
    const picks = { 2: 1, 3: 2, 4: 3, 5: 0, 6: 1, 7: 2, 8: 3, 9: 0, 10: 1, 11: 2, 12: 3 };
    for (const [total, seat] of Object.entries(picks)) {
      for (let a = 1; a <= 6; a++) {
        const b = Number(total) - a;
        if (b >= 1 && b <= 6) expect(firstDealer([a, b])).toBe(seat);
      }
    }
  });
  it('deals, holds 14 tiles, sits East and moves first', () => {
    for (const { state, events } of rolls) {
      const dealer = firstDealer(state.dice!);
      expect(state).toMatchObject({ dealer, handNumber: 0, prevailingWind: 0, dealPasses: 0 });
      expect(events[0]).toEqual({ type: 'rolled', dice: state.dice, dealer });
      if (state.result) continue;
      expect(state.turn).toBe(dealer);
      expect(state.players.map((p) => p.hand.length)).toEqual([0, 1, 2, 3].map((s) => (s === dealer ? 14 : 13)));
      expect(viewFor(state, 2).seats[dealer].wind).toBe(0);
    }
    expect(new Set(rolls.map((r) => r.state.dealer))).toEqual(new Set([0, 1, 2, 3]));
    for (const die of [0, 1]) expect(new Set(rolls.map((r) => r.state.dice![die]))).toEqual(new Set([1, 2, 3, 4, 5, 6]));
  });
  it('is the same for the same seed, and everyone sees the roll', () => {
    expect(createGame({}, testSeed(9)).state.dice).toEqual(createGame({}, testSeed(9)).state.dice);
    const { state, events } = createGame({}, testSeed(9));
    for (const s of [0, 1, 2, 3] as Seat[]) {
      expect(viewFor(state, s).dice).toEqual(state.dice);
      expect(eventFor(events[0], s)).toEqual(events[0]);
    }
    const { dice: _, ...older } = state;
    expect(viewFor(older, 0).dice).toBeNull();
  });
  it('does not change the shuffle', () => {
    // The first ten tiles for this seed before there were dice
    expect(shuffledWall(testSeed(1), 0).slice(0, 10)).toEqual([22, 39, 131, 97, 115, 33, 1, 143, 80, 122]);
  });
  it('rolls once: later hands keep the roll and pass the deal as before', () => {
    const { state } = rolls.find((r) => r.state.dealer === 3 && !r.state.result)!;
    const next = nextHand({ ...state, phase: 'hand-over', result: { type: 'win', winner: 1, tile: 0, from: null, tai: 1, lines: [], payments: [0, 0, 0, 0] } });
    expect(next.state).toMatchObject({ dealer: 0, dealPasses: 1, prevailingWind: 0, dice: state.dice });
    expect(next.events.some((e) => e.type === 'rolled')).toBe(false);
  });
  it.each([0, 1, 2, 3] as Seat[])('a whole game ends after the deal has passed four times, starting from seat %i', (first) => {
    let s = rolls.find((r) => r.state.dealer === first)!.state;
    const dealers = [s.dealer];
    for (;;) {
      while (s.phase === 'turn' || s.phase === 'claim') {
        const seat = ([0, 1, 2, 3] as Seat[]).find((x) => legalActions(s, x).length)!;
        s = act(s, seat, botAction(viewFor(s, seat))!);
      }
      if (s.phase === 'game-over') break;
      s = nextHand(s).state;
      if (s.dealer !== dealers.at(-1)) dealers.push(s.dealer);
    }
    expect(dealers).toEqual([0, 1, 2, 3].map((n) => (first + n) % 4));
  });
});

describe('dealer and rounds', () => {
  const ended = (winner: Seat | null, extra: Partial<GameState> = {}): GameState => ({
    ...createGame({}, testSeed(3)).state, phase: 'hand-over', claim: null, dealer: 0,
    result: winner === null ? { type: 'draw' } : { type: 'win', winner, tile: 0, from: null, tai: 1, lines: [], payments: [0, 0, 0, 0] },
    ...extra,
  });
  it('the dealer stays after winning or a draw, and passes otherwise', () => {
    expect(nextHand(ended(0)).state.dealer).toBe(0);
    expect(nextHand(ended(null)).state.dealer).toBe(0);
    expect(nextHand(ended(2)).state).toMatchObject({ dealer: 1, dealPasses: 1, prevailingWind: 0 });
  });
  it('the wind changes after four passes', () => {
    expect(nextHand(ended(0, { dealer: 3, dealPasses: 3 })).state).toMatchObject({ dealer: 0, dealPasses: 0, prevailingWind: 1 });
  });
  it('plays on for one wind at a time, keeping the points, and goes from North back to East', () => {
    let s = createGame({}, testSeed(3)).state;
    const first = s.dealer;
    const finish = () => {
      for (;;) {
        while (s.phase === 'turn' || s.phase === 'claim') {
          const seat = ([0, 1, 2, 3] as Seat[]).find((x) => legalActions(s, x).length)!;
          s = act(s, seat, botAction(viewFor(s, seat))!);
        }
        if (s.phase === 'game-over') return;
        s = nextHand(s).state;
      }
    };
    expect(() => playOn(s)).toThrow(IllegalAction);
    finish();
    for (const wind of [1, 2, 3, 0]) {
      const before = JSON.stringify(s);
      const next = playOn(s);
      expect(JSON.stringify(s)).toBe(before);
      expect(next.events.some((e) => e.type === 'rolled')).toBe(false);
      expect(next.state).toMatchObject({ prevailingWind: wind, dealer: first, dealPasses: 0, handNumber: s.handNumber + 1 });
      expect(next.state.version).toBeGreaterThan(s.version);
      const total = (x: GameState) => x.players.reduce((n, p) => n + p.points, 0);
      expect(total(next.state)).toBe(total(s));
      s = next.state;
      finish();
      expect(s).toMatchObject({ phase: 'game-over', prevailingWind: wind });
    }
  });
  it('says who deals last, from the result before it until the game ends', () => {
    const last = (winner: Seat | null, extra: Partial<GameState>) => lastDealer(ended(winner, { dealer: 2, ...extra }));
    expect(last(0, { dealPasses: 2 })).toBe(3);
    expect(last(2, { dealPasses: 2 })).toBeNull();
    expect(last(null, { dealPasses: 3 })).toBe(2);
    expect(last(2, { dealPasses: 3 })).toBe(2);
    expect(last(0, { dealPasses: 1 })).toBeNull();
    expect(last(0, { dealPasses: 2, rules: { ...DEFAULT_RULES, winds: 4 } })).toBeNull();
    expect(last(0, { dealPasses: 2, prevailingWind: 1, finalWind: 1 })).toBe(3);
    expect(last(0, { dealPasses: 3, phase: 'game-over' })).toBeNull();
    expect(lastDealer(nextHand(ended(0, { dealer: 2, dealPasses: 2 })).state)).toBe(3);
  });
});

describe('safety', () => {
  const dealtBySeat0 = () => Array.from({ length: 50 }, (_, i) => createGame({}, testSeed(i)).state).find((s) => s.dealer === 0 && !s.result)!;
  it('rejects illegal actions and leaves the state untouched', () => {
    const s = dealtBySeat0();
    const before = JSON.stringify(s);
    expect(() => apply(s, 1, { type: 'discard', tile: s.players[1].hand[0] })).toThrow(IllegalAction);
    expect(() => apply(s, 0, { type: 'discard', tile: s.players[1].hand[0] })).toThrow(IllegalAction);
    expect(() => apply(s, 0, { type: 'chi' } as unknown as Action)).toThrow(IllegalAction);
    expect(() => apply(s, 0, null as unknown as Action)).toThrow();
    apply(s, 0, { type: 'discard', tile: s.players[0].hand[0] });
    expect(JSON.stringify(s)).toBe(before);
  });
  it('a view does not change when hidden tiles change', () => {
    // Seats 1 and 2 must hold the same number of tiles, so neither may deal.
    const s = dealtBySeat0();
    const other = structuredClone(s);
    const swap = other.players[1].hand;
    other.players[1].hand = other.players[2].hand;
    other.players[2].hand = swap;
    other.wall.reverse();
    other.seed = testSeed(999);
    expect(viewFor(other, 0)).toEqual(viewFor(s, 0));
    expect(JSON.stringify(viewFor(s, 0))).not.toContain(s.seed);
  });
  it('opens every hand only when the hand is over and everyone may see it', () => {
    const s = dealtBySeat0();
    const kong = { type: 'kong' as const, kind: 5, tiles: [20, 21, 22, 23], concealed: true, from: null };
    s.players[2].melds.push(kong);
    expect(viewFor(s, 0, true)).toEqual(viewFor(s, 0));
    for (const phase of ['hand-over', 'game-over'] as const) {
      const over: GameState = { ...s, phase, result: { type: 'draw' } };
      expect(viewFor(over, 0).seats.map((p) => p.hand !== null)).toEqual([true, false, false, false]);
      expect(viewFor(over, 0).seats[2].melds[0].tiles).toEqual([]);
      const { seats } = viewFor(over, 0, true);
      expect(seats.map((p) => p.hand)).toEqual(s.players.map((p) => p.hand));
      expect(seats[2].melds).toEqual([kong]);
      expect(JSON.stringify(viewFor(over, 0, true))).not.toContain(s.seed);
    }
  });
  it('timeouts discard the drawn tile or pass', () => {
    const s = dealtBySeat0();
    expect(timeoutAction(s, 0)).toEqual({ type: 'discard', tile: s.drawn });
    expect(timeoutAction(s, 1)).toBeNull();
  });
  it('rejects bad rules and weak seeds', () => {
    expect(() => createGame({ minTai: 0 }, testSeed(1))).toThrow();
    expect(() => createGame({ minTai: 5, taiLimit: 3 }, testSeed(1))).toThrow();
    expect(() => createGame({}, 'hello')).toThrow();
  });
});
