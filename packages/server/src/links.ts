/** The rules for tables that people join by link or code, without Discord. */
import type { Chance } from './chance.js';

const PREFIX = 'web-';
/** Enough for a table that nobody can guess the ID of */
const ID_BYTES = 16;
/** No vowels, or Y, so a code cannot spell a word. No 0, 1, 2, 5, 8, I, L, O or U, which look like something else. */
const LETTERS = 'BCDFGHJKMNPQRSTVWXZ34679';
const CODE_LENGTH = 6;
const LONGEST_NAME = 16;

export const isLinkTable = (tableId: string): boolean => tableId.startsWith(PREFIX);

export function newTableId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(ID_BYTES));
  return PREFIX + btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export const newCode = (chance: Chance): string =>
  Array.from({ length: CODE_LENGTH }, () => LETTERS[chance.between([0, LETTERS.length - 1])]).join('');

/** A new code is almost never taken, so running out of tries means that something is wrong. */
const TRIES = 5;

/** Draws codes until one is free. `take` answers false if another table has it. */
export async function freeCode(take: (code: string) => Promise<boolean>, draw: () => string): Promise<string | null> {
  for (let i = 0; i < TRIES; i++) {
    const code = draw();
    if (await take(code)) return code;
  }
  return null;
}

/** A code as somebody typed it, or null if it cannot be one. Capitals, spaces and dashes make no difference. */
export function readCode(typed: unknown): string | null {
  if (typeof typed !== 'string' || typed.length > 50) return null;
  const code = typed.toUpperCase().replace(/[\s\p{Pd}]/gu, '');
  return code.length === CODE_LENGTH && [...code].every((c) => LETTERS.includes(c)) ? code : null;
}

/** A name fit to show, or null. Takes out anything invisible, which could make two names look the same or hide one. */
export function readName(typed: string | undefined): string | null {
  // The last one is a blank Braille letter, which Unicode does not count as invisible.
  const name = typed?.normalize('NFC').replace(/[\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Default_Ignorable_Code_Point}\u2800]/gu, (c) => (/\s/.test(c) ? ' ' : ''))
    .replace(/\s+/g, ' ').trim();
  return name && [...name].length <= LONGEST_NAME ? name : null;
}

/** The name itself, or with a number after it if somebody else at the table has it. */
export function freeName(name: string, taken: string[]): string {
  const same = (s: string) => s.normalize('NFKC').toLowerCase();
  const used = new Set(taken.map(same));
  let free = name;
  for (let n = 2; used.has(same(free)); n++) free = `${name} ${n}`;
  return free;
}

/** Who to count a request against. One home can have countless IPv6 addresses, but they all start the same. */
export function addressOf(request: Request): string {
  const address = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  if (!address.includes(':')) return address;
  const [start, end] = address.split('::');
  const groups = start ? start.split(':') : [];
  const after = end ? end.split(':').length : 0;
  while (end !== undefined && groups.length < 8 - after) groups.push('0');
  return groups.slice(0, 4).map((g) => g.toLowerCase().replace(/^0+(?=.)/, '')).join(':');
}
