import { expect, it } from 'vitest';
import { mix } from '../src/shuffle.js';

/** The same numbers every run */
function seeded(n: number) { return () => ((n = (n * 16807) % 2147483647) / 2147483647); }
const reach = { x: 290, y: 150 };
const run = (seed: number, time = 1720) => mix({ count: 72, time, reach, size: 37, random: seeded(seed) });

it('moves every step smoothly, stays on the table and comes to rest', () => {
  for (const seed of [1, 2, 3]) {
    for (const path of run(seed).paths) {
      path.forEach((spot, i) => {
        expect(Math.hypot(spot.x / reach.x, spot.y / reach.y)).toBeLessThan(1.16);
        // Nothing jumps further than a tile between two places.
        if (i) expect(Math.hypot(spot.x - path[i - 1]!.x, spot.y - path[i - 1]!.y)).toBeLessThan(37 * 1.3);
      });
      const [a, b] = path.slice(-2);
      expect(Math.hypot(b!.x - a!.x, b!.y - a!.y)).toBeLessThan(4);
    }
  }
});

it('drags the tiles about, and rattles while it does', () => {
  const { paths, rattles } = run(4);
  const way = paths.map((p) => p.slice(1).reduce((sum, s, i) => sum + Math.hypot(s.x - p[i]!.x, s.y - p[i]!.y), 0)).sort((a, b) => a - b);
  expect(way[36]).toBeGreaterThan(37 * 3);
  expect(rattles.length).toBeGreaterThan(5);
  expect(rattles.at(-1)!).toBeLessThan(1720);
});
