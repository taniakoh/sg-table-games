/** @jsxRuntime automatic */
/**
 * The pictures for the Discord listing, as old printed labels: a few flat inks, slightly out of line, on rough paper.
 * From the root:
 *   npx tsx --tsconfig apps/web/tsconfig.json docs/listing/art.tsx cover cover.html
 * The first word is a name from `pictures`. Then save the page as a picture in a browser, at 1920 x 1080 for `cover`,
 * `background` and `invite`, or 1024 x 1024 for the rest. Discord also crops the cover to 13:11, so its title and action stay between x = 322 and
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

/** How far a shadow runs along the table for each unit of height: to the right, and towards the viewer */
const LIGHT: P = [0.62, 0.12];

/** The outline around a set of points */
function hull(points: P[]): P[] {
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
function Die({ top, x, y, size, turn, air }: { top: number; x: number; y: number; size: number; turn: [number, number, number]; air?: boolean }) {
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
  const tone = (m: readonly number[]) => { const [mx, my] = spin(m); return my < -0.5 * size ? PAPER : mx < 0 ? '#f0d49a' : GOLD; };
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

/** The shadow of one round end of the cup: where it touches the table, and its radius. The table is seen from above at a slant. */
const round = ([x, y]: P, r: number) => Array.from({ length: 24 }, (_, i): P => {
  const a = (i * Math.PI) / 12, height = r * (1 + Math.sin(a));
  return [x + r * 0.4 * Math.cos(a) + height * LIGHT[0], y - r * 0.3 * Math.cos(a) + height * LIGHT[1] * 0.59];
});
/** The cup lying on the table, with its shadow */
const CupAt = ({ x, y, scale }: { x: number; y: number; scale: number }) => (
  <>
    <path transform={`translate(${x} ${y}) scale(${scale})`} d={line(hull([...round([-41, 106], 128), ...round([-319, -6], 92)]))} fill={INK} />
    <g transform={`translate(${x} ${y}) rotate(16) scale(${scale})`}><Cup /></g>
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

/** A hand slamming a tile onto the table. `at` is the tile's top left corner. */
const Slam = ({ at: [x, y], scale }: { at: P; scale: number }) => {
  const hit: P = [x + 136 * scale, y + 306 * scale];
  return (
    <>
      <path d={star(hit, 17, 370 * scale, 215 * scale, 0.42)} fill={INK} transform="translate(9 9)" />
      <path d={star(hit, 17, 370 * scale, 215 * scale, 0.42)} fill={GOLD} />
      <path d={star(hit, 13, 240 * scale, 150 * scale, 0.4)} fill={RED} />
      <g transform={`translate(${x} ${y}) rotate(-9) scale(${scale})`}>
        <Fingers /><Arm />
        <Tile><Dragon /></Tile>
        <Thumb />
      </g>
    </>
  );
};

/** Steam from a hot drink */
const Steam = () => (
  <g fill="none" strokeLinecap="round">{[INK, PAPER].map((c, i) => (
    <path key={c} stroke={c} strokeWidth={i ? 15 : 31} d="M-86 0Q-126 -50 -86 -100T-86 -200M0 -30Q-40 -80 0 -130T0 -230M86 0Q46 -50 86 -100T86 -200" />
  ))}</g>
);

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
      <CupAt x={616} y={852} scale={0.88} />
      <ellipse cx={926} cy={870} rx={60} ry={17} fill={INK} />
      <g fill="none" stroke={INK} strokeWidth={7} strokeLinecap="round"><path d="M696 786Q746 738 806 732M704 832Q724 816 750 808" /></g>
      <Die top={5} x={768} y={908} size={50} turn={[32, -36, 6]} />
      <Die top={4} x={896} y={772} size={48} turn={[-38, -32, -22]} air />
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
      <CupAt x={236} y={892} scale={0.74} />
      <Die top={5} x={374} y={954} size={43} turn={[32, -36, 6]} />
      <Die top={1} x={522} y={986} size={43} turn={[130, -38, 10]} />
      <g transform="translate(1610 130) rotate(-9) scale(.72)">
        <Fingers /><Arm />
        <Tile><Dragon /></Tile>
        <Thumb />
      </g>
      <g fill="none" stroke={PAPER} strokeWidth={9} strokeLinecap="round"><path d="M1506 64L1484 154M1530 14L1516 70M1866 210L1838 262" /></g>
      <g transform="translate(1726 920) rotate(3) scale(.72)"><Kopi /></g>
    </Sheet>
  ),
  icon: () => (
    <Sheet width={1024} height={1024} rays={[512, 520]} wear={0.35}>
      <path d={BURST} fill={INK} transform="translate(14 14)" />
      <path d={BURST} fill={GOLD} />
      <g transform="translate(262 176) rotate(-9) scale(1.85)"><Tile><Dragon x={10} y={28} scale={5} /></Tile></g>
      <g transform="translate(694 694) scale(2.2)">
        <Die top={5} x={0} y={0} size={49} turn={[32, -36, 6]} />
      </g>
    </Sheet>
  ),
  /** Shown with an invite in chat */
  invite: () => (
    <Sheet width={1920} height={1080} rays={[1400, 860]}>
      <Table />
      {word({ text: 'COME', x: 230, y: 60, width: 850, height: 290, bend: -10, slope: -24 })}
      {word({ text: 'LAH', x: 300, y: 385, width: 690, height: 290, bend: -10, slope: -20 })}
      <g transform="translate(360 856) rotate(-3) scale(.86)"><Kopi /></g>
      <Slam at={[1240, 490]} scale={1.22} />
      <Die top={5} x={760} y={858} size={50} turn={[32, -36, 6]} />
      <Die top={1} x={910} y={946} size={51} turn={[130, -38, 10]} />
    </Sheet>
  ),
  'invite-square': () => (
    <Sheet width={1024} height={1024} rays={[600, 860]}>
      <g transform="translate(-448 40)"><Table /></g>
      {word({ text: 'COME', x: 50, y: 40, width: 560, height: 200, bend: -8, slope: -16 })}
      {word({ text: 'LAH', x: 56, y: 268, width: 410, height: 200, bend: -8, slope: -14 })}
      <Slam at={[580, 566]} scale={0.98} />
      <Die top={5} x={150} y={850} size={46} turn={[32, -36, 6]} />
      <Die top={1} x={274} y={926} size={47} turn={[130, -38, 10]} />
    </Sheet>
  ),
  /** Rich Presence: waiting for players */
  lobby: () => (
    <Sheet width={1024} height={1024} rays={[512, 520]} wear={0.45}>
      <g transform="translate(-448 -20)"><Table /></g>
      <g transform="translate(512 330)"><Steam /></g>
      <g transform="translate(500 610) scale(1.36)"><Kopi /></g>
    </Sheet>
  ),
  /** Rich Presence: playing a hand */
  mahjong: () => (
    <Sheet width={1024} height={1024} rays={[500, 860]} wear={0.45}>
      <g transform="translate(-448 -20)"><Table /></g>
      <Slam at={[340, 420]} scale={1.36} />
    </Sheet>
  ),
  /** Rich Presence: someone won */
  hu: () => (
    <Sheet width={1024} height={1024} rays={[512, 520]} wear={0.35}>
      <path d={BURST} fill={INK} transform="translate(14 14)" />
      <path d={BURST} fill={GOLD} />
      {word({ text: 'HU', x: 236, y: 176, width: 560, height: 350, slope: -14 })}
      {[-1, 0, 1].map((i) => <g key={i} transform={`translate(${512 + i * 190} ${742 + Math.abs(i) * 16}) rotate(${i * 7}) scale(.8) translate(-110 -156)`}><Tile><Dragon x={10} y={28} scale={5} /></Tile></g>)}
    </Sheet>
  ),
};

reseed(7);
const [name, file] = process.argv.slice(2);
const html = renderToStaticMarkup(<body style={{ margin: 0 }}>{pictures[name]()}</body>);
writeFileSync(file, `<!doctype html><meta charset="utf-8">${html}`);
