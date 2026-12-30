import type { ReactNode } from 'react';
import { CAT, EAST, FLOWER, RED, SEASON, WHITE, rankOf, suitOf, type Kind } from '@sg-table-games/mahjong';

/**
 * Every tile face, drawn for this game. The characters are strokes, not a font, so they look the same on every device.
 * Symbols fill a 40 x 40 square. Pictures, for the big tiles in your hand, are 40 x 52 and add a figure in the corner.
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

/** Figures and wind letters, 14 x 20 */
const FIGURES: Record<string, string> = {
  1: 'M2.5 4.5L8 0V20', 2: 'M1 5Q1 0 7 0Q13 0 13 5.5Q13 9 8 13L1 20H13', 3: 'M1 3Q3 0 7 0Q12 0 12 5Q12 9 6 9Q13 9 13 14.5Q13 20 7 20Q2 20 .5 16.5',
  4: 'M10 20V0L0 14H14', 5: 'M12 0H3L2 9Q4 7 7 7Q13 7 13 13.5Q13 20 7 20Q2 20 1 16.5', 6: 'M11 0Q1 4 1 13.5Q1 20 7 20Q13 20 13 14Q13 8.5 7 8.5Q2 8.5 1 13.5',
  7: 'M1 0H13L5 20', 8: 'M7 9Q2 9 2 4.5Q2 0 7 0Q12 0 12 4.5Q12 9 7 9Q1 9 1 14.5Q1 20 7 20Q13 20 13 14.5Q13 9 7 9',
  9: 'M3 20Q13 16 13 6.5Q13 0 7 0Q1 0 1 6Q1 11.5 7 11.5Q12 11.5 13 6.5',
  E: 'M12 0H1V20H12M1 10H10', S: 'M13 3.5Q11 0 7 0Q1 0 1 5Q1 9 7 10Q13 11 13 15Q13 20 7 20Q2 20 .5 16.5', W: 'M0 0L3.5 20L7 5L10.5 20L14 0', N: 'M1 20V0L13 20V0',
};

