/** @jsxRuntime automatic */
/**
 * The pictures for the Discord listing, as old printed labels: a few flat inks, slightly out of line, on rough paper.
 * From the root:
 *   npx tsx --tsconfig apps/web/tsconfig.json docs/listing/art.tsx cover cover.html
 * The first word is a name from `pictures`. Then save the page as a picture in a browser, at 1920 x 1080 for `cover`,
 * `background` and `invite`, or 1024 x 1024 for the rest. Discord also crops the cover to 13:11, so its title and action stay between x = 322 and
 * x = 1598. People's cameras cover the middle of the background, so its art stays at the edges.
 * The lettering, tile and hand are the game's own, from `Print.tsx`. `flying.tsx` draws the cover and the icon.
 */
import { writeFileSync } from 'node:fs';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Arm, DEEP, Fingers, GOLD, GREEN, INK, PAPER, Print, PrintTile as Tile, RED, Thumb, line, reseed, star, word, type P } from '../../apps/web/src/Print.js';
import { Die, LIGHT, hull } from './die.js';
import { Cover, Icon } from './flying.js';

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
      <filter id="worn" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves={2} seed={9} /><feColorMatrix values="0 0 0 0 .93  0 0 0 0 .965  0 0 0 0 .945  0 0 0 -14 4.5" /></filter>
      <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves={2} seed={2} /><feColorMatrix values="0 0 0 0 .1  0 0 0 0 .08  0 0 0 0 .04  0 0 0 .9 -.36" /></filter>
    </defs>
    <g filter="url(#rough)">
      <rect x={-20} y={-20} width={width + 40} height={height + 40} fill={GREEN} />{rays(from)}
      {children}
    </g>
    <rect width={width} height={height} filter="url(#worn)" opacity={wear} />
    <rect width={width} height={height} filter="url(#grain)" opacity={0.5} />
  </svg>
);

/** The burst behind a win */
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
  cover: () => <Cover />,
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
  icon: () => <Icon />,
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
