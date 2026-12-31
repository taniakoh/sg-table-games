/** @jsxRuntime automatic */
/**
 * The pictures for the Discord listing: mahjong tiles, Dai Di cards and Chui Niu dice on mint, or one thing in the kopitiam. The title is Londrina Solid (SIL Open Font
 * License), which the page loads from Google Fonts, so save the picture while online. Never stretch the letters to fit.
 */
import type { ReactNode } from 'react';
import { Picture } from '../../apps/web/src/Art.js';
import { INK, Print, PrintTile, RED } from '../../apps/web/src/Print.js';
import { CAT, GREEN as FA, RED as ZHONG } from '../../packages/mahjong/src/tiles.js';
import { Die } from './die.js';
import { Kopitiam } from './kopitiam.js';

export const WHITE = '#f4f9f6', LOW = '#ab2a18', MINT = '#93cfb5', FAR = '#7dbda1';
export const DICE: [string, string, string, string] = ['#e2563d', RED, LOW, WHITE];

const FIVE_CIRCLES = 4, ONE_BAMBOO = 9, THREE_CHARACTERS = 20;

/** How each letter of a line leans */
const LEAN = ['-3 2 0 -2 2 -2 2 -2', '2 -2 1 -2 3'];
/** One or two lines. The second is `grow` times larger, which makes SG TABLE and GAMES equally wide. `x` is the middle and `y` the top. `paint` is the letters, their lower half and the edge round them. */
export function Title({ lines, x, y, size, tilt, grow = 1.45, paint = [RED, LOW, WHITE] }: { lines: string[]; x: number; y: number; size: number; tilt: number; grow?: number; paint?: [string, string, string] }) {
  const big = size * grow, rows = [{ size, at: y + size * 0.72 }, { size: big, at: y + size * 0.82 + big * 0.72 }].slice(0, lines.length);
  const words = (fill: string, stroke = 0, down = 0) => (
    <g fontFamily="'Londrina Solid'" fontWeight={900} textAnchor="middle" letterSpacing={size * 0.012} strokeLinejoin="round" fill={fill} stroke={stroke ? fill : 'none'} strokeWidth={stroke * size}>
      {rows.map((row, n) => <text key={n} x={x} y={row.at + down} fontSize={row.size} rotate={LEAN[n]}>{lines[n]}</text>)}
    </g>
  );
  return (
    <g transform={`rotate(${tilt} ${x} ${y + size * 0.93})`}>
      <clipPath id="low"><rect x={x - size * 3} y={y + size * 0.4} width={size * 6} height={size * 0.38} />{rows[1] && <rect x={x - size * 3} y={rows[1].at - big * 0.32} width={size * 6} height={size} />}</clipPath>
      {Array.from({ length: 12 }, (_, n) => <g key={n}>{words(INK, 0.25, n * 3)}</g>)}
      {words(paint[2], 0.14)}{words(paint[0])}<g clipPath="url(#low)">{words(paint[1])}</g>
    </g>
  );
}

/** A tile by its middle */
export const Tile = ({ x, y, turn, size, kind }: { x: number; y: number; turn: number; size: number; kind: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size}) translate(-112 -160)`}>
    <PrintTile><svg x={8} y={4} width={204} height={278}><Picture kind={kind} /></svg></PrintTile>
  </g>
);
const SUITS = {
  spade: 'M0 -50C10 -30 46 -10 46 18C46 40 20 46 8 28Q10 44 20 52H-20Q-10 44 -8 28C-20 46 -46 40 -46 18C-46 -10 -10 -30 0 -50Z',
  heart: 'M0 48C-12 28 -48 6 -48 -20C-48 -48 -12 -52 0 -26C12 -52 48 -48 48 -20C48 6 12 28 0 48Z',
  diamond: 'M0 -52Q16 -22 40 0Q16 22 0 52Q-16 22 -40 0Q-16 -22 0 -52Z',
  club: 'M-8 20A24 24 0 1 1 -20 -16A24 24 0 1 1 20 -16A24 24 0 1 1 8 20Q10 42 20 52H-20Q-10 42 -8 20Z',
};
/** A playing card by its middle. In Dai Di the 2 of spades is the highest card and the 3 of diamonds the lowest. */
function Card({ x, y, turn, size, suit, rank }: { x: number; y: number; turn: number; size: number; suit: keyof typeof SUITS; rank: string }) {
  const colour = suit === 'heart' || suit === 'diamond' ? RED : INK;
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size}) translate(-112 -160)`}>
      <rect x={10} y={12} width={220} height={312} rx={24} fill={INK} />
      <Print colour={<rect width={220} height={312} rx={24} fill={WHITE} />} ink={<rect width={220} height={312} rx={24} />} />
      <text x={38} y={76} textAnchor="middle" fontFamily="'Londrina Solid'" fontWeight={900} fontSize={84} fill={colour}>{rank}</text>
      <path d={SUITS[suit]} fill={colour} transform="translate(38 112) scale(.46)" />
      <path d={SUITS[suit]} fill={colour} transform="translate(122 184) scale(1.42)" />
    </g>
  );
}
const Paper = ({ width, height, children }: { width: number; height: number; children: ReactNode }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
    <style>{"@import url('https://fonts.googleapis.com/css2?family=Londrina+Solid:wght@900&display=block');"}</style>
    <filter id="rough" filterUnits="userSpaceOnUse" x={0} y={0} width={width} height={height}><feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves={3} seed={4} /><feDisplacementMap in="SourceGraphic" scale={5} xChannelSelector="R" yChannelSelector="G" /></filter>
    <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves={2} seed={2} /><feColorMatrix values="0 0 0 0 .1  0 0 0 0 .08  0 0 0 0 .04  0 0 0 .9 -.36" /></filter>
    <rect width={width} height={height} fill={MINT} />
    <g filter="url(#rough)">{children}</g>
    <rect width={width} height={height} filter="url(#grain)" opacity={0.3} />
  </svg>
);

