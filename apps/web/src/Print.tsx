import type { ReactNode } from 'react';

/** Drawing in the style of an old printed label: a few flat inks with a black plate slightly out of line. The Discord cover uses it too. */
export const PAPER = '#f6e6c4', GREEN = '#1f6350', DEEP = '#174d40', RED = '#cf3a22', GOLD = '#eeaa2e', INK = '#17231f', SKIN = '#e9a468';

export type P = readonly [number, number];
let seed = 7;
/** Starts the wobble again, so that a picture comes out the same every time. */
export const reseed = (n: number) => { seed = n; };
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const wobble = (n: number) => (rand() - 0.5) * 2 * n;
export const line = (points: readonly P[]) => `M${points.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L')}Z`;

/* ------------------------------------------------------------- lettering */

/** The middle of each brush stroke, in a box 100 wide and 140 tall */
const LETTERS: Record<string, P[][]> = {
  S: [[[85, 34], [64, 13], [32, 14], [17, 38], [34, 60], [65, 74], [83, 101], [66, 127], [35, 128], [11, 106]]],
  G: [[[87, 36], [65, 13], [34, 18], [15, 58], [19, 104], [48, 129], [86, 114]], [[85, 126], [85, 74]], [[94, 77], [52, 79]]],
  T: [[[3, 17], [97, 12]], [[50, 12], [48, 136]]],
  A: [[[52, 5], [10, 137]], [[47, 5], [91, 137]], [[24, 95], [78, 92]]],
  B: [[[19, 6], [18, 136]], [[12, 15], [56, 13], [77, 37], [56, 63], [16, 67]], [[16, 67], [62, 68], [85, 98], [62, 127], [12, 128]]],
  C: [[[87, 37], [65, 13], [34, 18], [15, 58], [19, 104], [48, 129], [88, 106]]],
  H: [[[19, 5], [18, 136]], [[81, 5], [82, 136]], [[17, 72], [83, 69]]],
  // Two strokes side by side, because a narrow letter is squeezed
  I: [[[38, 5], [37, 136]], [[62, 5], [63, 136]]],
  L: [[[20, 5], [18, 136]], [[10, 127], [90, 123]]],
  E: [[[19, 5], [18, 136]], [[10, 16], [86, 12]], [[14, 71], [74, 67]], [[10, 127], [90, 123]]],
  U: [[[19, 5], [16, 84], [29, 122], [51, 131], [73, 120], [84, 82], [82, 5]]],
  N: [[[19, 137], [20, 5]], [[16, 7], [83, 133]], [[80, 136], [82, 4]]],
  O: [[[51, 13], [25, 27], [13, 71], [25, 114], [52, 129], [79, 112], [88, 70], [77, 28], [47, 13]]],
  P: [[[19, 6], [18, 137]], [[12, 15], [58, 13], [83, 43], [60, 74], [15, 78]]],
  M: [[[20, 6], [11, 136]], [[17, 6], [51, 96]], [[49, 96], [82, 6]], [[79, 6], [90, 136]]],
};

/** How much room each letter takes, next to the others */
const ROOM: Record<string, number> = { S: 0.98, G: 1.06, T: 1, A: 1.08, B: 1, L: 0.86, E: 0.9, M: 1.2, N: 1.06, O: 1.04, P: 0.96, C: 1, H: 1.06, I: 0.62, U: 1.06 };

/** A flat brush: heavy going down, lighter going across, and spread a little at each end */
function brush(points: P[]): string {
  const at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))];
  const path: P[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let s = 0; s < 12; s++) {
      const t = s / 12;
      path.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t
        + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)) as unknown as P);
    }
  }
  path.push(at(points.length - 1));
  const left: P[] = [], right: P[] = [];
  path.forEach(([x, y], i) => {
    const p = path[Math.max(0, i - 1)], q = path[Math.min(path.length - 1, i + 1)];
    const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1;
    const end = Math.abs(i / (path.length - 1) - 0.5) * 2;
    const half = (10.5 + 5 * Math.abs(dy / len)) * (1 + 0.16 * end ** 6);
    left.push([x + (-dy / len) * half, y + (dx / len) * half]);
    right.unshift([x + (dy / len) * half, y - (dx / len) * half]);
  });
  return line([...left, ...right]);
}

