import { describe, expect, it } from 'vitest';
import { kindOf, nextHand, viewFor, type PlayerView } from '@sg-table-games/mahjong';
import { found } from '../src/changes.js';
import { clearOf, gainNames, gainNews, gainsOf } from '../src/Gains.js';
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
    expect(clearOf(box(0, 300), [], 400)).toBe(0);
    expect(clearOf(box(0, 300), [box(120, 300), box(0, 200)], 400)).toBe(0);
  });

  it('stack upwards on your side and downwards on the far side', () => {
    expect(clearOf(box(0, 300), [box(50, 290)], 400)).toBe(-50);
    expect(clearOf(box(0, 300), [box(50, 250), box(50, 290)], 400)).toBe(-90);
    expect(clearOf(box(0, 80), [box(50, 80), box(20, 120)], 400)).toBe(80);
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

  it('are old news to someone who joins or comes back', () => {
    const { was, now } = SEEDS.flatMap((s) => [...hand(s)]).find(({ was, now }) => !now.result && paid(was, now))!;
    expect(gainsOf(screen().see(now))).toEqual([]);
    const s = screen();
    s.see(was);
    s.drop();
    expect(gainsOf(s.see(now))).toEqual([]);
  });
});