export type Speck = [number, number, number, number];
/** Pieces too far away to make out: the middle, the turn and the size of each */
export const Specks = ({ at }: { at: Speck[] }) => <>{at.map(([x, y, turn, size]) => <rect key={x + y} x={-110} y={-156} width={220} height={312} rx={26} fill={FAR} transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`} />)}</>;
const AROUND: Speck[] = [[560, 60, 50, 0.2], [990, 70, -16, 0.34], [1330, 60, 70, 0.22], [1800, 110, -28, 0.42], [70, 380, 62, 0.28], [440, 420, -34, 0.22], [1500, 420, 24, 0.24], [140, 940, 30, 0.44], [540, 960, 12, 0.2], [860, 1000, -52, 0.36], [1290, 1010, 26, 0.24], [1880, 720, 16, 0.3]];

/**
 * Scattered: very different sizes and angles, some running off the edges, with space between the pieces and none touching
 * the title. Overlapping piles looked cluttered, and only three pieces looked stiff.
 */
export const Cover = () => (
  <Paper width={1920} height={1080}>
    <Specks at={AROUND} />
    <Card x={304} y={122} turn={-24} size={1.15} rank="2" suit="spade" />
    <Die top={5} x={664} y={132} size={34} turn={[32, -36, 6]} paint={DICE} />
    <Tile x={858} y={146} turn={38} size={0.46} kind={FA} />
    <Card x={1146} y={120} turn={-72} size={0.54} rank="K" suit="heart" />
    <Tile x={1514} y={128} turn={28} size={0.78} kind={ONE_BAMBOO} />
    <Card x={1800} y={432} turn={66} size={1.3} rank="A" suit="club" />
    <Die top={4} x={1548} y={650} size={42} turn={[-38, -32, -22]} paint={DICE} />
    <Card x={1800} y={870} turn={-36} size={0.6} rank="3" suit="diamond" />
    <Tile x={1506} y={940} turn={12} size={0.92} kind={CAT} />
    <Tile x={1130} y={950} turn={-24} size={0.4} kind={THREE_CHARACTERS} />
    <Tile x={690} y={980} turn={-68} size={0.56} kind={FIVE_CIRCLES} />
    <Die top={1} x={410} y={976} size={74} turn={[28, -34, 14]} paint={DICE} />
    <Tile x={196} y={630} turn={19} size={1.16} kind={ZHONG} />
    <Title lines={['SG TABLE', 'GAMES']} x={960} y={317} size={240} tilt={-4} />
  </Paper>
);

/**
 * Across the top of the app's page, 17:6. Mahjong only, because it is the one game to play so far; its dice pick the dealer.
 * Discord may put the icon over the lower left, so nothing that matters goes there.
 */
export const Banner = () => (
  <Paper width={2040} height={720}>
    <Specks at={[[500, 70, 50, 0.22], [60, 330, -16, 0.26], [560, 600, 30, 0.24], [1500, 70, 70, 0.22], [1480, 640, -28, 0.26], [1990, 330, 16, 0.3], [1000, 40, 24, 0.18]]} />
    <Tile x={196} y={176} turn={-19} size={0.98} kind={ZHONG} />
    <Die top={5} x={420} y={140} size={40} turn={[32, -36, 6]} paint={DICE} />
    <Tile x={448} y={410} turn={16} size={0.74} kind={FIVE_CIRCLES} />
    <Tile x={170} y={620} turn={-62} size={0.66} kind={THREE_CHARACTERS} />
    <Tile x={1630} y={214} turn={-14} size={0.84} kind={ONE_BAMBOO} />
    <Tile x={1886} y={150} turn={34} size={0.58} kind={FA} />
    <Tile x={1840} y={520} turn={13} size={1.06} kind={CAT} />
    <Die top={4} x={1590} y={550} size={46} turn={[-38, -32, -22]} paint={DICE} />
    <Title lines={['SG TABLE', 'GAMES']} x={1020} y={138} size={220} tilt={-4} />
  </Paper>
);

/** The kopitiam, blurred so that what is in front of it still stands out when the picture is tiny */
const Room = ({ children }: { children: ReactNode }) => (
  <Paper width={1024} height={1024}>
    <filter id="blur" filterUnits="userSpaceOnUse" x={-60} y={-60} width={2040} height={1200}><feGaussianBlur stdDeviation={9} /></filter>
    <g transform="translate(-10 -6) scale(1.0104)">
      <g filter="url(#blur)" transform="translate(-448 0)"><Kopitiam shade={0.2} /></g>
      {children}
    </g>
  </Paper>
);

/** One piece from each game. The tile is the largest, so that it still reads at 32 px, and all three fit in a round crop. */
export const Icon = () => (
  <Room>
    <g transform="translate(544 508) scale(0.9) translate(-512 -512)">
      <Card x={296} y={400} turn={-24} size={1.36} rank="2" suit="spade" />
      <g transform="translate(580 500) rotate(5) scale(2.05) translate(-112 -160)">
        <PrintTile><path d="M7 14H33V29H7ZM20 5V42" transform="translate(18 40) scale(4.2)" fill="none" stroke={RED} strokeWidth={4.6} strokeLinecap="round" strokeLinejoin="round" /></PrintTile>
      </g>
      <Die top={5} x={262} y={806} size={86} turn={[32, -36, 6]} paint={DICE} />
    </g>
  </Room>
);

/** A cup of kopi on its saucer, 600 wide. `x` and `y` are the middle of the cup. */
const Kopi = ({ x, y, size }: { x: number; y: number; size: number }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`} stroke={INK} strokeWidth={13} strokeLinejoin="round" strokeLinecap="round">
    <ellipse cx={20} cy={200} rx={296} ry={92} fill={INK} /><ellipse cy={172} rx={296} ry={90} fill={WHITE} /><ellipse cx={14} cy={182} rx={186} ry={46} fill="#b9ccc3" stroke="none" />
    <path d="M176 -28C290 -50 282 100 146 92" fill="none" strokeWidth={56} /><path d="M176 -28C290 -50 282 100 146 92" fill="none" stroke={WHITE} strokeWidth={31} />
    <path d="M-186 -60Q-180 150 -84 184H84Q180 150 186 -60Z" fill={WHITE} /><path d="M96 176Q172 130 178 -20Q140 120 40 178Z" fill="#cddcd5" stroke="none" />
    <ellipse cy={-60} rx={186} ry={56} fill={WHITE} /><ellipse cy={-52} rx={158} ry={41} fill="#5a2a17" strokeWidth={9} /><path d="M-116 -46Q-62 -25 -4 -25" stroke="#9a5a3c" strokeWidth={10} fill="none" />
    <g strokeWidth={7}><path d="M-132 62Q-102 20 -66 56Q-94 84 -132 62ZM14 74Q40 28 82 62Q52 96 14 74Z" fill="#1f6350" />{[0, 72, 144, 216, 288].map((turn) => <ellipse key={turn} cx={-26} cy={64} rx={17} ry={24} fill={RED} transform={`rotate(${turn} -26 90)`} />)}<circle cx={-26} cy={90} r={11} fill={WHITE} /></g>
  </g>
);

