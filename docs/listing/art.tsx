/** @jsxRuntime automatic */
/**
 * The pictures for the Discord listing, as old printed labels: a few flat inks, slightly out of line, on rough paper.
 * From the root:
 *   npx tsx --tsconfig apps/web/tsconfig.json docs/listing/art.tsx cover cover.html
 * The first word is `cover`, `background` or `icon`. Then save the page as a picture in a browser, at 1920 x 1080, or
 * 1024 x 1024 for the icon. Discord also crops the cover to 13:11, so its title and action stay between x = 322 and
 * x = 1598. People's cameras cover the middle of the background, so its art stays at the edges.
 * The lettering, tile and hand are the game's own, from `Print.tsx`.
 */
import { writeFileSync } from 'node:fs';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Arm, DEEP, Fingers, GOLD, GREEN, INK, PAPER, Print, PrintTile as Tile, RED, Thumb, line, reseed, star, word, type P } from '../../apps/web/src/Print.js';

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

/* ----------------------------------------------------------------- scene */

/** Rays in two greens, spreading from one point */
const rays = ([x, y]: P) => <path fill={DEEP} d={Array.from({ length: 22 }, (_, i) => {
  const a = (i / 22) * Math.PI * 2 + 0.06, b = a + Math.PI / 22;
  return line([[x, y], [x + 2400 * Math.cos(a), y + 2400 * Math.sin(a)], [x + 2400 * Math.cos(b), y + 2400 * Math.sin(b)]]);
}).join('')} />;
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
      {word({ text: 'SG', x: 350, y: 34, width: 310, height: 176, slope: -8 })}
      {word({ text: 'TABLE', x: 340, y: 228, width: 776, height: 196, bend: -10, slope: -22 })}
      {word({ text: 'GAMES', x: 346, y: 438, width: 764, height: 196, slope: -22, bend: -10 })}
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

reseed(7);
const [name, file] = process.argv.slice(2);
const html = renderToStaticMarkup(<body style={{ margin: 0 }}>{pictures[name]()}</body>);
writeFileSync(file, `<!doctype html><meta charset="utf-8">${html}`);
