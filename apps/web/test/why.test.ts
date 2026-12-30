import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { GREEN, RED, WHITE, kindName } from '@sg-table-games/mahjong';
import { why } from '../src/Why.js';

const source = (file: string) => readFileSync(new URL(`../../../packages/mahjong/src/${file}`, import.meta.url), 'utf8');

/** Every name the engine can put on the bill. `${...}` stands for a number or a wind. */
const names = [
  ...[...source('score.ts').matchAll(/\b(?:add|limit)\(([^;]*)/g), ...source('score.ts').matchAll(/lines\.push\(\{ name: ([^;]*)/g)]
    .flatMap(([, args]) => [...args.matchAll(/'([A-Z][^']*)'|`([A-Z][^`]*)`/g)].map((m) => m[1] ?? m[2])),
  ...[...source('engine.ts').matchAll(/lines: \[\{ name: '([^']+)'/g)].map((m) => m[1]),
].map((n) => n.replace(/x\$\{.*?\}/, 'x2').replace(/\$\{.*?\}/, 'East'));

it('finds the names in the engine', () => {
  expect(names).toEqual(expect.arrayContaining([
    'Chou ping hu (臭平胡)', 'Mixed suit (混一色)', 'Pure suit (清一色)', 'Animal', 'Animals x2', 'Own flowers x2', 'Round wind (East)', 'Nine gates', 'Eight flowers',
  ]));
});

it.each([...new Set([...names, ...[RED, GREEN, WHITE].map(kindName)])])('explains %s', (name) => {
  expect(why(name)).toBeTruthy();
  expect(why(name)).not.toMatch(/kong|self-draw|discarder|flush|claim|prevailing|replacement|robb/i);
});
