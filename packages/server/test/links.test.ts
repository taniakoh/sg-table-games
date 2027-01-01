import { describe, expect, it } from 'vitest';
import { secure } from '../src/chance.js';
import { addressOf, freeCode, freeName, isLinkTable, newCode, newTableId, readCode, readName } from '../src/links.js';

describe('links and codes', () => {
  it('makes IDs nobody can guess, in the form the server accepts', () => {
    const ids = Array.from({ length: 200 }, newTableId);
    for (const id of ids) {
      expect(id).toMatch(/^web-[A-Za-z0-9_-]{22}$/);
      expect(isLinkTable(id)).toBe(true);
    }
    expect(new Set(ids).size).toBe(200);
    for (const id of ['i-1-gc-2-3', 'main', 'WEB-x', 'xweb-']) expect(isLinkTable(id)).toBe(false);
  });

  it('makes codes that cannot spell a word or be misread', () => {
    const codes = Array.from({ length: 2_000 }, () => newCode(secure));
    for (const code of codes) expect(code).toMatch(/^[^AEIOUYL01258\W_a-z]{6}$/);
    // Every letter it may use turns up.
    expect(new Set(codes.join('')).size).toBe(24);
    for (const code of codes) expect(readCode(code)).toBe(code);
  });

  it('draws another code when one is taken, but not for ever', async () => {
    const taken = ['BBBBBB', 'CCCCCC'];
    const drawn = [...taken, 'DDDDDD', 'FFFFFF'];
    expect(await freeCode(async (code) => !taken.includes(code), () => drawn.shift()!)).toBe('DDDDDD');
    expect(drawn).toEqual(['FFFFFF']);
    expect(await freeCode(async () => false, () => 'BBBBBB')).toBeNull();
  });

  it('reads a code however it is typed', () => {
    for (const typed of ['K7M4PX', 'k7m4px', 'K7M-4PX', ' k7m 4px ', 'k7m–4px', 'k-7-m-4-p-x\n']) expect(readCode(typed), typed).toBe('K7M4PX');
    for (const typed of ['', 'K7M4P', 'K7M4PXX', 'K7M4P0', 'K7M4PA', 'K7M_4PX', 'K7M4PX' + ' '.repeat(99), 5, null, undefined, ['K7M4PX'], {}]) {
      expect(readCode(typed), String(typed)).toBeNull();
    }
  });
});

describe('names', () => {
  it('takes out what cannot be seen, and keeps any language', () => {
    expect(readName('  Mei  ')).toBe('Mei');
    expect(readName('Ah\t\n Huat')).toBe('Ah Huat');
    expect(readName('M\u200be\u202ei\u0000\u3164')).toBe('Mei');
    expect(readName('陈大文 🀄')).toBe('陈大文 🀄');
    expect(readName('🀄'.repeat(16))).toBe('🀄'.repeat(16));
  });

  it('refuses names that are blank or too long', () => {
    for (const name of [undefined, '', '   ', '\u200b\u2060', '\u3164', '\u2800', 'a'.repeat(17), '🀄'.repeat(17)]) expect(readName(name)).toBeNull();
  });

  it('adds a number to a name somebody has, even if they only look the same', () => {
    expect(freeName('Mei', ['Ann'])).toBe('Mei');
    expect(freeName('Mei', ['Mei'])).toBe('Mei 2');
    expect(freeName('mei', ['Mei', 'MEI 2'])).toBe('mei 3');
    expect(freeName('Mei', ['Ｍｅｉ'])).toBe('Mei 2');
  });
});

it('counts one home as one address', () => {
  const from = (ip?: string) => addressOf(new Request('https://x', { headers: ip ? { 'CF-Connecting-IP': ip } : {} }));
  expect(from('203.0.113.7')).toBe('203.0.113.7');
  expect(from('2001:db8:0:12::1')).toBe('2001:db8:0:12');
  expect(from('2001:0DB8:0000:0012:aaaa:bbbb:cccc:dddd')).toBe('2001:db8:0:12');
  expect(from('2001:db8::1')).toBe('2001:db8:0:0');
  expect(from('::1')).toBe('0:0:0:0');
  expect(from()).toBe('unknown');
});
