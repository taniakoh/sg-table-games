import type { ReactNode } from 'react';

/** Drawing in the style of an old printed label: a few flat inks with a black plate slightly out of line. The Discord cover uses it too. */
export const PAPER = '#eef6f1', GREEN = '#1f6350', DEEP = '#174d40', RED = '#cf3a22', GOLD = '#eeaa2e', INK = '#17231f', SKIN = '#e9a468';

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
  R: [[[19, 6], [18, 137]], [[12, 15], [58, 13], [82, 40], [60, 70], [15, 74]], [[46, 72], [88, 135]]],
  M: [[[20, 6], [11, 136]], [[17, 6], [51, 96]], [[49, 96], [82, 6]], [[79, 6], [90, 136]]],
  K: [[[19, 5], [18, 136]], [[86, 7], [22, 80]], [[42, 60], [90, 135]]],
  Y: [[[9, 6], [50, 72]], [[92, 6], [50, 70]], [[50, 62], [48, 136]]],
  '!': [[[36, 5], [40, 92]], [[62, 5], [58, 92]], [[37, 126], [63, 124]]],
  ' ': [],
  0: [[[51, 13], [25, 27], [13, 71], [25, 114], [52, 129], [79, 112], [88, 70], [77, 28], [47, 13]]],
  1: [[[26, 34], [54, 8]], [[54, 6], [52, 136]]],
  2: [[[14, 42], [28, 16], [58, 11], [81, 34], [70, 68], [36, 102], [14, 126]], [[10, 127], [92, 124]]],
  3: [[[16, 20], [50, 10], [78, 34], [62, 62], [38, 68]], [[38, 68], [74, 76], [84, 106], [54, 130], [12, 118]]],
  4: [[[62, 6], [10, 94]], [[8, 94], [94, 90]], [[68, 44], [66, 137]]],
  5: [[[26, 10], [22, 64]], [[22, 14], [84, 12]], [[22, 62], [62, 56], [86, 88], [62, 126], [12, 122]]],
  6: [[[76, 14], [42, 28], [18, 68], [20, 110], [48, 130], [78, 116], [82, 86], [56, 68], [22, 88]]],
  7: [[[10, 16], [88, 12]], [[84, 12], [56, 70], [42, 137]]],
  8: [[[50, 10], [22, 24], [24, 52], [50, 66], [80, 88], [80, 116], [50, 131], [20, 116], [20, 88], [50, 66], [76, 50], [78, 24], [46, 10]]],
  9: [[[78, 54], [46, 74], [18, 54], [22, 24], [52, 11], [80, 30], [82, 72], [58, 114], [24, 130]]],
  '+': [[[50, 34], [49, 112]], [[8, 74], [92, 71]]],
  '−': [[[10, 74], [90, 71]]],
};

