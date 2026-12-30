import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES, scoreWin, type HouseRules } from '@sg-table-games/mahjong';
import { EXAMPLES, TOPICS } from '../src/Guide.js';

const text = (name: string, rules: Partial<HouseRules> = {}) =>
  renderToStaticMarkup(createElement(TOPICS.find((t) => t.name === name)!.Body, {
    settings: { rules: { ...DEFAULT_RULES, ...rules }, turn: 20_000, claim: 8_000 },
  })).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('examples', () => {
  it.each(Object.entries(EXAMPLES))('%s is worth the tai it claims', (_, { sets, tai }) => {
    const counts = new Array<number>(34).fill(0);
    for (const k of sets.flat()) counts[k]++;
    expect(Math.max(...counts)).toBeLessThanOrEqual(4);
    const score = scoreWin({
      counts, melds: [], bonus: [], winning: sets.at(-1)!.at(-1)!, selfDraw: false, seatWind: 1, prevailingWind: 0,
    }, { ...DEFAULT_RULES, taiLimit: 10 });
    expect(score?.tai).toBe(tai);
  });
});

describe('the table’s settings', () => {
  it('shows the payments of the spec, for the tai this table allows', () => {
    const on = text('Paying');
    expect(on).toContain('1 4 2 each 2 8 4 each 3 16 8 each 4 32 16 each 5 64 32 each');
    const off = text('Paying', { shooterPaysAll: false, minTai: 3 });
    expect(off).toContain('Zimo, all three pay 3 8 4 each 8 each 4 16 8 each 16 each 5 32 16 each 32 each');
    expect(text('Paying', { taiLimit: 10 })).toContain('10 2,048 1,024 each');
  });

  it('follows the other house rules', () => {
    expect(text('Goal', { minTai: 3 })).toContain('at least 3 tai');
    expect(text('Tai', { taiLimit: 8 })).toContain('anything over 8 counts as 8');
    expect(text('Tai')).toContain('门清 Off');
    expect(text('Tai', { concealedHandTai: 1 })).toContain('门清 1');
    expect(text('Paying', { instantPayouts: false })).toContain('instant payouts are off');
    expect(text('Turns', { winds: 4 })).toContain('4 rounds');
  });
});

it('uses Singapore terms', () => {
  for (const { name } of TOPICS) expect(text(name)).not.toMatch(/kong|self-draw|discarder|\bdots\b|flush/i);
});
