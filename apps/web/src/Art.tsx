import type { ReactNode } from 'react';
import { CAT, EAST, FLOWER, RED, SEASON, WHITE, rankOf, suitOf, type Kind } from '@sg-table-games/mahjong';

/**
 * Every tile face, drawn for this game. The characters are strokes, not a font, so they look the same on every device.
 * Symbols fill a 40 x 40 square. Pictures, for the big tiles in your hand, are 40 x 52.
 */
const BLUE = '#1d4fa3';
const GREEN = '#14713c';
const CRIMSON = '#b3261e';
const INK = '#22262a';
const BROWN = '#8a4b08';

const WAN = 'M5 7H35M14 3V11M26 3V11M11 14H29V24H11ZM11 19H29M20 14V34M6 38V28H34V35Q34 38 31 38M13 35L26 32M24 30L28 36';

/** East, South, West, North, Red, Green. White is a frame. */
const HONOURS = [
  'M6 9H34M20 3V37M10 15H30V26H10ZM10 20.5H30M18 27L6 36M22 27L34 36',
  'M6 8H34M20 3V14M8 37V14H32V34Q32 37 29 37M15 17L17 21M25 17L23 21M13 23H27M13 29H27M20 23V36',
  'M5 6H35M8 14H32V36H8ZM16 6V14Q16 23 11 26M24 6V23H31',
  'M15 4V35M5 14H15M4 32L15 27M25 4V31Q25 35 29 35H35V29M35 11L25 18',
  'M7 12H33V26H7ZM20 3V38',
  'M7 6H16Q14 13 5 17M9 10L13 13M24 4Q26 12 35 16M34 5L28 10M6 20H16V25H7V30H17V35Q17 38 12 37M23 20V23Q23 26 20 27M23 20H31V25H35M21 30H33Q30 36 20 39M23 31Q28 37 35 39',
];

const NUMERALS = [
  'M5 20H35', 'M10 11H30M5 30H35', 'M8 7H32M11 20H29M5 33H35',
  'M6 8H34V33H6ZM15 9V17Q15 23 10 26M24 9V20Q24 24 30 24', 'M7 7H33M19 7L15 34M10 19H28V34M4 34H36',
  'M20 3V10M5 14H35M15 20L7 35M25 20L33 35', 'M5 21L35 14M17 5V29Q17 34 22 34H34V28',
  'M16 8Q15 24 5 34M23 7Q25 24 35 34', 'M5 14H26V30Q26 35 30 35H35V29M15 4V14Q15 28 5 36',
];

const Strokes = ({ d, color, width = 3.6 }: { d: string; color: string; width?: number }) => (
  <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
);

const Dot = ({ x, y, r, color }: { x: number; y: number; r: number; color: string }) => (
  <>
    <circle cx={x} cy={y} r={r * 0.8} fill="none" stroke={color} strokeWidth={r * 0.4} />
    <circle cx={x} cy={y} r={r * 0.28} fill={color} />
  </>
);

/** One length of bamboo, with a joint in the middle. */
const Stick = ({ x, y, h, color, w = 5.4 }: { x: number; y: number; h: number; color: string; w?: number }) => (
  <>
    <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={w / 2.4} fill={color} />
    <rect x={x - w / 2 - 0.9} y={y - 1} width={w + 1.8} height={2} rx={1} fill={color} />
    <rect x={x - 0.6} y={y - h / 2 + 2} width={1.2} height={Math.max(1, h / 2 - 4)} rx={0.6} fill="#fbf7ea" />
  </>
);

const petals = (n: number, petal: ReactNode) =>
  Array.from({ length: n }, (_, i) => <g key={i} transform={`rotate(${(360 / n) * i} 20 20)`}>{petal}</g>);

/** Plum blossom, orchid, chrysanthemum, bamboo */
const FLOWERS = [
  <>{petals(5, <circle cx={20} cy={10.5} r={7} fill={CRIMSON} />)}<circle cx={20} cy={20} r={4.5} fill="#f4c64e" /></>,
  <>
    {petals(3, <ellipse cx={20} cy={10} rx={4} ry={9} fill="#8e3a8c" />)}
    <g transform="rotate(60 20 20)">{petals(3, <ellipse cx={20} cy={11} rx={5.5} ry={7.5} fill="#8e3a8c" opacity={0.72} />)}</g>
    <circle cx={20} cy={20} r={4} fill="#f4c64e" />
  </>,
  <>{petals(12, <ellipse cx={20} cy={9} rx={2.6} ry={8} fill="#b05a00" />)}<circle cx={20} cy={20} r={5} fill={BROWN} /></>,
  <>
    <Strokes d="M17 38V4M14 15H20M14 27H20" color={GREEN} width={4} />
    <path d="M19 13Q27 4 36 5Q32 15 19 15ZM19 25Q29 19 37 23Q31 32 19 27ZM15 21Q8 15 3 18Q6 27 15 24Z" fill={GREEN} />
  </>,
];

