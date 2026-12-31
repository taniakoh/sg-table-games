import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES, scoreWin, type HouseRules } from '@sg-table-games/mahjong';
import { EXAMPLES, LIMIT_HANDS, TOPICS } from '../src/Guide.js';

const text = (name: string, rules: Partial<HouseRules> = {}) =>
  renderToStaticMarkup(createElement(TOPICS.find((t) => t.name === name)!.Body, {
    settings: { rules: { ...DEFAULT_RULES, ...rules }, turn: 20_000, claim: 15_000, bots: 'hard' },
  })).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

const score = (sets: number[][]) => {
  const counts = new Array<number>(34).fill(0);
  for (const k of sets.flat()) counts[k]++;
  expect(Math.max(...counts)).toBeLessThanOrEqual(4);
  return scoreWin({
    counts, melds: [], bonus: [], winning: sets.at(-1)!.at(-1)!, selfDraw: false, seatWind: 1, prevailingWind: 0,
  }, { ...DEFAULT_RULES, taiLimit: 10 });
};

describe('examples', () => {
  it.each(Object.entries(EXAMPLES))('%s is worth the tai it claims', (_, { sets, tai }) => {
    expect(score(sets)?.tai).toBe(tai);
  });

  const names: Record<keyof typeof LIMIT_HANDS, string> = {
    bigDragons: 'Big three dragons', bigWinds: 'Big four winds', allHonours: 'All honours', pureTerminals: 'Pure terminals',
    pureGreen: 'Pure green', concealedTriplets: 'Four concealed triplets', nineGates: 'Nine gates', thirteenWonders: 'Thirteen wonders',
  };
  it.each(Object.entries(LIMIT_HANDS))('%s is that limit hand', (key, sets) => {
    expect(score(sets)?.lines).toEqual([{ name: names[key as keyof typeof names], tai: 10 }]);
  });
});

it('a wind pong is worth 2 when it is both the seat and the prevailing wind', () => {
  const hand = [27, 27, 27, 0, 1, 2, 12, 13, 14, 20, 21, 22, 17, 17];
  const counts = new Array<number>(34).fill(0);
  for (const k of hand) counts[k]++;
  const tai = (seatWind: number) => scoreWin({ counts, melds: [], bonus: [], winning: 17, selfDraw: false, seatWind, prevailingWind: 0 }, DEFAULT_RULES)?.tai;
  expect([tai(0), tai(1)]).toEqual([2, 1]);
});

describe('the table’s settings', () => {
  it('shows the payments of the spec, for the tai this table allows', () => {
    const on = text('Paying');
    expect(on).toContain('1 40 20 each 2 80 40 each 3 160 80 each 4 320 160 each 5 640 320 each');
    const off = text('Paying', { shooterPaysAll: false, minTai: 3 });
    expect(off).toContain('Zimo, all three pay 3 80 40 each 80 each 4 160 80 each 160 each 5 320 160 each 320 each');
    expect(text('Paying', { taiLimit: 10 })).toContain('10 20,480 10,240 each');
  });

  it('says how well the bots play', () => {
    expect(text('House rules')).toContain('Bots Hard How well bots play');
  });

  it('follows the other house rules', () => {
    expect(text('Goal', { minTai: 3 })).toContain('at least 3 tai');
    expect(text('Tai', { taiLimit: 8 })).toContain('8 is the maximum');
    expect(text('Cheat sheet', { minTai: 2, taiLimit: 8 })).toContain('at least 2 tai to hu, and 8 is the maximum');
    expect(text('Cheat sheet')).not.toContain('门清');
    expect(text('Cheat sheet', { concealedHandTai: 1 })).toContain('门清');
    expect(text('Tai')).toContain('门清 Off');
    expect(text('Tai', { concealedHandTai: 1 })).toContain('门清 1');
    expect(text('Paying', { instantPayouts: false })).toContain('instant payouts are off');
    expect(text('Turns', { winds: 4 })).toContain('4 rounds');
  });
});

it('opens on the cheat sheet', () => expect(TOPICS[0].name).toBe('Cheat sheet'));

it('uses Singapore terms and plain words', () => {
  for (const { name } of TOPICS) expect(text(name)).not.toMatch(/kong|self-draw|discarder|\bdots\b|flush|claim|prevailing|seat wind|seat flower|replacement|robb/i);
});
