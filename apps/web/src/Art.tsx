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

const ORANGE = '#dc7030', SCARLET = '#cf3a22', TERRACOTTA = '#c2571a', GREY = '#76828f', PINK = '#eda593', CREAM = '#fff6e2';

/** A flat colour inside a thick black line, like the Discord cover */
const Inked = ({ d, fill, width = 2.4 }: { d: string; fill: string; width?: number }) => (
  <path d={d} fill={fill} stroke={INK} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
);
/** A line with a black edge on both sides, for tails and the centipede */
const Tube = ({ d, color, width }: { d: string; color: string; width: number }) => (
  <><Strokes d={d} color={INK} width={width + 4.2} /><Strokes d={d} color={color} width={width} /></>
);

/**
 * Cat, rat, rooster, centipede: whole animals, each with an outline of its own, so that they read at 12 px. Each pair is a
 * chase: the cat faces the rat, and the rooster faces the centipede. See docs/animal-tile-research.md.
 */
const ANIMALS = [
  <>
    <Tube d="M8 21Q2 13 4.5 6.5Q7 1.5 11 5" color={ORANGE} width={2.2} />
    <Inked d="M4.5 36.5Q2 20 9 17Q16 14 22 20L30 28L37 32.5Q39.5 36.5 35.5 37H26L20.5 31.5Q17 30.5 14.5 32.5L15.5 37H5Z" fill={ORANGE} />
    <Strokes d="M10 18.5L11 23.5M15.5 18V22.5" color={INK} width={2.2} />
    <Inked d="M20 8L26 11.5Q29 11 32 11.5L38 8Q39.8 13 39 19Q38 27.5 29.3 27.5Q20.4 27.5 19.8 19Q19 13 20 8Z" fill={ORANGE} />
    <path d="M21.5 15.2L28.3 18.4Q27 22.4 24.3 21.6Q21.5 20.6 21.5 15.2ZM37.3 15.2L30.5 18.4Q31.8 22.4 34.5 21.6Q37.3 20.6 37.3 15.2Z" fill={CREAM} />
    <circle cx={26.2} cy={19.2} r={1.5} fill={INK} /><circle cx={35} cy={19.2} r={1.5} fill={INK} />
    <Strokes d="M25.5 24.4Q30 26.4 34.5 22.9" color={INK} width={1.7} />
  </>,
  <>
    <Tube d="M10 32Q1.5 31 2.4 20Q3.5 8 11 5.5Q17 4.5 15.5 10.5" color={PINK} width={1.6} />
    <circle cx={30.5} cy={8} r={3.6} fill={GREY} stroke={INK} strokeWidth={2.2} />
    <Inked d="M7 34Q5.5 19 16 16Q25 14.5 28.5 21L30 33Q30 36.8 26 36.8H11Q7 36.8 7 34Z" fill={GREY} />
    <path d="M25 22L27.6 22L28.8 33Q28 35.4 24 35.4Q21 28 25 22Z" fill={CREAM} />
    <Strokes d="M11.5 32Q12 25.5 17 25.5Q21.5 26.5 20.5 33" color={INK} width={2} />
    <Inked d="M17 34.2H27Q29 36 27 38H17Q14.8 36 17 34.2ZM27.4 27.4Q31.6 26.8 32.4 29.2Q32 31.8 27.6 31.4Q25.4 29.4 27.4 27.4Z" fill={PINK} width={1.8} />
    <Inked d="M18.5 16Q19.5 8.5 27 8.5Q32.5 9.5 38.8 16Q39.4 19.6 35 20.6Q30 23.4 25 22.8Q18.5 21.8 18.5 16Z" fill={GREY} />
    <circle cx={20.5} cy={11.5} r={5.2} fill={GREY} stroke={INK} strokeWidth={2.4} /><circle cx={20.5} cy={11.5} r={2.4} fill={PINK} />
    <path d="M25.8 11.8L32 14.2Q31 17.6 28.4 17.2Q25.8 16.6 25.8 11.8Z" fill={CREAM} /><circle cx={28.1} cy={15} r={1.4} fill={INK} />
    <circle cx={38} cy={17} r={1.9} fill={SCARLET} stroke={INK} /><Inked d="M30.6 21.6L35 20.8V25.6H30.6Z" fill={CREAM} width={1.6} />
  </>,
  <>
    <Strokes d="M20.5 31V37.5M16 37.5H25.5M26 30L31 33L35.5 30.5M31 33L33.5 37" color={INK} width={2.5} />
    <Inked d="M13 28.5Q7 28.5 5.5 25Q4 22.5 .8 23Q1.5 18 6 18.5Q11 19.5 14 24ZM11.5 25Q8 22.5 7 18Q5.5 14 .8 14Q1.5 8.5 6.5 9Q13 11 14.5 22ZM12 22Q11.5 14 9 10Q6.5 6.5 2.5 6.5Q4 1 9.5 1.8Q18 4.5 16.8 22Z" fill={GREEN} width={2.2} />
    <Inked d="M24.5 8Q21.5 3.5 25.6 3.4Q27 -.4 30 2Q33.8 1 33.5 5Q35 7.5 32.5 9.5Z" fill={SCARLET} width={2} />
    <Inked d="M24 10.5Q25 6 29 6.5Q33.5 7.5 33.3 12.5Q33 16 34.3 19.5Q36 27.5 27.5 30.7Q17 33.5 11.8 27Q10.5 23 12.5 20.5Q19 23.5 22 19Q24.5 15.5 24 10.5Z" fill={CREAM} />
    <Inked d="M14.5 25Q21 22 26 22.5Q26 28.5 20.5 29Q16.5 28.5 14.5 25ZM32 8L39.4 5.2Q39 9.8 34.3 11.5Q37.8 13 37.6 16.8Q33 16.4 31.6 12.6Z" fill={TERRACOTTA} width={1.7} />
    <Strokes d="M26.4 8.6L31 10.2" color={INK} width={1.7} /><circle cx={29} cy={11.6} r={1.45} fill={INK} />
    <Inked d="M30.5 15Q34 17 32 21Q28.4 19.4 30.5 15Z" fill={SCARLET} width={1.5} />
  </>,
  <>
    <Strokes d="M36.7 7L27.3 17.4M40 16.7L26.4 13.7M34.5 24L27 12.2M25.3 27.4L24 20.5M16.7 28.7L15 22M14.2 29.8L5.9 18.5M15 27.9L1.1 26.5M14.2 25.2L4.6 35.4M16.5 26.2L12.5 39.6" color={INK} width={1.9} />
    <Strokes d="M14.5 5Q11.5 .2 6 2M21.5 4Q25.5 -.6 31 1M17 33.5Q23 33.5 27 30.5M17 33.5Q23 35.5 26 38.5" color={INK} width={2.1} />
    <Tube d="M23 9C38 11 36 19.5 20.5 21C5 22.5 4 31 17 33.5" color={SCARLET} width={4.5} />
    <Strokes d="M34.5 14.1L30.6 13.3M33 18.3L30.9 15M27.7 21.3L27 17.4M19.9 23.2L18.9 19.3M13.6 24.7L11.3 21.5M11 25.9L7 25.5M10.1 27.3L7.3 30.2M12.5 29.7L11.4 33.5" color={INK} width={1.2} />
    <Inked d="M10.6 9.6Q10.4 2.8 18 2.8Q26 3 25.8 10Q25.4 16.6 18 16.6Q10.8 16.4 10.6 9.6Z" fill={SCARLET} width={2.2} />
    <path d="M12.4 6.4L17.4 8.8Q16.8 12 14.8 11.6Q12.4 11 12.4 6.4ZM24 6.4L19 8.8Q19.6 12 21.6 11.6Q24 11 24 6.4Z" fill={CREAM} />
    <circle cx={15.7} cy={9.7} r={1.2} fill={INK} /><circle cx={21.9} cy={9.7} r={1.2} fill={INK} />
    <Strokes d="M14.8 13.6Q18.4 15.2 21.8 12.8" color={INK} width={1.5} />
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
  // A little smaller, so that the outlines stay inside the square
  return <g transform="translate(1.2 1.2) scale(.94)">{ANIMALS[k - CAT]}</g>;
}