/** Spring, summer, autumn, winter */
const SEASONS = [
  <>
    <Strokes d="M20 38V18" color={GREEN} width={4} />
    <path d="M20 22Q4 22 4 6Q20 6 20 22ZM20 18Q21 5 36 5Q36 19 20 20Z" fill={GREEN} />
  </>,
  <>{petals(8, <rect x={18} y={1} width={4} height={8} rx={2} fill="#c2571a" />)}<circle cx={20} cy={20} r={9} fill="#c2571a" /></>,
  <><path d="M20 2L25 11L34 8L32 18L38 23L29 27L28 33L20 30L12 33L11 27L2 23L8 18L6 8L15 11Z" fill={CRIMSON} /><Strokes d="M20 14V39" color={BROWN} width={2.6} /></>,
  <>{petals(6, <Strokes d="M20 20V3M15 6L20 11L25 6" color={BLUE} width={3} />)}</>,
];

/** The centipede's segments, tail first: where each is and which way it faces */
const BODY = [[5, 33, -10], [11, 32, -10], [17, 30, -25], [22, 26, -40], [26, 21, -45], [30, 16, -50], [34, 12, -40]] as const;

/** Cat, rat, rooster, centipede */
const ANIMALS = [
  <>
    <path d="M6 4L16 11H24L34 4V23Q34 37 20 37Q6 37 6 23Z" fill="#c2571a" />
    <circle cx={14} cy={21} r={2.6} fill={INK} /><circle cx={26} cy={21} r={2.6} fill={INK} />
    <Strokes d="M20 26V28Q17 32 14 29M20 28Q23 32 26 29M2 24H9M3 31L10 28M38 24H31M37 31L30 28" color={INK} width={1.8} />
  </>,
  <>
    <circle cx={9} cy={11} r={8} fill="#5b6470" /><circle cx={31} cy={11} r={8} fill="#5b6470" />
    <circle cx={9} cy={11} r={4} fill="#e8a9a0" /><circle cx={31} cy={11} r={4} fill="#e8a9a0" />
    <path d="M7 18Q9 9 20 9Q31 9 33 18Q31 28 20 38Q9 28 7 18Z" fill="#5b6470" />
    <circle cx={14.5} cy={20} r={2.4} fill="#fff" /><circle cx={25.5} cy={20} r={2.4} fill="#fff" /><circle cx={20} cy={35.5} r={3} fill="#e8a9a0" />
  </>,
  <>
    <path d="M11 13Q8 4 14 6Q16 0 20 5Q25 1 26 7Q31 7 27 14Z" fill={CRIMSON} />
    <path d="M10 21Q10 10 19 10Q28 10 28 20Q28 28 35 38H7Q12 30 10 21Z" fill="#b05a00" />
    <path d="M27 16L38 20L27 24Z" fill="#e0a100" /><path d="M23 24Q30 25 26 33Q20 32 23 24Z" fill={CRIMSON} />
    <circle cx={21} cy={17} r={2.4} fill={INK} />
  </>,
  <>
    {BODY.map(([x, y, turn], i) => (
      <g key={i} transform={`translate(${x} ${y}) rotate(${turn})`}>
        <Strokes d="M0 0L-2 -8.5M0 0L-2 8.5" color={BROWN} width={2} />
        <circle r={i === BODY.length - 1 ? 5.4 : 4.2} fill={i % 2 ? '#d4553f' : CRIMSON} />
      </g>
    ))}
    <Strokes d="M33 9L32 2M37 10L39 4" color={BROWN} width={2} /><circle cx={35.5} cy={12} r={1.5} fill="#fff" />
  </>,
];

/** A mynah, for 1 bamboo */
const MYNAH = (
  <>
    <path d="M10 45L4 50L15 48Q30 46 31 32Q32 26 29 21Q25 15 19 18Q14 21 15 27Q9 34 10 45Z" fill={INK} />
    <path d="M13 44Q13 35 19 30Q24 34 22 41Q18 45 13 44Z" fill={GREEN} />
    <path d="M29 21L37 24L30 27Z" fill="#e0a100" /><circle cx={25.5} cy={23} r={2.6} fill="#e0a100" /><circle cx={25.8} cy={23} r={1.2} fill={INK} />
    <Strokes d="M19 47V51M24 45V51" color="#e0a100" width={1.8} />
  </>
);