/** Shown behind the game. People's cameras cover the middle, so everything stays at the edges. */
export const Background = () => (
  <Paper width={1920} height={1080}>
    <Specks at={[[360, 330, 50, 0.22], [640, 50, -16, 0.26], [1330, 60, 70, 0.24], [1580, 330, -28, 0.24], [60, 470, 62, 0.3], [330, 700, 30, 0.24], [860, 1030, -52, 0.26], [1600, 640, 26, 0.22], [1870, 830, 16, 0.32]]} />
    <Card x={164} y={150} turn={-24} size={1.1} rank="2" suit="spade" />
    <Tile x={468} y={106} turn={38} size={0.46} kind={FA} />
    <Die top={5} x={1500} y={96} size={38} turn={[32, -36, 6]} paint={DICE} />
    <Tile x={1752} y={176} turn={24} size={0.94} kind={ONE_BAMBOO} />
    <Card x={1830} y={560} turn={66} size={0.94} rank="A" suit="club" />
    <Tile x={1650} y={920} turn={12} size={0.96} kind={CAT} />
    <Tile x={1364} y={1000} turn={-24} size={0.42} kind={THREE_CHARACTERS} />
    <Card x={612} y={1004} turn={-68} size={0.5} rank="K" suit="heart" />
    <Die top={1} x={374} y={960} size={60} turn={[28, -34, 14]} paint={DICE} />
    <Tile x={136} y={790} turn={19} size={1.04} kind={ZHONG} />
  </Paper>
);

