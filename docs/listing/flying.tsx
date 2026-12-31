/** @jsxRuntime automatic */
/**
 * The cover: mahjong tiles, Dai Di cards and Chui Niu dice around the title. The icon: a tile in the kopitiam. The title is Londrina Solid (SIL Open Font
 * License), which the page loads from Google Fonts, so save the picture while online. Never stretch the letters to fit.
 */
import type { ReactNode } from 'react';
import { Picture } from '../../apps/web/src/Art.js';
import { INK, Print, PrintTile, RED } from '../../apps/web/src/Print.js';
import { CAT, GREEN as FA, RED as ZHONG } from '../../packages/mahjong/src/tiles.js';
import { Die } from './die.js';
import { Kopitiam } from './kopitiam.js';

const WHITE = '#f4f9f6', LOW = '#ab2a18', MINT = '#93cfb5';
const DICE: [string, string, string, string] = ['#e2563d', RED, LOW, WHITE];

const FIVE_CIRCLES = 4, ONE_BAMBOO = 9, THREE_CHARACTERS = 20;

/** SG TABLE over a larger GAMES, which makes both lines equally wide. Each letter leans a little. `x` is the middle and `y` the top. */
function Title({ x, y, size, tilt }: { x: number; y: number; size: number; tilt: number }) {
  const big = size * 1.45, first = y + size * 0.72, second = y + size * 0.82 + big * 0.72;
  const words = (fill: string, stroke = 0, down = 0) => (
    <g fontFamily="'Londrina Solid'" fontWeight={900} textAnchor="middle" letterSpacing={size * 0.012} strokeLinejoin="round" fill={fill} stroke={stroke ? fill : 'none'} strokeWidth={stroke * size}>
      <text x={x} y={first + down} fontSize={size} rotate="-3 2 0 -2 2 -2 2 -2">SG TABLE</text>
      <text x={x} y={second + down} fontSize={big} rotate="2 -2 1 -2 3">GAMES</text>
    </g>
  );
  return (
    <g transform={`rotate(${tilt} ${x} ${y + size * 0.93})`}>
      <clipPath id="low"><rect x={x - size * 3} y={y + size * 0.4} width={size * 6} height={size * 0.38} /><rect x={x - size * 3} y={second - big * 0.32} width={size * 6} height={size} /></clipPath>
      {Array.from({ length: 12 }, (_, i) => <g key={i}>{words(INK, 0.25, i * 3)}</g>)}
      {words(WHITE, 0.14)}{words(RED)}<g clipPath="url(#low)">{words(LOW)}</g>
    </g>
  );
}

/** A tile by its middle */
const Tile = ({ x, y, turn, size, kind }: { x: number; y: number; turn: number; size: number; kind: number }) => (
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

/** Pieces too far away to make out: the middle, the turn and the size of each */
const FAR: [number, number, number, number][] = [[560, 60, 50, 0.2], [990, 70, -16, 0.34], [1330, 60, 70, 0.22], [1800, 110, -28, 0.42], [70, 380, 62, 0.28], [440, 420, -34, 0.22], [1500, 420, 24, 0.24], [140, 940, 30, 0.44], [540, 960, 12, 0.2], [860, 1000, -52, 0.36], [1290, 1010, 26, 0.24], [1880, 720, 16, 0.3]];

/**
 * Scattered: very different sizes and angles, some running off the edges, with space between the pieces and none touching
 * the title. Overlapping piles looked cluttered, and only three pieces looked stiff.
 */
export const Cover = () => (
  <Paper width={1920} height={1080}>
    {FAR.map(([x, y, turn, size]) => <rect key={x + y} x={-110} y={-156} width={220} height={312} rx={26} fill="#7dbda1" transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`} />)}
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
    <Title x={960} y={317} size={240} tilt={-4} />
  </Paper>
);

/** The red dragon tile in the kopitiam. The room is blurred so that the tile still stands out when the icon is tiny. */
export const Icon = () => (
  <Paper width={1024} height={1024}>
    <filter id="blur" filterUnits="userSpaceOnUse" x={-60} y={-60} width={2040} height={1200}><feGaussianBlur stdDeviation={9} /></filter>
    <g transform="translate(-10 -6) scale(1.0104)">
      <g filter="url(#blur)" transform="translate(-448 0)"><Kopitiam shade={0.2} /></g>
      <g transform="translate(512 500) rotate(-9) scale(2.05) translate(-112 -160)">
        <PrintTile><path d="M7 14H33V29H7ZM20 5V42" transform="translate(18 40) scale(4.2)" fill="none" stroke={RED} strokeWidth={4.6} strokeLinecap="round" strokeLinejoin="round" /></PrintTile>
      </g>
    </g>
  </Paper>
);