/** Where the dots or sticks go: rows of positions from 0 to 1 */
const spread = (...rows: number[][]) => rows.flatMap((xs, y) => xs.map((x) => [x, rows.length === 1 ? 0.5 : y / (rows.length - 1)] as const));
const PAIR = [0.12, 0.88];
const THREE = [0, 0.5, 1];
const FOUR = [0, 0.333, 0.667, 1];
const DOTS = [
  spread([0.5]), spread([0.5], [0.5]), spread([0], [0.5], [1]), spread(PAIR, PAIR), spread(PAIR, [0.5], PAIR), spread(PAIR, PAIR, PAIR),
  [[0, 0], [0.5, 0.17], [1, 0.34], [0.12, 0.67], [0.88, 0.67], [0.12, 1], [0.88, 1]] as const, spread(PAIR, PAIR, PAIR, PAIR), spread(THREE, THREE, THREE),
];
const STICKS = [
  [], spread([0.5], [0.5]), spread([0.5], PAIR), spread(PAIR, PAIR), [...spread(PAIR, PAIR), [0.5, 0.5] as const], spread(THREE, THREE),
  spread([0.5], THREE, THREE), spread(FOUR, FOUR), spread(THREE, THREE, THREE),
];

function dots(rank: number) {
  const r = [11, 7.5, 6.2, 6.2, 5.8, 5.4, 4.7, 4.5, 5.2][rank - 1];
  const spots = DOTS[rank - 1];
  return spots.map(([x, y], i) => {
    const color = i === (spots.length - 1) / 2 ? CRIMSON : i % 2 ? GREEN : BLUE;
    return <Dot key={i} x={3 + r + x * (34 - 2 * r)} y={17 + r + y * (34 - 2 * r)} r={r} color={color} />;
  });
}

function sticks(rank: number) {
  if (rank === 1) return MYNAH;
  const rows = rank === 7 || rank === 9 ? 3 : 2;
  const h = 34 / rows - 1;
  return STICKS[rank - 1].map(([x, y], i) => {
    const middle = (rank === 5 && x === 0.5) || (rank === 7 && y === 0) || (rank === 9 && x === 0.5);
    return <Stick key={i} x={7 + x * 26} y={17 + h / 2 + y * (34 - h)} h={h} w={rows === 3 ? 4.2 : 5.4} color={middle ? CRIMSON : GREEN} />;
  });
}

/** The full face of a dots, bamboo or characters tile. */
export function SuitPicture({ kind }: { kind: Kind }) {
  const rank = rankOf(kind);
  const suit = suitOf(kind);
  return (
    <svg className="picture" viewBox="0 0 40 52">
      <text x={1} y={14} fontSize={17} fontWeight={700} fill={[BLUE, GREEN, CRIMSON][suit]}>{rank}</text>
      {suit === 0 && dots(rank)}
      {suit === 1 && sticks(rank)}
      {suit === 2 && (
        <>
          <g transform="translate(15 1) scale(.47)"><Strokes d={NUMERALS[rank - 1]} color={INK} width={5} /></g>
          <g transform="translate(4 20) scale(.8)"><Strokes d={WAN} color={CRIMSON} /></g>
        </>
      )}
    </svg>
  );
}

/** The mark that identifies a tile, with its number written beside it. */
export function Symbol({ kind }: { kind: Kind }) {
  return <svg className="symbol" viewBox="0 0 40 40">{symbol(kind)}</svg>;
}

function symbol(k: Kind): ReactNode {
  if (k < EAST) {
    return [<Dot x={20} y={20} r={17} color={BLUE} />, <Stick x={20} y={20} h={38} w={14} color={GREEN} />, <Strokes d={WAN} color={CRIMSON} />][suitOf(k)];
  }
  if (k === WHITE) return <><rect x={6} y={3} width={28} height={34} rx={2} fill="none" stroke={BLUE} strokeWidth={3} /><rect x={12} y={9} width={16} height={22} rx={1} fill="none" stroke={BLUE} strokeWidth={1.8} /></>;
  if (k < FLOWER) return <Strokes d={HONOURS[k - EAST]} color={k < RED ? INK : k === RED ? CRIMSON : GREEN} />;
  if (k < SEASON) return FLOWERS[k - FLOWER];
  if (k < CAT) return SEASONS[k - SEASON];
  return ANIMALS[k - CAT];
}