const Strokes = ({ d, color, width = 3.6 }: { d: string; color: string; width?: number }) => (
  <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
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

/** The centipede's segments, tail first */
const BODY = [[27, 36], [20, 33.5], [15.5, 28], [17.5, 21.5]] as const;

/** Cat, rat, rooster, centipede: one bold shape each, shaded on the right because the light comes from the left */
const ANIMALS = [
  <>
    <path d="M4 3Q5 1 7.5 2.5L15 8H25L32.5 2.5Q35 1 36 3V22Q36 38 20 38Q4 38 4 22Z" fill="#e07a2c" />
    <path d="M25 8L32.5 2.5Q35 1 36 3V22Q36 38 20 38Q31 34 30 20Q29.5 12 25 8Z" fill="#c2571a" />
    <path d="M20 8V14M14.5 9V12.5M25.5 9V12.5" stroke="#8f3c10" strokeWidth={2.6} strokeLinecap="round" />
    <ellipse cx={20} cy={30} rx={9} ry={6.5} fill="#fff3df" />
    <ellipse cx={12.5} cy={21} rx={3} ry={3.8} fill={INK} /><ellipse cx={27.5} cy={21} rx={3} ry={3.8} fill={INK} />
    <circle cx={11.5} cy={19.5} r={1.1} fill="#fff" /><circle cx={26.5} cy={19.5} r={1.1} fill="#fff" />
    <path d="M17 26H23L20 29.5Z" fill={CRIMSON} /><Strokes d="M20 29.5Q19 33 15.5 32M20 29.5Q21 33 24.5 32" color={INK} width={1.6} />
  </>,
  <>
    <circle cx={9} cy={11} r={9} fill="#66717f" /><circle cx={31} cy={11} r={9} fill="#4d5764" />
    <circle cx={9} cy={11} r={5} fill="#f0b4aa" /><circle cx={31} cy={11} r={5} fill="#f0b4aa" />
    <path d="M6 20Q7 8 20 8Q33 8 34 20Q33 29 20 39Q7 29 6 20Z" fill="#7b8794" />
    <path d="M20 8Q33 8 34 20Q33 29 20 39Q29 27 27 17Q25 10 20 8Z" fill="#5f6a77" />
    <circle cx={13.5} cy={20} r={3} fill={INK} /><circle cx={26.5} cy={20} r={3} fill={INK} />
    <circle cx={12.5} cy={19} r={1} fill="#fff" /><circle cx={25.5} cy={19} r={1} fill="#fff" />
    <circle cx={20} cy={35.5} r={3.4} fill="#e58a80" /><Strokes d="M13 31L5 29M13 34L6 36M27 31L35 29M27 34L34 36" color={INK} width={1.3} />
  </>,
  <>
    <path d="M9 15Q3 7 9.5 6Q9 0 15 2.5Q19 -1.5 22 3Q28 1 27 7.5Q31 9 27 15Z" fill={CRIMSON} />
    <path d="M7 20Q7 9 18 9Q29 9 29 20Q29 30 36 39H3Q9 30 7 20Z" fill="#f3ead6" />
    <path d="M18 9Q29 9 29 20Q29 30 36 39H22Q26 30 24 20Q23 11 18 9Z" fill="#dccbaa" />
    <path d="M3 39Q7 33 7.5 28L13 34L18 28L23 34L29.5 28Q31 33 36 39Z" fill="#b8551b" />
    <path d="M27.5 14L39 19.5L27.5 23Z" fill="#eda81c" /><path d="M24 22Q32 23 29 31.5Q22 31 24 22Z" fill={CRIMSON} />
    <circle cx={20.5} cy={17} r={3} fill={INK} /><circle cx={19.6} cy={16} r={1} fill="#fff" />
  </>,
  <>
    <Strokes d="M31 28L27 36L33 39M20 25L20 33.5L14 39M7 24L15.5 28L6 33M27 25L17.5 21.5L7 17" color={BROWN} width={2.4} />
    {BODY.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={5.4} fill={i % 2 ? CRIMSON : '#e0654a'} />)}
    <Strokes d="M17 6Q15 1 9 2M27 6Q29 1 35 2" color={BROWN} width={2.4} />
    <circle cx={22} cy={12} r={9} fill={CRIMSON} />
    <circle cx={18.5} cy={11} r={2.8} fill="#fff" /><circle cx={26} cy={11} r={2.8} fill="#fff" />
    <circle cx={18.8} cy={11.4} r={1.5} fill={INK} /><circle cx={25.7} cy={11.4} r={1.5} fill={INK} />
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

/** The marks for circles and bamboo */
const COIN = (
  <>
    <circle cx={20} cy={20} r={19} fill={BLUE} /><circle cx={20} cy={20} r={14} fill="none" stroke="#fdfaf0" strokeWidth={2.4} />
    {petals(8, <ellipse cx={20} cy={13.6} rx={2} ry={3.6} fill="#fdfaf0" />)}<circle cx={20} cy={20} r={3.4} fill={CRIMSON} />
  </>
);
const CANE = (
  <>
    <path d="M25 15Q27 5 38 4Q38 15 25 18Z" fill="#2f9a57" />
    {[2, 14.5, 27].map((y) => <rect key={y} x={13} y={y} width={13} height={11} rx={3.5} fill={GREEN} />)}
    {[2, 14.5, 27].map((y) => <rect key={y} x={15.5} y={y + 2.5} width={2.6} height={6} rx={1.3} fill="#8fd0a4" />)}
    <path d="M14 27Q3 28 2 17Q13 17 14 27Z" fill="#2f9a57" />
  </>
);

/** One figure or letter in the corner, like the index on a playing card. */
export function Figure({ name }: { name: string | number }) {
  return <svg className="figure" viewBox="-2.5 -2.5 19 25"><Strokes d={FIGURES[name]} color="currentColor" width={4.6} /></svg>;
}

/** The face of a tile in your hand: a figure in the corner and one large mark, like a playing card. */
export function Picture({ kind }: { kind: Kind }) {
  const suit = suitOf(kind);
  const bonus = kind >= FLOWER && kind < CAT;
  const corner = kind < EAST ? rankOf(kind) : bonus ? ((kind - FLOWER) % 4) + 1 : 'ESWN'[kind - EAST];
  const place = !corner ? 'translate(3 9) scale(.85)' : suit < 2 ? 'translate(8.5 20) scale(.7)' : 'translate(7 19.5) scale(.7)';
  return (
    <svg className="picture" viewBox="0 0 40 52">
      {corner && <g transform="translate(4.2 4.4) scale(.7)"><Strokes d={FIGURES[corner]} color={bonus ? (kind < SEASON ? CRIMSON : BLUE) : [BLUE, GREEN, CRIMSON, INK][suit]} width={5} /></g>}
      {kind === 9 ? <g transform="translate(4 3) scale(.87)">{MYNAH}</g> : <g transform={place}>{symbol(kind)}</g>}
    </svg>
  );
}

/** The mark that identifies a tile, with its number written beside it. */
export function Symbol({ kind }: { kind: Kind }) {
  return <svg className="symbol" viewBox="0 0 40 40">{symbol(kind)}</svg>;
}

function symbol(k: Kind): ReactNode {
  if (k < EAST) {
    return [COIN, CANE, <Strokes d={WAN} color={CRIMSON} />][suitOf(k)];
  }
  if (k === WHITE) return <><rect x={6} y={3} width={28} height={34} rx={2} fill="none" stroke={BLUE} strokeWidth={3} /><rect x={12} y={9} width={16} height={22} rx={1} fill="none" stroke={BLUE} strokeWidth={1.8} /></>;
  if (k < FLOWER) return <Strokes d={HONOURS[k - EAST]} color={k < RED ? INK : k === RED ? CRIMSON : GREEN} />;
  if (k < SEASON) return FLOWERS[k - FLOWER];
  if (k < CAT) return SEASONS[k - SEASON];
  return ANIMALS[k - CAT];
}
