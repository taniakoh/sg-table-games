import { describe, expect, it } from 'vitest';
import { kindOf, nextHand, viewFor, type PlayerView } from '@sg-table-games/mahjong';
import { found } from '../src/changes.js';
import { clearOf, gainNames, gainNews, gainsOf, onTheWay, weightOf } from '../src/Gains.js';
import { capsOf, stepsOf } from '../src/Payout.js';
import { rolled } from '../src/Score.js';
import { between, hand, screen } from './watch.js';

const SEEDS = [7, 9, 32, 46];
const worth = (v: PlayerView, seat: number) => v.seats[seat].tai.reduce((n, l) => n + l.tai, 0);

describe('tai as it is earned', () => {
  it('adds up to what every player has on the table, in real hands from all four seats', () => {
    let seen = 0;
    for (const { was, now } of SEEDS.flatMap((s) => [...hand(s)])) {
      if (now.result) { expect(gainsOf(between(was, now))).toEqual([]); continue; }
      const gains = gainsOf(between(was, now)).filter((g) => g.type === 'tai');
      for (const { seat } of now.seats) {
        const mine = gains.filter((g) => g.seat === seat);
        expect(mine.reduce((n, g) => n + g.tai, 0)).toBe(worth(now, seat) - worth(was, seat));
        for (const { at } of mine) {
          if ('tile' in at) expect(now.seats[seat].bonus).toContain(at.tile);
          else expect(now.seats[seat].melds[at.meld].type).not.toBe('chi');
          seen++;
        }
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  const { now: base } = [...hand(7)][5];
  const with0 = (over: object): PlayerView => ({ ...base, seats: base.seats.map((s, i) => (i ? s : { ...s, bonus: [], melds: [], tai: [], ...over })) });
  const cat = 144, rat = 145;

  it('counts a second animal as one more, at that animal', () => {
    const one = with0({ bonus: [cat], tai: [{ name: 'Animal', tai: 1, kinds: [kindOf(cat)] }] });
    const two = with0({ bonus: [cat, rat], tai: [{ name: 'Animals x2', tai: 2, kinds: [kindOf(cat), kindOf(rat)] }] });
    expect(gainsOf(between(one, two))).toEqual([{ type: 'tai', seat: 0, names: ['Animal'], tai: 1, at: { tile: rat } }]);
  });

  it('says a wind that counts twice in one go', () => {
    const east = { type: 'pong', kind: 27, tiles: [108, 109, 110], concealed: false, from: 1 };
    const tai = [{ name: 'Own wind (East)', tai: 1, kinds: [27] }, { name: 'Round wind (East)', tai: 1, kinds: [27] }];
    const changes = between(with0({}), with0({ melds: [east], tai }));
    expect(gainsOf(changes)).toEqual([{ type: 'tai', seat: 0, names: ['Own wind (East)', 'Round wind (East)'], tai: 2, at: { meld: 0 } }]);
    expect(gainNews(changes, 0)).toBe('Own wind and round wind, 2 tai.');
    expect(gainNews(changes, 1)).toBe('');
  });

  it('keeps the capitals of a dragon', () => expect(gainNames(['Animal', 'Hong Zhong'])).toBe('Animal and Hong Zhong'));
});

describe('words close together', () => {
  const box = (left: number, top: number) => ({ left, right: left + 100, top, bottom: top + 40 });

  it('stay where they are if nothing is in the way', () => {
    expect(clearOf(box(0, 300), [], 400, 330)).toBe(0);
    expect(clearOf(box(0, 300), [box(120, 300), box(0, 200)], 400, 330)).toBe(0);
  });

  it('stack upwards on your side and downwards on the far side', () => {
    expect(clearOf(box(0, 300), [box(50, 290)], 400, 330)).toBe(-50);
    expect(clearOf(box(0, 300), [box(50, 250), box(50, 290)], 400, 330)).toBe(-90);
    expect(clearOf(box(0, 80), [box(50, 80), box(20, 120)], 400, 330)).toBe(80);
  });

  it('go up instead of down onto your hand, even on a screen so low that they start above the middle', () => {
    const words = { left: 60, right: 160, top: 112, bottom: 162 };
    expect(clearOf(words, [{ left: 10, right: 200, top: 77, bottom: 182 }], 280, 210)).toBe(-85);
    // Somebody else's payout further up leaves room below it.
    expect(clearOf(words, [{ left: 10, right: 200, top: 50, bottom: 120 }], 280, 210)).toBe(8);
  });
});

describe('points that move at once', () => {
  const paid = (was: PlayerView | null, now: PlayerView) => found(between(was, now), 'paid')?.changes;

  it('are what a gang pays, from everyone to whoever made it', () => {
    let gangs = 0;
    for (const { was, now } of SEEDS.flatMap((s) => [...hand(s)])) {
      const changes = paid(was, now);
      if (now.result) { expect(changes).toBeUndefined(); continue; }
      expect(changes ?? [0, 0, 0, 0]).toEqual(now.seats.map((s, i) => s.points - was.seats[i].points));
      const call = found(between(was, now), 'called')?.call;
      if (call?.type !== 'gang') continue;
      expect(changes![call.seat]).toBeGreaterThanOrEqual(60);
      gangs++;
    }
    expect(gangs).toBeGreaterThan(0);
  });

  it('are also shown for the tiles that were dealt, in a first hand and a later one', () => {
    const last = [...hand(7)].at(-1)!;
    const next = viewFor(nextHand(last.after).state, last.now.you);
    const bump = (v: PlayerView): PlayerView => ({ ...v, seats: v.seats.map((s, i) => ({ ...s, points: s.points + (i === 1 ? 60 : -20) })) });
    const before = paid(last.now, next) ?? [0, 0, 0, 0];
    expect(paid(last.now, bump(next))).toEqual(before.map((n, i) => n + (i === 1 ? 60 : -20)));
    const first = viewFor([...hand(7)][0].before, 0);
    expect(paid(null, bump({ ...first, seats: first.seats.map((s) => ({ ...s, points: 1000 })) }))).toEqual([-20, 60, -20, -20]);
  });

  it('go to the one who earned them, and to nobody in particular if several did', () => {
    const first = viewFor([...hand(7)][0].before, 0);
    const moved = (by: number[]) => gainsOf(between(null, { ...first, seats: first.seats.map((s, i) => ({ ...s, points: 1000 + by[i] })) })).flatMap((g) => (g.type === 'points' ? [[g.seat, g.to]] : []));
    expect(moved([-20, 60, -20, -20])).toEqual([[0, 1], [1, undefined], [2, 1], [3, 1]]);
    expect(moved([40, 40, -40, -40])).toEqual([[0, undefined], [1, undefined], [2, undefined], [3, undefined]]);
  });

  it('stay off the totals until they land', () => {
    let seen = 0;
    for (const { was, now } of SEEDS.flatMap((s) => [...hand(s)])) {
      const gains = gainsOf(between(was, now));
      if (now.result || !gains.length) continue;
      for (const s of now.seats) {
        const { points, tai } = onTheWay(gains, s.seat);
        expect(s.points - points).toBe(was.seats[s.seat].points);
        expect(worth(now, s.seat) - tai).toBe(worth(was, s.seat));
      }
      seen++;
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('count up one hit for each player who pays, in the order they sit after whoever earned them', () => {
    const first = viewFor([...hand(7)][0].before, 0);
    const steps = (by: number[]) => stepsOf(gainsOf(between(null, { ...first, seats: first.seats.map((s, i) => ({ ...s, points: 1000 + by[i] })) })).filter((g) => g.type === 'points'))
      .map(({ gain, steps }) => [gain.seat, steps.map((s) => [s.from?.seat, s.total])]);
    expect(steps([-20, 60, -20, -20])).toEqual([[1, [[2, 20], [3, 40], [0, 60]]]]);
    expect(steps([-60, 0, 60, 0])).toEqual([[2, [[0, 60]]]]);
    expect(steps([40, 40, -40, -40])).toEqual([[0, [[undefined, 40]]], [1, [[undefined, 40]]]]);
  });

  it('are thrown as a cap for every ten, but never none and never a heap', () => expect([-5, -20, -40, -320].map(capsOf)).toEqual([1, 2, 4, 4]));

  it('land harder the more there are, up to a limit', () => {
    expect(weightOf(60)).toBe(1);
    expect(weightOf(120)).toBeGreaterThan(1);
    expect(weightOf(1000)).toBe(1.6);
  });

  it('roll from the old total to the new one, and never past it', () => {
    expect([rolled(1000, 1120, 0), rolled(1000, 1120, 9999), rolled(20, -20, 9999)]).toEqual([1000, 1120, -20]);
    const shown = Array.from({ length: 30 }, (_, i) => rolled(1000, 960, i * 20));
    expect(shown).toEqual([...shown].sort((a, b) => b - a));
  });

  it('are old news to someone who joins or comes back', () => {
    const { was, now } = SEEDS.flatMap((s) => [...hand(s)]).find(({ was, now }) => !now.result && paid(was, now))!;
    expect(gainsOf(screen().see(now))).toEqual([]);
    const s = screen();
    s.see(was);
    s.drop();
    expect(gainsOf(s.see(now))).toEqual([]);
  });
});
