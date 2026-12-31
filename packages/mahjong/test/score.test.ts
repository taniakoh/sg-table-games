import { describe, expect, it } from 'vitest';
import { winPayments } from '../src/index.js';
import { bonusLines, bonusPayouts, splits } from '../src/score.js';
import { shanten } from '../src/distance.js';
import { chachaBlock } from '../src/random.js';
import { counts, kind, kinds, meld, score } from './helpers.js';

const CAT = 42, RAT = 43, ROOSTER = 44, CENTIPEDE = 45;
const flower = (n: number) => 33 + n;
const season = (n: number) => 37 + n;

describe('test cases from the spec', () => {
  it('half flush with a red dragon pong on a discard: 3 tai, discarder pays 160', () => {
    const s = score('123d 456d 789d RRR 55d', '9d')!;
    expect(s.tai).toBe(3);
    expect(winPayments(1, 0, s.tai, true)).toEqual([-160, 160, 0, 0]);
  });
  it('ping hu self-drawn: 4 tai, each pays 160, winner gets 480', () => {
    const s = score('123d 456b 678c 345c 99b', '8c', { selfDraw: true })!;
    expect(s.tai).toBe(4);
    expect(winPayments(1, null, s.tai, true)).toEqual([-160, 480, -160, -160]);
  });
  it('lesser ping hu with the cat on a discard: 2 tai, discarder pays 80', () => {
    const s = score('123d 456b 678c 345c 99b', '8c', { bonus: [CAT] })!;
    expect(s.tai).toBe(2);
    expect(winPayments(1, 0, s.tai, true)).toEqual([-80, 80, 0, 0]);
  });
  it('full flush, all triplets: capped at 5, discarder pays 640', () => {
    const s = score('111d 333d 555d 777d 99d', '7d', { melds: [] })!;
    expect(s.lines.reduce((n, l) => n + l.tai, 0)).toBe(6);
    expect(s.tai).toBe(5);
    expect(winPayments(1, 0, s.tai, true)).toEqual([-640, 640, 0, 0]);
  });
  it('mixed sets and a flower that does not match the seat: 0 tai', () => {
    expect(score('123d 456b 777c 345c 99b', '7c', { bonus: [flower(4)] })!.tai).toBe(0);
  });
});

describe('win payouts', () => {
  it.each([[1, 40, 20, 10, 20], [2, 80, 40, 20, 40], [3, 160, 80, 40, 80], [4, 320, 160, 80, 160], [5, 640, 320, 160, 320]])(
    '%i tai matches the spec table', (tai, shooter, off, others, self) => {
      expect(winPayments(0, 2, tai, true)).toEqual([shooter, 0, -shooter, 0]);
      expect(winPayments(0, 2, tai, false)).toEqual([off + 2 * others, -others, -off, -others]);
      expect(winPayments(0, null, tai, true)).toEqual([3 * self, -self, -self, -self]);
    });
});

describe('tai values', () => {
  const tai = (...a: Parameters<typeof score>) => score(...a)?.tai;
  it('winds', () => {
    expect(tai('SSS 123d 456b 789c 22c', '3d')).toBe(1);
    expect(tai('EEE 123d 456b 789c 22c', '3d')).toBe(1);
    expect(tai('WWW 123d 456b 789c 22c', '3d')).toBe(0);
    expect(tai('EEE 123d 456b 789c 22c', '3d', { seatWind: 0 })).toBe(2);
  });
  it('all triplets with a claimed set', () => {
    expect(tai('111d 222b 333c 55d', '3c', { melds: [meld('pong', '7c')] })).toBe(2);
  });
  it('full flush of sequences is 4, plus ping hu when it qualifies', () => {
    expect(tai('123d 456d 777d 789d 22d', '7d')).toBe(4);
    expect(tai('123d 345d 678d 789d 22d', '6d', {}, { taiLimit: 10 })).toBe(8);
  });
  it('small three dragons is 3 in total', () => {
    expect(tai('RRR GGG HH 123d 456b', '4b')).toBe(3);
  });
  it('small four winds is 4 in total, plus the half flush it always brings', () => {
    expect(tai('EEE SSS WWW NN 123d', '3d', {}, { taiLimit: 10 })).toBe(6);
  });
  it('mixed terminals is 4 in total', () => {
    expect(tai('111d 999b 111c WW', '1c', { melds: [meld('pong', '9c')] })).toBe(4);
  });
  it('concealed hand bonus is off by default', () => {
    expect(tai('RRR 123d 456b 789c 22c', '3d')).toBe(1);
    expect(tai('RRR 123d 456b 789c 22c', '3d', {}, { concealedHandTai: 1 })).toBe(2);
    expect(tai('123d 456b 789c 22c', '3d', { melds: [meld('pong', 'R')] }, { concealedHandTai: 1 })).toBe(1);
  });
  it('situational wins add 1 each', () => {
    expect(tai('RRR 123d 456b 789c 22c', '3d', { replacement: true, lastTile: true, selfDraw: true })).toBe(3);
    expect(tai('RRR 123d 456b 789c 22c', '3d', { robbedKong: true })).toBe(2);
  });
  it('bonus tiles', () => {
    const base = '777c 123d 456b 345c 99b';
    expect(tai(base, '7c', { bonus: [flower(2), season(2)] })).toBe(2);
    expect(tai(base, '7c', { bonus: [1, 2, 3, 4].map(flower) })).toBe(2);
    expect(tai(base, '7c', { bonus: [CAT, RAT, ROOSTER, CENTIPEDE] })).toBe(5);
  });
});

