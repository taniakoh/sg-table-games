/** Where a tile lies, from the middle of the heap, and how far it is turned, in degrees */
export interface Spot { x: number; y: number; turn: number }

/** Milliseconds between steps, and how many steps apart the places are that get kept */
const STEP = 1000 / 60, KEEP = 2;
/** Milliseconds a hand takes to go round once */
const ROUND = 820;
/** How well a palm holds the tiles under it, and how much of its speed a loose tile keeps on the marble */
const GRIP = 0.4, SLIDE = 0.8;
/** How far out a tile can be pushed, against the `reach` of the heap */
export const EDGE = 1.15;
/** The four players' hands: which corner of the heap each rubs, which way round, and where it starts, in turns. Neighbours turn against each other, so tiles pass from one to the next. They reach the middle a quarter of a round apart, or the whole heap would swell and shrink. */
const HANDS = [
  { x: -0.46, y: 0.36, way: 1, from: 0.75 }, { x: 0.46, y: 0.36, way: -1, from: 0 },
  { x: 0.46, y: -0.36, way: 1, from: 0.75 }, { x: -0.46, y: -0.36, way: -1, from: 0 },
];

const ease = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };

/**
 * Tiles mixed by hand, as on a real table. Four palms rub the heap in circles. A tile moves only while a palm drags it or
 * another tile knocks it, and stops soon after. Returns each tile's places over `time` milliseconds, evenly spaced, and
 * when enough tiles have moved to make a rattle.
 */
export function mix({ count, time, reach, size, random = Math.random }: { count: number; time: number; /** Half the width and height of the heap */ reach: { x: number; y: number }; /** The width of a tile */ size: number; random?: () => number }): { paths: Spot[][]; rattles: number[] } {
  // Scattered all over, as the last hand left them
  const tiles = Array.from({ length: count }, (_, i) => {
    const out = Math.sqrt((i + 0.5) / count) * 1.12, angle = i * 2.39996 + random() * 0.5;
    return { x: Math.cos(angle) * out * reach.x, y: Math.sin(angle) * out * reach.y, turn: random() * 360, vx: 0, vy: 0, spin: 0 };
  });
  const palm = Math.min(reach.x * 0.5, reach.y * 0.8);
  /** Closer than this and two tiles push each other apart. A little less than a tile, because a heap is not quite flat. */
  const apart = size * 0.94;
  const hands = HANDS.map((h) => ({ ...h, angle: (h.from + random() * 0.12) * Math.PI * 2, late: random() * 130, pace: 0.88 + random() * 0.24, at: null as null | { x: number; y: number } }));
  const steps = Math.round(time / STEP / KEEP) * KEEP;
  const paths: Spot[][] = tiles.map(({ x, y, turn }) => [{ x, y, turn }]);
  const rattles: number[] = [];
  let moved = 0;

  for (let step = 1; step <= steps; step++) {
    const now = (step / steps) * time;
    const pushes = hands.map((h) => {
      // The hands start one after another, press hardest on the way in, and lift off before the end so the heap comes to rest.
      const effort = ease((now - h.late) / 180) * ease((time - now) / 220);
      h.angle += h.way * h.pace * effort * (1 + 0.35 * Math.sin(h.angle)) * (STEP / ROUND) * Math.PI * 2;
      const at = { x: (h.x + Math.cos(h.angle) * 0.32) * reach.x, y: (h.y + Math.sin(h.angle) * 0.42) * reach.y };
      const was = h.at ?? at;
      h.at = at;
      return { ...at, vx: at.x - was.x, vy: at.y - was.y };
    });
    const before = tiles.map(({ x, y }) => ({ x, y }));
    for (const t of tiles) {
      t.vx *= SLIDE; t.vy *= SLIDE; t.spin *= SLIDE;
      for (const p of pushes) {
        const dx = t.x - p.x, dy = t.y - p.y;
        const hold = 1 - (dx * dx + dy * dy) / (palm * palm);
        if (hold <= 0) continue;
        t.vx += (p.vx - t.vx) * hold * GRIP;
        t.vy += (p.vy - t.vy) * hold * GRIP;
        // The side nearer the middle of the palm is dragged harder, which turns the tile.
        t.spin += ((dy * p.vx - dx * p.vy) / (palm * palm)) * (180 / Math.PI) * GRIP;
      }
      t.x += t.vx; t.y += t.vy;
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < count; i++) {
        const a = tiles[i]!;
        for (let j = i + 1; j < count; j++) {
          const b = tiles[j]!;
          const dx = b.x - a.x, dy = b.y - a.y, near = dx * dx + dy * dy;
          if (near >= apart * apart) continue;
          const far = Math.sqrt(near) || 0.01;
          const push = ((apart - far) / far) * 0.3;
          a.x -= dx * push; a.y -= dy * push; b.x += dx * push; b.y += dy * push;
        }
      }
      // Nobody pushes a tile off the table.
      for (const t of tiles) {
        const edge = Math.hypot(t.x / reach.x, t.y / reach.y);
        if (edge > EDGE) { t.x *= EDGE / edge; t.y *= EDGE / edge; }
      }
    }
    tiles.forEach((t, i) => {
      const { x, y } = before[i]!;
      // What a knock did to it carries on, up to a hand's own speed.
      const vx = t.x - x, vy = t.y - y, most = size * 0.6, slow = Math.min(1, most / (Math.hypot(vx, vy) || 1));
      t.vx = vx * slow; t.vy = vy * slow;
      t.turn += t.spin;
      moved += Math.hypot(vx, vy);
      if (step % KEEP === 0) paths[i]!.push({ x: t.x, y: t.y, turn: t.turn });
    });
    if (moved > count * size * 0.42) { rattles.push(now); moved = 0; }
  }
  return { paths, rattles };
}
