import { describe, expect, it } from 'vitest';
import { GAIN_AT, PAY_AT, pointsAt } from '../src/points.js';

describe('paying out a win', () => {
  it('starts from the points before the win and ends on the real ones', () => {
    for (const change of [-64, 0, 64]) {
      expect(pointsAt(1000, change, 0)).toBe(1000 - change);
      expect(pointsAt(1000, change, Infinity)).toBe(1000);
    }
  });
  it('takes from the payer before the winner gets anything', () => {
    const between = (PAY_AT + GAIN_AT) / 2;
    expect(pointsAt(936, -64, between)).toBeLessThan(1000);
    expect(pointsAt(1064, 64, between)).toBe(1000);
  });
  it('only ever moves towards the final points', () => {
    const shown = Array.from({ length: 60 }, (_, i) => pointsAt(1064, 64, i * 30));
    expect(shown).toEqual([...shown].sort((a, b) => a - b));
  });
});