describe('ping hu', () => {
  const name = (...a: Parameters<typeof score>) => score(...a)!.lines[0]?.name;
  it('needs a two-sided wait', () => {
    expect(name('123d 456b 678c 345c 99b', '3d')).toBeUndefined(); // edge wait 1-2
    expect(name('123d 456b 678c 345c 99b', '1d')).toBe('Ping hu (平胡)');
    expect(name('123d 456b 678c 345c 99b', '5b')).toBeUndefined(); // middle wait
    expect(name('123d 456b 678c 345c 99b', '9b')).toBeUndefined(); // pair wait
    expect(name('123d 456b 789c 345c 99b', '7c')).toBeUndefined(); // edge wait 8-9
  });
  it('rejects a pair that is worth tai but allows other winds', () => {
    expect(name('123d 456b 678c 345c RR', '8c')).toBeUndefined();
    expect(name('123d 456b 678c 345c EE', '8c')).toBeUndefined();
    expect(name('123d 456b 678c 345c SS', '8c')).toBeUndefined();
    expect(name('123d 456b 678c 345c WW', '8c')).toBe('Ping hu (平胡)');
  });
  it('is allowed with claimed sequences, and only sequences', () => {
    expect(name('456b 678c 345c 99b', '8c', { melds: [meld('chi', '1d')] })).toBe('Ping hu (平胡)');
    expect(name('456b 678c 345c 99b', '8c', { melds: [meld('pong', '1d')] })).toBeUndefined();
  });
  it('picks the best reading of an ambiguous hand', () => {
    // 111222333 can be three triplets or three sequences
    expect(score('111222333d 456b 99c', '4b')!.lines[0].name).toBe('Ping hu (平胡)');
  });
});

describe('limit hands', () => {
  const name = (...a: Parameters<typeof score>) => { const s = score(...a)!; expect(s.tai).toBe(5); return s.lines[0].name; };
  it.each([
    ['Thirteen wonders', '19d 19b 19c ESWNRGHH', 'H'],
    ['Nine gates', '1112345678999d 5d', '5d'],
    ['Big three dragons', 'RRR GGG HHH 123d 55b', '3d'],
    ['Big four winds', 'EEE SSS WWW NNN 55b', 'N'],
    ['All honours', 'EEE SSS RRR GGG WW', 'G'],
    ['Pure terminals', '111d 999d 111b 999b 11c', '9b'],
    ['Pure green', '234b 234b 666b 888b GG', '8b'],
  ])('%s', (expected, hand, win) => expect(name(hand, win)).toBe(expected));
  it('four concealed triplets needs a self-draw or a pair wait', () => {
    const h = '111d 333b 555c 777d 99b';
    expect(name(h, '7d', { selfDraw: true })).toBe('Four concealed triplets');
    expect(name(h, '9b')).toBe('Four concealed triplets');
    expect(score(h, '7d')!.lines[0].name).toBe('Pong pong hu (碰碰胡)');
  });
});

