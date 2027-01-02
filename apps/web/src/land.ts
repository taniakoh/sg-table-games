import { EAST, kindOf, type Tile } from '@sg-table-games/mahjong';
import './fly.css';

/** Milliseconds */
const PRESS_TIME = 240;
const SPARK_TIME = 420;

/** What flies out from under a tile, 20 units long and pointing right, in the inks of the tiles */
const SPARKS = {
  star: { path: 'M0-10Q2-2 10 0Q2 2 0 10Q-2 2-10 0Q-2-2 0-10Z', ink: 'var(--light)' },
  ring: { path: 'M-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0ZM-3.5 0a3.5 3.5 0 1 1 7 0a3.5 3.5 0 1 1-7 0Z', ink: '#3b74cf' },
  leaf: { path: 'M-10 0Q-1-9 10 0Q-1 9-10 0Z', ink: '#2f9a63' },
  stroke: { path: 'M-10-3.5L8-2Q11 0 8 2L-10 3.5Q-6 0-10-3.5Z', ink: '#d5402b' },
};
type Spark = keyof typeof SPARKS;

/** Rings for dots, leaves for bamboo and brush strokes for characters. Everything else, and a tile nobody may see, gets stars. */
export function sparkOf(tile: Tile | null): Spark {
  const kind = tile === null ? EAST : kindOf(tile);
  return kind < EAST ? (['ring', 'leaf', 'stroke'] as const)[Math.floor(kind / 9)] : 'star';
}

/** Which tile an element on the table shows */
const tileOf = (el: Element | null): Tile | null => (el instanceof HTMLElement && el.dataset.zoom !== undefined ? Number(el.dataset.zoom) : null);

const between = (a: number, b: number) => a + Math.random() * (b - a);

/** Small printed shapes that jump out from under something that lies `at`. Every burst is scattered afresh. They lie over the table and let taps through. */
function burst(layer: HTMLElement, at: DOMRect, spark: Spark, { count, reach, size }: { count: number; /** Pixels */ reach: number; size: number }) {
  const box = document.createElement('span');
  box.className = 'sparks';
  box.setAttribute('aria-hidden', 'true');
  box.style.cssText = `left: ${at.x + at.width / 2}px; top: ${at.y + at.height / 2}px`;
  const turn = Math.random();
  const flights = Array.from({ length: count }, (_, i) => {
    // Stars in between, so that every suit still sparkles
    const shape = i % 2 ? 'star' : spark;
    const { path, ink } = SPARKS[shape];
    const piece = document.createElement('i');
    piece.innerHTML = `<svg viewBox="-13 -13 26 26"><path d="${path}" fill="${ink}" fill-rule="evenodd"/></svg>`;
    piece.style.setProperty('--size', `${Math.max(10, size * between(0.65, 1.15))}px`);
    box.append(piece);
    const angle = (turn + (i + between(-0.25, 0.25)) / count) * Math.PI * 2;
    const x = Math.cos(angle), y = Math.sin(angle);
    // From its centre to its edge, in this direction
    const edge = Math.min(at.width / 2 / Math.max(Math.abs(x), 0.01), at.height / 2 / Math.max(Math.abs(y), 0.01));
    const far = reach * between(0.7, 1.25);
    const spot = (out: number) => `translate(${x * (edge + far * out)}px, ${y * (edge + far * out)}px)`;
    // Leaves and strokes point the way they fly, and the others spin.
    const way = shape === 'star' || shape === 'ring' ? 0 : angle;
    const spin = way ? 0.15 : 0.6;
    return piece.animate([
      { transform: `${spot(-0.2)} scale(0.4) rotate(${way}rad)`, easing: 'cubic-bezier(0.2, 0.8, 0.4, 1)' },
      { transform: `${spot(0.7)} scale(1) rotate(${way + spin / 2}rad)`, offset: 0.4, easing: 'ease-in' },
      { transform: `${spot(1)} scale(0) rotate(${way + spin}rad)` },
    ], { duration: SPARK_TIME, fill: 'both' });
  });
  layer.append(box);
  // The box also goes if the table does, because it is inside it.
  flights[0].onfinish = () => box.remove();
}