/** How much room each letter takes, next to the others */
const ROOM: Record<string, number> = { S: 0.98, G: 1.06, T: 1, A: 1.08, B: 1, L: 0.86, E: 0.9, M: 1.2, N: 1.06, O: 1.04, P: 0.96, R: 1.02, C: 1, H: 1.06, I: 0.62, U: 1.06, K: 1.04, Y: 1, '!': 0.6, ' ': 0.45, 0: 1, 1: 0.8, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 0.96, 8: 1, 9: 1, '+': 0.85, '−': 0.75 };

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
export function word({ text, x, y, width, height, bend = 0, slope = 0, colour = RED, apart = 0, depth = 26 }: { text: string; x: number; y: number; width: number; height: number; bend?: number; slope?: number; /** Of the thick side of the letters */ colour?: string; /** Extra space after each letter */ apart?: number; /** How far the thick side reaches */ depth?: number }) {
  const unit = (width - apart * text.length) / [...text].reduce((sum, letter) => sum + ROOM[letter], 0);
  let from = x;
  const d = [...text].map((letter, i) => {
    const t = text.length > 1 ? i / (text.length - 1) - 0.5 : 0;
    const strokes = LETTERS[letter].map((s) => brush(s.map(([a, b]) => [a + wobble(2.2), b + wobble(2.2)] as const))).join('');
    const w = (unit * ROOM[letter] / 100) * 0.88, left = from, h = (height / 140) * (1 + wobble(0.035));
    from += unit * ROOM[letter] + apart;
    return <path key={i} d={strokes} transform={`translate(${left} ${y + bend * 4 * t * t + slope * t + wobble(4)}) rotate(${bend * t * 0.12 + slope * 0.03 + wobble(1.3)}) scale(${w} ${h})`} />;
  });
  const shade = Array.from({ length: 13 }, (_, i) => <g key={i} transform={`translate(${depth * (1 - i / 13)} ${depth * (1 - i / 13)})`}>{d}</g>);
  return (
    <g strokeLinejoin="round">
      <g fill={INK} stroke={INK} strokeWidth={13}>{shade}</g>
      <g fill={colour}>{shade}</g>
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

/** The same tile lying face down */
export const PrintTileBack = () => (
  <>
    <rect x={14} y={16} width={220} height={318} rx={26} fill={INK} />
    <Print
      colour={<><rect width={220} height={312} rx={26} fill={PAPER} /><path d="M26 0H194Q220 0 220 26V262Q220 286 194 286H26Q0 286 0 262V26Q0 0 26 0Z" fill={GREEN} /></>}
      ink={<><rect width={220} height={312} rx={26} /><path d="M2 266Q4 286 28 286H192Q216 286 218 266" /></>}
    />
  </>
);

/** An arm and a hand that pinches the tile by its top edge: bent fingers behind it, thumb in front */
export const Arm = () => (
  <Print
    w={8}
    colour={<>
      <path d="M396 -470L290 -322Q236 -262 176 -238L150 -120L216 -84L300 26Q396 -44 432 -124Q442 -154 462 -178Q500 -220 590 -284L640 -400Z" fill={SKIN} />
      <path d="M400 -520L520 -700L900 -560L620 -300Q470 -380 400 -520Z" fill={RED} />
      <path d="M382 -494L416 -546Q490 -404 640 -326L596 -278Q450 -356 382 -494Z" fill={PAPER} />
    </>}
    ink={<><path d="M396 -470L290 -322Q236 -262 176 -238M590 -284Q500 -220 462 -178Q442 -154 432 -124" /><path d="M382 -494L416 -546Q490 -404 640 -326L596 -278Q450 -356 382 -494ZM416 -546L520 -700M640 -326L900 -560" /></>}
  />
);
/** Ring, middle and index, each in front of the last. Every one runs from its knuckle to a bend, then down behind the tile. */
const FINGERS = [
  'M158 -240Q60 -226 -16 -158Q-52 -126 -50 -84L-46 -20Q-40 8 -14 4L10 -10L0 -76L130 -150',
  'M168 -240Q80 -216 8 -148Q-28 -116 -24 -74L-20 18Q-14 48 14 42L40 30L30 -70L150 -140',
  'M178 -238Q104 -204 38 -138Q6 -108 10 -66L16 30H88L84 -54Q86 -72 106 -76Q162 -92 216 -84',
];
export const Fingers = () => (
  <>{FINGERS.map((d) => <Print key={d} w={8} colour={<path d={d} fill={SKIN} />} ink={<path d={d} />} />)}</>
);
export const Thumb = () => (
  <Print
    w={8}
    colour={<>
      <path d="M432 -124Q396 -44 318 14Q270 42 232 76Q196 112 160 124Q120 134 104 108Q92 82 120 54Q150 30 174 -8Q196 -50 216 -84L330 -160Z" fill={SKIN} />
      <path d="M113 106Q104 84 128 64Q146 58 158 76Q164 94 146 110Q124 122 113 106Z" fill={PAPER} />
    </>}
    ink={<>
      <path d="M432 -124Q396 -44 318 14Q270 42 232 76Q196 112 160 124Q120 134 104 108Q92 82 120 54Q150 30 174 -8Q196 -50 216 -84Q236 -108 262 -116" />
      <path d="M110 102Q106 82 128 64Q146 58 158 76Q164 94 146 110M196 26Q212 32 218 46M212 12Q226 16 234 28" strokeWidth={5} />
    </>}
  />
);

/** A burst of points, each a little longer or shorter than the last */
export const star = (at: P, n: number, r: number, inner: number, flat: number) => line(Array.from({ length: n * 2 }, (_, i) => {
  const a = (i / (n * 2)) * Math.PI * 2, far = i % 2 ? inner : r * (1 + wobble(0.16));
  return [at[0] + far * Math.cos(a), at[1] + far * flat * Math.sin(a)] as const;
}));