describe('what a result shows', () => {
  const k = (text: string) => text.split(' ').map((set) => kinds(set));
  it('splits the hand the way it was scored, with the pair last', () => {
    expect(score('99b 777c 123d HHH 345b', '3d')!.sets).toEqual(k('123d 345b 777c HHH 99b'));
    // Three sequences here, because ping hu is worth more than three pongs
    expect(score('111222333d 456b 99c', '4b')!.sets).toEqual(k('123d 123d 123d 456b 99c'));
  });
  it('splits limit hands too, but not one that has no sets', () => {
    expect(score('RRR GGG HHH 123d 55b', '3d')!.sets).toEqual(k('123d RRR GGG HHH 55b'));
    expect(score('123d 456b 777c 345c 99b', '3d', { heavenly: true })!.sets).toHaveLength(5);
    expect(score('19d 19b 19c ESWNRGHH', 'H')!.sets).toBeUndefined();
  });
  it('says which tiles earned a line, but not for the whole hand', () => {
    const lines = score('HHH EEE 222d 555d 99d', '5d', { bonus: [ROOSTER, flower(1), CAT] })!.lines;
    expect(lines.map((l) => [l.name, l.kinds])).toEqual([
      ['Bai Ban', [kind('H')]], ['Round wind (East)', [kind('E')]], ['Pong pong hu (碰碰胡)', undefined],
      ['Mixed suit (混一色)', undefined], ['Animals x2', [ROOSTER, CAT]],
    ]);
  });
});

describe('names players read', () => {
  it('calls a flower or season that matches your seat your own flower', () => {
    expect(bonusLines([season(3)], 2)).toEqual([{ name: 'Own flower', tai: 1, kinds: [season(3)] }]);
    expect(bonusLines([flower(3), season(3)], 2)).toEqual([{ name: 'Own flowers x2', tai: 2, kinds: [flower(3), season(3)] }]);
    expect(bonusLines([flower(3), season(3)], 1)).toEqual([]);
  });
  it('says which wind counted', () => {
    const names = score('EEE SSS 123d 456b 99c', '9c')!.lines.map((l) => l.name);
    expect(names).toEqual(['Own wind (South)', 'Round wind (East)']);
  });
});

describe('instant payouts', () => {
  it('pays 20 for a pair, 40 if both were in the opening hand', () => {
    expect(bonusPayouts([CAT, RAT], RAT, 0, [])).toEqual([{ reason: 'Cat and rat', each: 20 }]);
    expect(bonusPayouts([CAT, RAT], RAT, 0, [CAT])).toEqual([{ reason: 'Cat and rat', each: 20 }]);
    expect(bonusPayouts([CAT, RAT], RAT, 0, [CAT, RAT])).toEqual([{ reason: 'Cat and rat', each: 40 }]);
    expect(bonusPayouts([CAT, ROOSTER], ROOSTER, 0, [])).toEqual([]);
    expect(bonusPayouts([flower(3), season(3)], season(3), 2, [])).toEqual([{ reason: 'Both own flowers', each: 20 }]);
    expect(bonusPayouts([flower(3), season(3)], season(3), 1, [])).toEqual([]);
  });
  it('the fourth animal pays its pair and the full set', () => {
    expect(bonusPayouts([CAT, RAT, ROOSTER, CENTIPEDE], CENTIPEDE, 0, []).map((p) => p.each)).toEqual([20, 40]);
  });
});

it('win detection agrees with the separate shanten calculation on 20,000 hands', () => {
  let x = 12345;
  const rnd = (n: number) => { x = (Math.imul(x, 1103515245) + 12345) >>> 0; return (x >>> 8) % n; };
  let wins = 0;
  for (let i = 0; i < 20000; i++) {
    const c = new Array(34).fill(0);
    const add = (k: number, n = 1) => { c[k] += n; };
    for (let s = 0; s < 4; s++) {
      if (rnd(2)) add(rnd(34), 3);
      else { const k = rnd(3) * 9 + rnd(7); add(k); add(k + 1); add(k + 2); }
    }
    add(rnd(34), 2);
    if (rnd(2)) { const from = c.findIndex((n) => n > 0); c[from]--; c[rnd(34)]++; }
    if (c.some((n) => n > 4)) continue;
    const win = splits(c).length > 0;
    if (win) wins++;
    expect(win).toBe(shanten(c, 4) === -1);
  }
  expect(wins).toBeGreaterThan(3000);
}, 120_000);

it('shuffle cipher matches the RFC 8439 test vector', () => {
  const key = new Uint32Array(Array.from({ length: 8 }, (_, i) => (i * 4) | ((i * 4 + 1) << 8) | ((i * 4 + 2) << 16) | ((i * 4 + 3) << 24)));
  const out = chachaBlock(key, 1, [0x09000000, 0x4a000000, 0]);
  expect([...out.slice(0, 4)]).toEqual([0xe4e7f110, 0x15593bd1, 0x1fdd0f50, 0xc47120a3]);
});

it('returns null for tiles that are not a hand', () => {
  expect(score('123d 456b 789c 12c RR G', 'G')).toBeNull();
  expect(counts('123d')[kind('1d')]).toBe(1);
});