/** Shown with an invite in chat */
export const Invite = () => (
  <Paper width={1920} height={1080}>
    <Specks at={[[420, 60, 50, 0.24], [1240, 70, -16, 0.26], [1370, 300, 70, 0.22], [1850, 330, -28, 0.36], [90, 470, 62, 0.3], [560, 720, 30, 0.22], [900, 1020, -52, 0.28], [1500, 560, 26, 0.26]]} />
    <Card x={250} y={176} turn={-22} size={1.12} rank="2" suit="spade" />
    <Die top={5} x={570} y={126} size={42} turn={[32, -36, 6]} paint={DICE} />
    <Card x={960} y={118} turn={-70} size={0.46} rank="K" suit="heart" />
    <Tile x={1590} y={196} turn={25} size={1.02} kind={ONE_BAMBOO} />
    <Tile x={432} y={500} turn={-34} size={0.5} kind={FIVE_CIRCLES} />
    <Die top={4} x={1780} y={560} size={58} turn={[-38, -32, -22]} paint={DICE} />
    <Kopi x={306} y={790} size={0.88} />
    <Tile x={1128} y={996} turn={-24} size={0.36} kind={THREE_CHARACTERS} />
    <Tile x={1540} y={852} turn={-11} size={1.12} kind={CAT} />
    <Title lines={['COME', 'LAH']} x={960} y={266} size={300} tilt={-4} />
  </Paper>
);
export const InviteSquare = () => (
  <Paper width={1024} height={1024}>
    <Specks at={[[300, 60, 50, 0.22], [930, 420, -16, 0.24], [80, 640, 62, 0.24], [470, 960, 30, 0.22]]} />
    <Card x={128} y={148} turn={-22} size={0.84} rank="2" suit="spade" />
    <Die top={5} x={468} y={104} size={36} turn={[32, -36, 6]} paint={DICE} />
    <Tile x={868} y={158} turn={25} size={0.8} kind={ONE_BAMBOO} />
    <Tile x={96} y={480} turn={-34} size={0.4} kind={FIVE_CIRCLES} />
    <Kopi x={214} y={856} size={0.56} />
    <Die top={1} x={612} y={914} size={40} turn={[28, -34, 14]} paint={DICE} />
    <Tile x={890} y={868} turn={-11} size={0.8} kind={CAT} />
    <Title lines={['COME', 'LAH']} x={506} y={282} size={220} tilt={-4} />
  </Paper>
);

/** Rich Presence: waiting for players */
export const Lobby = () => (
  <Room>
    <g fill="none" strokeLinecap="round">{[[INK, 44], [WHITE, 20]].map(([colour, width]) => <path key={colour} stroke={colour as string} strokeWidth={width} d="M396 420Q356 360 396 300T396 190M500 390Q460 330 500 260T500 130M604 420Q564 360 604 300T604 190" />)}</g>
    <Kopi x={490} y={610} size={1.42} />
  </Room>
);
/** Rich Presence: playing a hand */
export const Playing = () => (
  <Room>
    <Tile x={286} y={520} turn={-17} size={1.5} kind={ONE_BAMBOO} />
    <Tile x={738} y={526} turn={16} size={1.5} kind={FIVE_CIRCLES} />
    <Tile x={510} y={500} turn={-2} size={1.85} kind={CAT} />
  </Room>
);
/** Rich Presence: someone won */
export const Won = () => (
  <Paper width={1024} height={1024}>
    <Specks at={[[110, 130, 24, 0.4], [900, 110, -28, 0.46], [80, 520, 62, 0.32], [950, 500, 16, 0.36]]} />
    <Title lines={['HU']} x={512} y={92} size={580} tilt={-4} />
    {[-1, 0, 1].map((n) => <Tile key={n} x={512 + n * 262} y={818 + Math.abs(n) * 14} turn={n * 8} size={0.94} kind={ZHONG} />)}
  </Paper>
);