/** Stars fly out round something good that lies still. */
export function sparkle(layer: HTMLElement, el: Element) {
  const at = el.getBoundingClientRect();
  const size = Math.min(at.width, at.height);
  if (size) burst(layer, at, 'star', { count: 10, reach: size * 0.9, size: size * 0.5 });
}

/** Points slam down on someone: stars fly out, and every discard on the table jumps in a wave. `hard` is 1 for the smallest payout. */
export function thump(layer: HTMLElement, table: HTMLElement | null, el: Element, hard: number) {
  const at = el.getBoundingClientRect();
  const size = Math.min(at.width, at.height, 60);
  if (!size) return;
  jolt(table?.querySelectorAll<HTMLElement>('.discards .tile') ?? [], at, 5 * hard, Math.max(innerWidth, innerHeight) * 0.8)();
  burst(layer, at, 'star', { count: Math.round(12 * hard), reach: size * hard, size: size * 0.55 });
}

/** Something heavy hits the table: it flattens and springs back. */
export function press(el: HTMLElement, hard = 1) {
  el.animate([
    { transform: `scale(${1 + 0.15 * hard})`, zIndex: 1, easing: 'ease-in' },
    { transform: `scale(${1 + 0.1 * hard}, ${1 - 0.14 * hard})`, zIndex: 1, offset: 0.2, easing: 'ease-out' },
    { transform: `scale(${1 - 0.02 * hard}, ${1 + 0.04 * hard})`, zIndex: 1, offset: 0.6, easing: 'ease-in-out' },
    { transform: 'none', zIndex: 1 },
  ], { duration: PRESS_TIME });
}

/** Measures tiles, and returns what makes them jump because something hit the table `at`: less and later the further away they are, and not at all beyond `reach` pixels. */
function jolt(tiles: Iterable<HTMLElement>, at: DOMRect, height: number, reach: number): () => void {
  const near = [...tiles].map((el) => {
    const box = el.getBoundingClientRect();
    return { el, away: Math.hypot(box.x + box.width / 2 - at.x - at.width / 2, box.y + box.height / 2 - at.y - at.height / 2) };
  });
  return () => {
    for (const { el, away } of near) {
      // One under the mouse keeps still, because its large version is up.
      if (away > reach || el.matches(':hover')) continue;
      const up = height * (1 - (away / reach) * 0.6);
      el.animate({ translate: ['0 0', `0 ${-up}px`, '0 0'] }, { duration: 170, delay: 30 + (away / reach) * 130, easing: 'ease-out' });
    }
  };
}

/** A thrown tile lands. Looks at once, and returns what makes it land: it has weight, the tiles beside it jump, and the sparks of its suit fly out. */
export function land(layer: HTMLElement, tile: HTMLElement): () => void {
  const at = tile.getBoundingClientRect();
  if (!at.width) return () => {};
  const jump = jolt([...tile.parentElement!.querySelectorAll<HTMLElement>(':scope > .tile')].filter((t) => t !== tile), at, 4, at.width * 1.9);
  return () => {
    press(tile);
    jump();
    burst(layer, at, sparkOf(tileOf(tile)), { count: 5 + Math.floor(Math.random() * 3), reach: at.width * 0.75, size: at.width * 0.62 });
  };
}

/** A finished set lands. Looks at once, and returns what makes it land: every discard on the table jumps, in a wave that spreads out from it. `hard` is 1 for a pong. */
export function slam(layer: HTMLElement, set: HTMLElement, hard: number): () => void {
  const at = set.getBoundingClientRect();
  if (!at.width) return () => {};
  const tile = Math.min(at.width, at.height);
  const jump = jolt(layer.querySelectorAll<HTMLElement>('.discards .tile'), at, 7 * hard, Math.max(innerWidth, innerHeight) * 0.8);
  return () => {
    jump();
    burst(layer, at, sparkOf(tileOf(set.firstElementChild)), { count: Math.round(12 * hard), reach: tile * hard, size: tile * 0.7 });
  };
}
