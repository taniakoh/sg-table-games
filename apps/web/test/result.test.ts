import { describe, expect, it } from 'vitest';
import { winPayments } from '@sg-table-games/mahjong';
import { bills } from '../src/HandResult.js';

describe('who pays on the bill', () => {
  const name = (s: number) => `P${s}`;
  const lines = (payments: number[], you: 0 | 1 | null) => bills(payments, you, name).map((b) => `${b.who} ${b.each}${b.yours ? '!' : ''}`);
  it('names the shooter who pays for all', () => {
    expect(lines(winPayments(3, 0, 4, true), 1)).toEqual(['P0 pays 320']);
    expect(lines(winPayments(3, 0, 4, true), 0)).toEqual(['You pay 320!']);
  });
  it('puts a zimo on one line', () => {
    expect(lines(winPayments(3, null, 4, true), 0)).toEqual(['Everyone pays 160!']);
    expect(lines(winPayments(0, null, 4, true), 0)).toEqual(['Everyone pays 160']);
  });
  it('puts the shooter first when the others pay too', () => {
    expect(lines(winPayments(3, 0, 4, false), 1)).toEqual(['P0 pays 160', 'The others pay 80!']);
  });
});
