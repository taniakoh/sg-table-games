/** @jsxRuntime automatic */
import { GOLD, INK, PAPER, Print, RED, line, type P } from '../../apps/web/src/Print.js';

const PIPS: P[][] = [[[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]]];
/** Top, bottom, front, back, right, left: a number, then the middle and the two edges */
const SIDES = [[1, [0, -1, 0], [1, 0, 0], [0, 0, 1]], [6, [0, 1, 0], [1, 0, 0], [0, 0, 1]], [2, [0, 0, 1], [1, 0, 0], [0, 1, 0]],
  [5, [0, 0, -1], [1, 0, 0], [0, 1, 0]], [3, [1, 0, 0], [0, 0, 1], [0, 1, 0]], [4, [-1, 0, 0], [0, 0, 1], [0, 1, 0]]] as const;

/** The numbers in the order of SIDES. Opposite sides add up to 7. */
const NUMBERS: Record<number, number[]> = { 1: [1, 6, 2, 5, 3, 4], 5: [5, 2, 1, 6, 4, 3], 4: [4, 3, 5, 2, 6, 1] };

/** How far a shadow runs along the table for each unit of height: to the right, and towards the viewer */
export const LIGHT: P = [0.62, 0.12];

/** The outline around a set of points */
export function hull(points: P[]): P[] {
  const sorted = [...points].sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const half = (list: P[]) => list.reduce<P[]>((out, p) => {
    while (out.length > 1) {
      const [a, b] = out.slice(-2);
      if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
      out.pop();
    }
    return [...out, p];
  }, []).slice(0, -1);
  return [...half(sorted), ...half(sorted.reverse())];
}

/** A real cube, turned and drawn flat, with one tone for each side. On the table it casts a shadow from its bottom side; in the `air` it has none, so draw one below it. */
export function Die({ top, x, y, size, turn, air, paint }: { top: number; x: number; y: number; size: number; turn: [number, number, number]; air?: boolean; /** Top, left and right side, and dots: drawn bold, with one thick outline like the tiles */ paint?: [string, string, string, string] }) {
  const [a, b, c] = turn.map((n) => (n * Math.PI) / 180);
  /** `cast` moves a point down to the table, along the light */
  const spin = ([px, py, pz]: readonly number[], cast = false) => {
    [px, pz] = [px * Math.cos(a) + pz * Math.sin(a), pz * Math.cos(a) - px * Math.sin(a)];
    if (cast) [px, py, pz] = [px + (1 - py) * LIGHT[0], 1, pz + (1 - py) * LIGHT[1]];
    [py, pz] = [py * Math.cos(b) - pz * Math.sin(b), pz * Math.cos(b) + py * Math.sin(b)];
    return [(px * Math.cos(c) - py * Math.sin(c)) * size, (px * Math.sin(c) + py * Math.cos(c)) * size, pz];
  };
  const seen = SIDES.map(([, ...side], i) => [NUMBERS[top][i], ...side] as const).filter(([, m]) => spin(m)[2] > 0.02);
  const place = (m: readonly number[], u: readonly number[], v: readonly number[], s: number, t: number) =>
    spin(m.map((n, i) => n + u[i] * s + v[i] * t)).slice(0, 2) as unknown as P;
  const quad = (s: (typeof seen)[number]) => line(([[-1, -1], [1, -1], [1, 1], [-1, 1]] as P[]).map(([i, j]) => place(s[1], s[2], s[3], i, j)));
  const shadow = [-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [-1, 1].map((k) => spin([i, j, k], true).slice(0, 2) as unknown as P)));
  const tone = (m: readonly number[]) => { const [mx, my] = spin(m); return my < -0.5 * size ? PAPER : mx < 0 ? '#bdd3c9' : GOLD; };
  const dots = (s: (typeof seen)[number], colour: string) => PIPS[s[0] - 1].map(([i, j], n) => {
    const r = s[0] === 1 ? 0.34 : 0.19;
    const ring = Array.from({ length: 16 }, (_, k) => place(s[1], s[2], s[3], i * 0.52 + r * Math.cos(k * Math.PI / 8), j * 0.52 + r * Math.sin(k * Math.PI / 8)));
    return <path key={`${s[0]}-${n}`} d={line(ring)} fill={colour} />;
  });
  if (paint) {
    const outline = line(hull(seen.flatMap((s) => ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as P[]).map(([i, j]) => place(s[1], s[2], s[3], i, j)))));
    const side = (m: readonly number[]) => { const [mx, my] = spin(m); return my < -0.5 * size ? 0 : mx < 0 ? 1 : 2; };
    return (
      <g transform={`translate(${x} ${y})`} strokeLinejoin="round">
        <path d={outline} fill={INK} stroke={INK} strokeWidth={size * 0.42} transform={`translate(${size * 0.16} ${size * 0.2})`} /><path d={outline} fill={INK} stroke={INK} strokeWidth={size * 0.42} />
        {[2, 1, 0].flatMap((n) => seen.filter((s) => side(s[1]) === n).map((s) => <path key={s[0]} d={quad(s)} fill={paint[n]} stroke={paint[n]} strokeWidth={size * 0.2} />))}
        {seen.map((s) => dots(s, paint[3]))}
      </g>
    );
  }
  return (
    <g transform={`translate(${x} ${y})`} strokeLinejoin="round">
      {!air && <path d={line(hull(shadow))} fill={INK} stroke={INK} strokeWidth={12} />}
      <Print
        colour={seen.map((s) => <path key={s[0]} d={quad(s)} fill={tone(s[1])} stroke={tone(s[1])} strokeWidth={10} />)}
        ink={<><g strokeWidth={19}>{seen.map((s) => <path key={s[0]} d={quad(s)} />)}</g></>}
        w={0}
      />
      {seen.map((s) => <path key={s[0]} d={quad(s)} fill={tone(s[1])} stroke={tone(s[1])} strokeWidth={7} />)}
      {seen.map((s) => <path key={s[0]} d={quad(s)} fill="none" stroke={INK} strokeWidth={3} />)}
      {seen.map((s) => dots(s, s[0] === 1 || s[0] === 4 ? RED : INK))}
    </g>
  );
}
