import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';

it('no two animations share a name, because the last one loaded would replace the other everywhere', () => {
  const src = new URL('../src/', import.meta.url);
  const names = readdirSync(src).filter((f) => f.endsWith('.css'))
    .flatMap((f) => [...readFileSync(new URL(f, src), 'utf8').matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]));
  expect(names.length).toBeGreaterThan(10);
  expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
});
