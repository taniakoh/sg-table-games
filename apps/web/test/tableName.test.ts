import { describe, expect, it } from 'vitest';
import { ORDERS, tableName } from '../src/tableName.js';

describe('tableName', () => {
  it('gives a table the same name every time', () => {
    expect(tableName('i-1234-gc-5678')).toBe(tableName('i-1234-gc-5678'));
  });

  it('uses every name', () => {
    expect(new Set(Array.from({ length: 500 }, (_, i) => tableName(`i-${i}-gc-5678`))).size).toBe(ORDERS.length);
  });
});
