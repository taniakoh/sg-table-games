/** @jsxRuntime automatic */
/**
 * The pictures for the Discord listing, as old printed labels: a few flat inks, slightly out of line, on rough paper.
 * From the root:
 *   npx tsx --tsconfig apps/web/tsconfig.json docs/listing/art.tsx cover cover.html
 * The first word is `cover`, `background` or `icon`. Then save the page as a picture in a browser, at 1920 x 1080, or
 * 1024 x 1024 for the icon. Discord also crops the cover to 13:11, so its title and action stay between x = 322 and
 * x = 1598. People's cameras cover the middle of the background, so its art stays at the edges.
 */
import { writeFileSync } from 'node:fs';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const PAPER = '#f6e6c4', GREEN = '#1f6350', DEEP = '#174d40', RED = '#cf3a22', GOLD = '#eeaa2e', INK = '#17231f', SKIN = '#e9a468';

type P = readonly [number, number];
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const wobble = (n: number) => (rand() - 0.5) * 2 * n;
const line = (points: readonly P[]) => `M${points.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L')}Z`;

/* ------------------------------------------------------------- lettering */

/** The middle of each brush stroke, in a box 100 wide and 140 tall */
const LETTERS: Record<string, P[][]> = {
  S: [[[85, 34], [64, 13], [32, 14], [17, 38], [34, 60], [65, 74], [83, 101], [66, 127], [35, 128], [11, 106]]],
  G: [[[87, 36], [65, 13], [34, 18], [15, 58], [19, 104], [48, 129], [86, 114]], [[85, 126], [85, 74]], [[94, 77], [52, 79]]],
  T: [[[3, 17], [97, 12]], [[50, 12], [48, 136]]],
  A: [[[52, 5], [10, 137]], [[47, 5], [91, 137]], [[24, 95], [78, 92]]],
  B: [[[19, 6], [18, 136]], [[12, 15], [56, 13], [77, 37], [56, 63], [16, 67]], [[16, 67], [62, 68], [85, 98], [62, 127], [12, 128]]],
  L: [[[20, 5], [18, 136]], [[10, 127], [90, 123]]],
  E: [[[19, 5], [18, 136]], [[10, 16], [86, 12]], [[14, 71], [74, 67]], [[10, 127], [90, 123]]],
  M: [[[20, 6], [11, 136]], [[17, 6], [51, 96]], [[49, 96], [82, 6]], [[79, 6], [90, 136]]],
};

/** How much room each letter takes, next to the others */
const ROOM: Record<string, number> = { S: 0.98, G: 1.06, T: 1, A: 1.08, B: 1, L: 0.86, E: 0.9, M: 1.2 };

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