/** One painted word. Every letter is redrawn, so no two are the same. Call it once and keep the result, or it changes each time. */
export function word({ text, x, y, width, height, bend = 0, slope = 0 }: { text: string; x: number; y: number; width: number; height: number; bend?: number; slope?: number }) {
  const unit = width / [...text].reduce((sum, letter) => sum + ROOM[letter], 0);
  let from = x;
  const d = [...text].map((letter, i) => {
    const t = text.length > 1 ? i / (text.length - 1) - 0.5 : 0;
    const strokes = LETTERS[letter].map((s) => brush(s.map(([a, b]) => [a + wobble(2.2), b + wobble(2.2)] as const))).join('');
    const w = (unit * ROOM[letter] / 100) * 0.88, left = from, h = (height / 140) * (1 + wobble(0.035));
    from += unit * ROOM[letter];
    return <path key={i} d={strokes} transform={`translate(${left} ${y + bend * 4 * t * t + slope * t + wobble(4)}) rotate(${bend * t * 0.12 + slope * 0.03 + wobble(1.3)}) scale(${w} ${h})`} />;
  });
  const shade = Array.from({ length: 13 }, (_, i) => <g key={i} transform={`translate(${26 - i * 2} ${26 - i * 2})`}>{d}</g>);
  return (
    <g strokeLinejoin="round">
      <g fill={INK} stroke={INK} strokeWidth={13}>{shade}</g>
      <g fill={RED}>{shade}</g>
      <g fill={INK} stroke={INK} strokeWidth={9}>{d}</g>
      <g fill={PAPER} transform="translate(-3 -3)">{d}</g>
    </g>
  );
}

/* --------------------------------------------------------------- objects */

/** Colour goes down first and the black plate prints slightly off it. */
export const Print = ({ colour, ink, w = 7 }: { colour: ReactNode; ink: ReactNode; w?: number }) => (
  <><g transform="translate(-5 -4)">{colour}</g><g fill="none" stroke={INK} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round">{ink}</g></>
);

export function PrintTile({ children }: { children: ReactNode }) {
  return (
    <>
      <rect x={14} y={16} width={220} height={318} rx={26} fill={INK} />
      <Print
        colour={<><rect width={220} height={312} rx={26} fill={GREEN} /><path d="M26 0H194Q220 0 220 26V262Q220 286 194 286H26Q0 286 0 262V26Q0 0 26 0Z" fill={PAPER} /></>}
        ink={<><rect width={220} height={312} rx={26} /><path d="M2 266Q4 286 28 286H192Q216 286 218 266" /></>}
      />
      {children}
    </>
  );
}

/** An arm and a hand that holds the tile by its top edge: fingers behind it, thumb in front */
export const Arm = () => (
  <Print
    w={8}
    colour={<>
      <path d="M150 -80Q150 -210 262 -310L520 -640L760 -470L420 -160Q360 -70 300 -20Q210 20 150 -10Z" fill={SKIN} />
      <path d="M400 -520L520 -700L900 -560L620 -300Q470 -380 400 -520Z" fill={RED} />
      <path d="M382 -494L416 -546Q490 -404 640 -326L596 -278Q450 -356 382 -494Z" fill={PAPER} />
    </>}
    ink={<><path d="M396 -470L262 -310Q150 -210 150 -80M572 -270L420 -160Q360 -70 300 -20" /><path d="M382 -494L416 -546Q490 -404 640 -326L596 -278Q450 -356 382 -494ZM416 -546L520 -700M640 -326L900 -560" /></>}
  />
);
export const Fingers = () => (
  <Print
    w={8}
    colour={<path d="M-22 44Q-52 30 -40 -4Q-20 -60 40 -100Q110 -170 200 -190L330 -60Q290 20 226 40Z" fill={SKIN} />}
    ink={<><path d="M-22 44Q-52 30 -40 -4Q-20 -60 40 -100Q110 -170 200 -190" /><path d="M-8 -14Q30 -54 84 -72M28 0Q62 -34 110 -46" /></>}
  />
);
export const Thumb = () => (
  <Print
    w={8}
    colour={<>
      <path d="M330 -70Q300 40 236 82Q190 128 146 136Q104 140 100 104Q102 74 146 50Q170 6 196 -60Z" fill={SKIN} />
      <path d="M112 104Q114 86 140 76Q152 92 146 112Q118 126 112 104Z" fill={PAPER} />
    </>}
    ink={<><path d="M330 -70Q300 40 236 82Q190 128 146 136Q104 140 100 104Q102 74 146 50Q170 6 186 -40" /><path d="M112 104Q114 86 140 76Q152 92 146 112" strokeWidth={5} /><path d="M196 62Q214 66 222 80" strokeWidth={5} /></>}
  />
);

/** A burst of points, each a little longer or shorter than the last */
export const star = (at: P, n: number, r: number, inner: number, flat: number) => line(Array.from({ length: n * 2 }, (_, i) => {
  const a = (i / (n * 2)) * Math.PI * 2, far = i % 2 ? inner : r * (1 + wobble(0.16));
  return [at[0] + far * Math.cos(a), at[1] + far * flat * Math.sin(a)] as const;
}));