/** One painted word. Every letter is redrawn, so no two are the same. */
function Word({ text, x, y, width, height, bend = 0, slope = 0 }: { text: string; x: number; y: number; width: number; height: number; bend?: number; slope?: number }) {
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
const Print = ({ colour, ink, w = 7 }: { colour: ReactNode; ink: ReactNode; w?: number }) => (
  <><g transform="translate(-5 -4)">{colour}</g><g fill="none" stroke={INK} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round">{ink}</g></>
);

function Tile({ children }: { children: ReactNode }) {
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

const PIPS: P[][] = [[[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]]];
/** Top, bottom, front, back, right, left: a number, then the middle and the two edges */
const SIDES = [[1, [0, -1, 0], [1, 0, 0], [0, 0, 1]], [6, [0, 1, 0], [1, 0, 0], [0, 0, 1]], [2, [0, 0, 1], [1, 0, 0], [0, 1, 0]],
  [5, [0, 0, -1], [1, 0, 0], [0, 1, 0]], [3, [1, 0, 0], [0, 0, 1], [0, 1, 0]], [4, [-1, 0, 0], [0, 0, 1], [0, 1, 0]]] as const;

/** The numbers in the order of SIDES. Opposite sides add up to 7. */
const NUMBERS: Record<number, number[]> = { 1: [1, 6, 2, 5, 3, 4], 5: [5, 2, 1, 6, 4, 3], 4: [4, 3, 5, 2, 6, 1] };

/** A real cube, turned and drawn flat, with one tone for each side */
function Die({ top, x, y, size, turn }: { top: number; x: number; y: number; size: number; turn: [number, number, number] }) {
  const [a, b, c] = turn.map((n) => (n * Math.PI) / 180);
  const spin = ([px, py, pz]: readonly number[]) => {
    [px, pz] = [px * Math.cos(a) + pz * Math.sin(a), pz * Math.cos(a) - px * Math.sin(a)];
    [py, pz] = [py * Math.cos(b) - pz * Math.sin(b), pz * Math.cos(b) + py * Math.sin(b)];
    return [(px * Math.cos(c) - py * Math.sin(c)) * size, (px * Math.sin(c) + py * Math.cos(c)) * size, pz];
  };
  const seen = SIDES.map(([, ...side], i) => [NUMBERS[top][i], ...side] as const).filter(([, m]) => spin(m)[2] > 0.02);
  const place = (m: readonly number[], u: readonly number[], v: readonly number[], s: number, t: number) =>
    spin(m.map((n, i) => n + u[i] * s + v[i] * t)).slice(0, 2) as unknown as P;
  const quad = (s: (typeof seen)[number]) => line(([[-1, -1], [1, -1], [1, 1], [-1, 1]] as P[]).map(([i, j]) => place(s[1], s[2], s[3], i, j)));
  const tone = (m: readonly number[]) => { const [mx, my] = spin(m); return my < -0.5 * size ? PAPER : mx < 0 ? '#f0d49a' : GOLD; };
  return (
    <g transform={`translate(${x} ${y})`} strokeLinejoin="round">
      <Print
        colour={seen.map((s) => <path key={s[0]} d={quad(s)} fill={tone(s[1])} stroke={tone(s[1])} strokeWidth={10} />)}
        ink={<><g strokeWidth={19}>{seen.map((s) => <path key={s[0]} d={quad(s)} />)}</g></>}
        w={0}
      />
      {seen.map((s) => <path key={s[0]} d={quad(s)} fill={tone(s[1])} stroke={tone(s[1])} strokeWidth={7} />)}
      {seen.map((s) => <path key={s[0]} d={quad(s)} fill="none" stroke={INK} strokeWidth={3} />)}
      {seen.flatMap((s) => PIPS[s[0] - 1].map(([i, j], n) => {
        const r = s[0] === 1 ? 0.34 : 0.19;
        const ring = Array.from({ length: 16 }, (_, k) => place(s[1], s[2], s[3], i * 0.52 + r * Math.cos(k * Math.PI / 8), j * 0.52 + r * Math.sin(k * Math.PI / 8)));
        return <path key={`${s[0]}-${n}`} d={line(ring)} fill={s[0] === 1 || s[0] === 4 ? RED : INK} />;
      }))}
    </g>
  );
}

/** A dice cup on its side, its mouth to the right */
const Cup = () => (
  <>
    <Print
      colour={<>
        <path d="M0 -128L-300 -92A44 92 0 0 0 -300 92L0 128Z" fill={RED} />
        <path d="M-66 -120L-118 -114A56 114 0 0 0 -118 114L-66 120A60 120 0 0 1 -66 -120Z" fill={GOLD} />
        <ellipse rx={64} ry={128} fill={GOLD} /><ellipse cx={5} rx={49} ry={108} fill={INK} />
      </>}
      ink={<>
        <path d="M0 -128L-300 -92A44 92 0 0 0 -300 92L0 128" /><ellipse rx={64} ry={128} />
        <path d="M-66 -120A60 120 0 0 0 -66 120M-118 -114A56 114 0 0 0 -118 114" /><path d="M-250 -66L-150 -78M-262 -40L-222 -45" stroke={PAPER} />
      </>}
    />
    <path d="M0 128L-300 92Q-326 88 -336 56Q-190 92 -58 78Q-40 120 0 128Z" fill="url(#dots)" />
  </>
);

const Kopi = () => (
  <>
    <ellipse cx={22} cy={196} rx={300} ry={92} fill={INK} />
    <Print colour={<><ellipse cy={172} rx={296} ry={90} fill={PAPER} /><ellipse cx={10} cy={176} rx={190} ry={50} fill="url(#dots)" /></>} ink={<ellipse cy={172} rx={296} ry={90} />} />
    <Print
      colour={<>
        <path d="M-186 -60Q-180 150 -84 184H84Q180 150 186 -60Z" fill={PAPER} />
        <ellipse cy={-60} rx={186} ry={56} fill={PAPER} /><ellipse cy={-52} rx={160} ry={42} fill="#5a2a17" />
        <path d="M-120 -42Q-60 -22 0 -24" stroke={GOLD} strokeWidth={9} fill="none" strokeLinecap="round" />
        <g fill={GREEN}><path d="M-150 62Q-120 20 -84 56Q-112 84 -150 62ZM-20 74Q6 28 48 62Q18 96 -20 74Z" /></g>
        <g fill={RED}>{[0, 72, 144, 216, 288].map((r) => <ellipse key={r} cx={-54} cy={70} rx={15} ry={22} transform={`rotate(${r} -54 92)`} />)}</g>
        <circle cx={-54} cy={92} r={11} fill={GOLD} />
      </>}
      ink={<><path d="M-186 -60Q-180 150 -84 184H84Q180 150 186 -60" /><ellipse cy={-60} rx={186} ry={56} /><ellipse cy={-52} rx={160} ry={42} /></>}
    />
  </>
);

/** An arm and a hand that holds the tile by its top edge: fingers behind it, thumb in front */
const Arm = () => (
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
const Fingers = () => (
  <Print
    w={8}
    colour={<path d="M-22 44Q-52 30 -40 -4Q-20 -60 40 -100Q110 -170 200 -190L330 -60Q290 20 226 40Z" fill={SKIN} />}
    ink={<><path d="M-22 44Q-52 30 -40 -4Q-20 -60 40 -100Q110 -170 200 -190" /><path d="M-8 -14Q30 -54 84 -72M28 0Q62 -34 110 -46" /></>}
  />
);
const Thumb = () => (
  <Print
    w={8}
    colour={<>
      <path d="M330 -70Q300 40 236 82Q190 128 146 136Q104 140 100 104Q102 74 146 50Q170 6 196 -60Z" fill={SKIN} />
      <path d="M112 104Q114 86 140 76Q152 92 146 112Q118 126 112 104Z" fill={PAPER} />
    </>}
    ink={<><path d="M330 -70Q300 40 236 82Q190 128 146 136Q104 140 100 104Q102 74 146 50Q170 6 186 -40" /><path d="M112 104Q114 86 140 76Q152 92 146 112" strokeWidth={5} /><path d="M196 62Q214 66 222 80" strokeWidth={5} /></>}
  />
);

/* ----------------------------------------------------------------- scene */

/** Rays in two greens, spreading from one point */
const rays = ([x, y]: P) => <path fill={DEEP} d={Array.from({ length: 22 }, (_, i) => {
  const a = (i / 22) * Math.PI * 2 + 0.06, b = a + Math.PI / 22;
  return line([[x, y], [x + 2400 * Math.cos(a), y + 2400 * Math.sin(a)], [x + 2400 * Math.cos(b), y + 2400 * Math.sin(b)]]);
}).join('')} />;
const star = (at: P, n: number, r: number, inner: number, flat: number) => line(Array.from({ length: n * 2 }, (_, i) => {
  const a = (i / (n * 2)) * Math.PI * 2, far = i % 2 ? inner : r * (1 + wobble(0.16));
  return [at[0] + far * Math.cos(a), at[1] + far * flat * Math.sin(a)] as const;
}));

/** The red dragon's mark */
const Dragon = ({ x = 18, y = 84, scale = 4.2 }) => (
  <g transform={`translate(${x} ${y}) scale(${scale})`} fill="none" stroke={RED} strokeWidth={4.6} strokeLinecap="round" strokeLinejoin="round"><path d="M7 14H33V29H7ZM20 5V42" /></g>
);

const Table = () => (
  <>
      <ellipse cx={960} cy={1226} rx={1290} ry={560} fill={INK} />
      <ellipse cx={960} cy={1214} rx={1280} ry={560} fill={RED} />
      <ellipse cx={960} cy={1236} rx={1262} ry={556} fill={INK} />
      <ellipse cx={956} cy={1240} rx={1256} ry={552} fill={PAPER} />
  </>
);

/** Everything is printed on the same paper. `wear` is how much of it shows through the ink. */
const Sheet = ({ width, height, rays: from, wear = 0.6, children }: { width: number; height: number; rays: P; wear?: number; children: ReactNode }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
    <defs>
      <pattern id="dots" width={13} height={13} patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><circle cx={6.5} cy={6.5} r={3.9} fill={INK} /></pattern>
      {/* Ink that spreads into the paper, then paper that shows through it */}
      <filter id="rough" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves={3} seed={4} /><feDisplacementMap in="SourceGraphic" scale={7} xChannelSelector="R" yChannelSelector="G" /></filter>
      <filter id="worn" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves={2} seed={9} /><feColorMatrix values="0 0 0 0 .965  0 0 0 0 .9  0 0 0 0 .77  0 0 0 -14 4.5" /></filter>
      <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves={2} seed={2} /><feColorMatrix values="0 0 0 0 .1  0 0 0 0 .08  0 0 0 0 .04  0 0 0 .9 -.36" /></filter>
    </defs>
    <g filter="url(#rough)">
      <rect x={-20} y={-20} width={width + 40} height={height + 40} fill={GREEN} />
      {rays(from)}
      {children}
    </g>
    <rect width={width} height={height} filter="url(#worn)" opacity={wear} />
    <rect width={width} height={height} filter="url(#grain)" opacity={0.5} />
  </svg>
);

/** Where the tile lands on the cover */
const HIT: P = [1282, 906];

/** The burst on the icon */
const BURST = star([512, 524], 15, 490, 345, 1);

const pictures: Record<string, () => ReactNode> = {
  cover: () => (
    <Sheet width={1920} height={1080} rays={HIT}>
      <Table />
      <g fill="none" stroke="#dcc190" strokeWidth={6} strokeLinecap="round">
        <path d="M120 960Q260 900 330 930T560 860M690 760Q800 790 900 750T1080 790M1420 760Q1500 800 1600 780M760 1010Q880 960 960 990" />
      </g>
      <path d={star(HIT, 17, 370, 215, 0.42)} fill={INK} transform="translate(9 9)" />
      <path d={star(HIT, 17, 370, 215, 0.42)} fill={GOLD} />
      <path d={star(HIT, 13, 240, 150, 0.4)} fill={RED} />
      <Word text="SG" x={350} y={34} width={310} height={176} slope={-8} />
      <Word text="TABLE" x={340} y={228} width={776} height={196} bend={-10} slope={-22} />
      <Word text="GAMES" x={346} y={438} width={764} height={196} slope={-22} bend={-10} />
      {/* The throw */}
      <path d="M400 992Q560 1030 690 956Q610 900 480 900Z" fill={INK} />
      <g transform="translate(616 852) rotate(16) scale(.88)"><Cup /></g>
      <g fill={INK}><ellipse cx={792} cy={972} rx={86} ry={22} /><ellipse cx={914} cy={872} rx={60} ry={15} /><ellipse cx={940} cy={1036} rx={84} ry={20} /></g>
      <g fill="none" stroke={INK} strokeWidth={7} strokeLinecap="round"><path d="M696 786Q746 738 806 732M704 832Q724 816 750 808" /></g>
      <Die top={5} x={768} y={908} size={50} turn={[32, -36, 6]} />
      <Die top={4} x={896} y={772} size={48} turn={[-38, -32, -22]} />
      <Die top={1} x={926} y={972} size={49} turn={[130, -38, 10]} />
      {/* The slam */}
      <g transform="translate(1178 596) rotate(-9)">
        <Fingers /><Arm />
        <Tile><Dragon /></Tile>
        <Thumb />
      </g>
      <g fill="none" stroke={PAPER} strokeWidth={10} strokeLinecap="round"><path d="M1262 80L1222 210M1336 30L1308 120M1596 560L1540 636M1672 520L1636 566" /></g>
      <g transform="translate(1800 800) rotate(4)"><Kopi /></g>
    </Sheet>
  ),
  background: () => (
    <Sheet width={1920} height={1080} rays={[960, 960]}>
      <g transform="translate(-672 382) scale(1.7 .7)"><Table /></g>
      <path d="M40 1008Q190 1040 300 976Q220 930 110 930Z" fill={INK} />
      <g transform="translate(236 892) rotate(16) scale(.74)"><Cup /></g>
      <g fill={INK}><ellipse cx={392} cy={1010} rx={74} ry={18} /><ellipse cx={536} cy={1044} rx={74} ry={18} /></g>
      <Die top={5} x={374} y={954} size={43} turn={[32, -36, 6]} />
      <Die top={1} x={522} y={986} size={43} turn={[130, -38, 10]} />
      <g transform="translate(1610 130) rotate(-9) scale(.72)">
        <Fingers /><Arm />
        <Tile><Dragon /></Tile>
        <Thumb />
      </g>
      <g fill="none" stroke={PAPER} strokeWidth={9} strokeLinecap="round"><path d="M1524 60L1502 150M1572 16L1556 76M1866 210L1838 262" /></g>
      <g transform="translate(1726 920) rotate(3) scale(.72)"><Kopi /></g>
    </Sheet>
  ),
  icon: () => (
    <Sheet width={1024} height={1024} rays={[512, 520]} wear={0.35}>
      <path d={BURST} fill={INK} transform="translate(14 14)" />
      <path d={BURST} fill={GOLD} />
      <g transform="translate(262 176) rotate(-9) scale(1.85)"><Tile><Dragon x={10} y={28} scale={5} /></Tile></g>
      <g transform="translate(694 694) scale(2.2)">
        <ellipse cx={14} cy={56} rx={82} ry={19} fill={INK} />
        <Die top={5} x={0} y={0} size={49} turn={[32, -36, 6]} />
      </g>
    </Sheet>
  ),
};

seed = 7;
const [name, file] = process.argv.slice(2);
const html = renderToStaticMarkup(<body style={{ margin: 0 }}>{pictures[name]()}</body>);
writeFileSync(file, `<!doctype html><meta charset="utf-8">${html}`);
