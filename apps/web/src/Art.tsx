import { useId, type ReactNode } from 'react';
import { CAT, EAST, FLOWER, RED, SEASON, WHITE, rankOf, suitOf, type Kind } from '@sg-table-games/mahjong';

/**
 * Every tile face, drawn for this game. The characters are strokes, not a font, so they look the same on every device.
 * Symbols fill a 40 x 40 square. Pictures and patterns fill the whole 40 x 52 face.
 */
const BLUE = '#1d4fa3';
const GREEN = '#14713c';
const CRIMSON = '#b3261e';
const INK = '#22262a';
const PAPER = '#fbfdfc';
const BROWN = '#8a4b08';

/** 万, in its place on a 40 x 52 face. It never moves between tiles. */
const WAN = 'M10.4 29.8H29.6M17.4 29.8Q17.4 40.4 10.4 45M17.2 35.4H26.8Q26.8 44.4 24 45Q22.4 45.2 20.8 44.2';

/** East, South, West, North, Red, Green. White is a frame. Green has so many strokes that they are drawn thinner. */
const HONOURS = [
  'M6 9H34M20 3V37M10 15H30V26H10ZM10 20.5H30M18 27L6 36M22 27L34 36',
  'M6 8H34M20 3V14M8 37V14H32V34Q32 37 29 37M15 17L17 21M25 17L23 21M13 23H27M13 29H27M20 23V36',
  'M5 6H35M8 14H32V36H8ZM16 6V14Q16 23 11 26M24 6V23H31',
  'M15 4V35M5 14H15M4 32L15 27M25 4V31Q25 35 29 35H35V29M35 11L25 18',
  'M7 12H33V26H7ZM20 3V38',
  'M6 5.4H17.6Q14 14 3.4 18.6M8 9.4L12 13M22.4 3Q26 14 36.8 18.2M30.8 3.4L25.4 8M35.2 7.6L28.8 12.2M9.4 19H16.8V24.4H8.6V30.2H16.6Q16.6 37.4 13.4 37.4Q11 37.5 9 36.8M22.8 18.4Q23 23 20 25.2M22.8 18.4H29V22.2Q29 24.4 31.2 24.4H34.4M21.6 28.8H32.4Q29.4 35 20.6 37.8M23 30.8Q27.6 35.6 35 37.8',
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

const ORANGE = '#dc7030', SCARLET = '#cf3a22', TERRACOTTA = '#c2571a', GREY = '#76828f', PINK = '#eda593', PALE = '#f1f7f3', LEAFY = '#1f7f58';

/** A flat colour inside a thick black line, like the Discord cover */
const Inked = ({ d, fill, width = 2.4 }: { d: string; fill: string; width?: number }) => (
  <path d={d} fill={fill} stroke={INK} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
);
/** A line with a black edge on both sides, for tails and the centipede */
const Tube = ({ d, color, width }: { d: string; color: string; width: number }) => (
  <><Strokes d={d} color={INK} width={width + 4.2} /><Strokes d={d} color={color} width={width} /></>
);

/** Both halves of something that is the same on the left and the right */
const Mirrored = ({ children }: { children: ReactNode }) => <>{children}<g transform="matrix(-1 0 0 1 40 0)">{children}</g></>;

/** Where the flowers of a bunch of ixora go, with a turn in degrees. The last is in front. */
const IXORA = [[20, 9.4, 45], [9.4, 16.4, 20], [30.6, 16.4, -20], [13.4, 27.4, 62], [26.6, 27.4, -62], [20, 18.6, 0]];
const FLORET = 'M0 -9.4Q5 -5.6 2.4 -2.4Q5.6 -5 9.4 0Q5.6 5 2.4 2.4Q5 5.6 0 9.4Q-5 5.6 -2.4 2.4Q-5.6 5 -9.4 0Q-5.6 -5 -2.4 -2.4Q-5 -5.6 0 -9.4Z';

/** Flowers seen all over Singapore: Vanda Miss Joaquim, bougainvillea, frangipani, ixora */
const FLOWERS = [
  <>
    <Mirrored><Inked d="M19.5 20C11 20 4.5 25 7.4 30.6C11 34.6 18 29 20 22Z" fill="#ecd3f0" width={1.9} /></Mirrored>
    <Inked d="M20 19C12.4 15 11.6 4 20 2.4C28.4 4 27.6 15 20 19Z" fill="#c987d3" width={1.9} />
    <Mirrored><Inked d="M19 19C13 8 3.4 7 2.2 13.4C1.6 19.6 10 23.4 19 20.4Z" fill="#c987d3" width={1.9} /></Mirrored>
    <Inked d="M20 20C16 24.6 10 30 11 35.4C14.4 38.8 17.4 36 20 37.8C22.6 36 25.6 38.8 29 35.4C30 30 24 24.6 20 20Z" fill="#a62f92" width={1.9} />
    <Inked d="M20 13.6Q25 14.4 24.4 19.4Q23.4 24.6 20 26Q16.6 24.6 15.6 19.4Q15 14.4 20 13.6Z" fill={ORANGE} width={1.7} />
    <circle cx={20} cy={17.6} r={1.7} fill={PAPER} />
  </>,
  <g transform="translate(0 1.75)">
    <g transform="rotate(60 20 20)">{petals(3, <Inked d="M20 18C14.6 14 15.4 7 20 2.6C24.6 7 25.4 14 20 18Z" fill={LEAFY} width={1.7} />)}</g>
    {petals(3, <><Inked d="M20 21C10.4 18 8.4 8.4 20 -.8C31.6 8.4 29.6 18 20 21Z" fill="#d4367f" width={1.9} /><Strokes d="M20 14V5.4" color="#f3a3c6" width={1.3} /></>)}
    {petals(3, <circle cx={20} cy={16.4} r={2.3} fill={PAPER} stroke={INK} strokeWidth={1.2} />)}
  </g>,
  <g transform="translate(-.2 1)">
    {petals(5, <Inked d="M20 20C12 15.6 10.6 5 17.6 1.6C25.6 .4 29.4 9.4 20 20Z" fill={PAPER} width={1.9} />)}
    {petals(5, <path d="M20 20C16.6 17.6 15.8 12.6 18.4 9.6C21.8 11 22.8 15.6 20 20Z" fill="#f4b93e" />)}
    <circle cx={20} cy={20} r={1.8} fill={ORANGE} />
  </g>,
  <>
    <Mirrored><Inked d="M20 34Q8 43.4 1.6 30Q11 23 20 34Z" fill={LEAFY} width={1.8} /></Mirrored>
    <g transform="translate(3.2 .2) scale(.84)">
      {/* The black line goes round the whole bunch. Round every flower, it fills in when small. */}
      {IXORA.map(([x, y, turn]) => <path key={`${x} ${y}`} d={FLORET} transform={`translate(${x} ${y}) rotate(${turn})`} fill={INK} stroke={INK} strokeWidth={3.6} strokeLinejoin="round" />)}
      <circle cx={20} cy={18.6} r={13} fill="#9c2413" />
      {IXORA.map(([x, y, turn]) => (
        <g key={`${x} ${y}`} transform={`translate(${x} ${y}) rotate(${turn})`}>
          <path d={FLORET} fill={SCARLET} stroke="#9c2413" strokeWidth={0.9} strokeLinejoin="round" /><circle r={2} fill="#f7c0b2" />
        </g>
      ))}
    </g>
  </>,
];

/** A small scene inside a round frame, like an old printed label */
function Label({ sky, children }: { sky: string; children: ReactNode }) {
  // Each copy needs its own id: a clip borrowed from a hidden tile would not work
  const id = `label${useId().replace(/\W/g, '')}`;
  return (
    <>
      <clipPath id={id}><circle cx={20} cy={20} r={17.6} /></clipPath>
      <g clipPath={`url(#${id})`}><rect width={40} height={40} fill={sky} />{children}</g>
      <circle cx={20} cy={20} r={17.8} fill="none" stroke={INK} strokeWidth={2.1} />
    </>
  );
}

const Blossom = ({ x, y, size }: { x: number; y: number; size: number }) => {
  const petal = (i: number, ink: boolean) => (
    <circle key={`${i}${ink}`} cy={-3.2} r={ink ? 3.3 : 1.9} fill={ink ? INK : PINK} transform={`rotate(${i * 72 + 12})`} />
  );
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      {[0, 1, 2, 3, 4].map((i) => petal(i, true))}{[0, 1, 2, 3, 4].map((i) => petal(i, false))}
      <circle r={2.2} fill={PINK} /><circle r={1.7} fill="#d4367f" />
    </g>
  );
};

/** Spring blossom, summer sun over the sea, autumn hills under the moon, winter mountains */
const SEASONS = [
  <Label sky="#bfe3d2">
    <Inked d="M-2 34Q10 23 21 30Q30 24 42 30V42H-2Z" fill={LEAFY} width={1.7} />
    <Tube d="M42 9Q31 11 25 17.4Q18 22.6 7 21.4M31 12.4Q27 9.4 21.4 9.6" color={BROWN} width={2} />
    <Blossom x={19.4} y={9.8} size={0.92} /><Blossom x={11} y={19.6} size={1.05} /><Blossom x={26} y={19.4} size={1.05} />
  </Label>,
  <Label sky={PALE}>
    <circle cx={24} cy={15.4} r={9.4} fill={SCARLET} stroke={INK} strokeWidth={1.8} />
    <Inked d="M-2 24Q3 18.6 8.6 22.6T19.6 22.6T30.6 22.6T42 22V42H-2Z" fill="#3f7fd6" width={1.7} />
    <Inked d="M-2 32Q4 26.4 10 30.4T22 30.4T34 30.4T46 30V44H-2Z" fill={BLUE} width={1.7} />
    <Strokes d="M5 26.4Q8 25 10.4 26.6M24 26.4Q27 25 29.6 26.6" color={PALE} width={1.4} />
  </Label>,
  <Label sky="#e9a07a">
    <circle cx={13} cy={12.6} r={5.4} fill={PALE} stroke={INK} strokeWidth={1.7} />
    <Inked d="M-2 32Q8 18 17 25Q26 13 42 25V42H-2Z" fill={SCARLET} width={1.7} />
    <Inked d="M-2 38Q12 27 24 32.4Q34 28 42 33V44H-2Z" fill="#8f2312" width={1.7} />
    <Strokes d="M22 9.6Q24.2 7.6 25.4 10Q27.2 7.8 29.2 9.6M27.4 15Q29.2 13.4 30.2 15.4Q31.8 13.6 33.4 15" color={INK} width={1.6} />
  </Label>,
  <Label sky={BLUE}>
    <Inked d="M-2 34L14 11L22 22.4L27.6 15L42 34V42H-2Z" fill="#7fa3d6" width={1.7} />
    <Inked d="M14 11L20.2 19.8L17 18.8L14.6 21.6L11.4 18.6L8.2 19.4ZM27.6 15L32.8 21.8L29.4 20.8L27 23L24.2 19.6Z" fill={PALE} width={1.4} />
    <Inked d="M-2 34Q10 26.6 22 31Q32 27 42 32V44H-2Z" fill={PALE} width={1.7} />
    <path d="M9.4 11.6h.01M22.4 9.4h.01M30.6 11.4h.01M27 6.2h.01M16.8 6h.01" stroke={PALE} strokeWidth={2.6} strokeLinecap="round" />
  </Label>,
];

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
    <path d="M21.5 15.2L28.3 18.4Q27 22.4 24.3 21.6Q21.5 20.6 21.5 15.2ZM37.3 15.2L30.5 18.4Q31.8 22.4 34.5 21.6Q37.3 20.6 37.3 15.2Z" fill={PALE} />
    <circle cx={26.2} cy={19.2} r={1.5} fill={INK} /><circle cx={35} cy={19.2} r={1.5} fill={INK} />
    <Strokes d="M25.5 24.4Q30 26.4 34.5 22.9" color={INK} width={1.7} />
  </>,
  <>
    <Tube d="M10 32Q1.5 31 2.4 20Q3.5 8 11 5.5Q17 4.5 15.5 10.5" color={PINK} width={1.6} />
    <circle cx={30.5} cy={8} r={3.6} fill={GREY} stroke={INK} strokeWidth={2.2} />
    <Inked d="M7 34Q5.5 19 16 16Q25 14.5 28.5 21L30 33Q30 36.8 26 36.8H11Q7 36.8 7 34Z" fill={GREY} />
    <path d="M25 22L27.6 22L28.8 33Q28 35.4 24 35.4Q21 28 25 22Z" fill={PALE} />
    <Strokes d="M11.5 32Q12 25.5 17 25.5Q21.5 26.5 20.5 33" color={INK} width={2} />
    <Inked d="M17 34.2H27Q29 36 27 38H17Q14.8 36 17 34.2ZM27.4 27.4Q31.6 26.8 32.4 29.2Q32 31.8 27.6 31.4Q25.4 29.4 27.4 27.4Z" fill={PINK} width={1.8} />
    <Inked d="M18.5 16Q19.5 8.5 27 8.5Q32.5 9.5 38.8 16Q39.4 19.6 35 20.6Q30 23.4 25 22.8Q18.5 21.8 18.5 16Z" fill={GREY} />
    <circle cx={20.5} cy={11.5} r={5.2} fill={GREY} stroke={INK} strokeWidth={2.4} /><circle cx={20.5} cy={11.5} r={2.4} fill={PINK} />
    <path d="M25.8 11.8L32 14.2Q31 17.6 28.4 17.2Q25.8 16.6 25.8 11.8Z" fill={PALE} /><circle cx={28.1} cy={15} r={1.4} fill={INK} />
    <circle cx={38} cy={17} r={1.9} fill={SCARLET} stroke={INK} /><Inked d="M30.6 21.6L35 20.8V25.6H30.6Z" fill={PALE} width={1.6} />
  </>,
  <>
    <Strokes d="M20.5 31V37.5M16 37.5H25.5M26 30L31 33L35.5 30.5M31 33L33.5 37" color={INK} width={2.5} />
    <Inked d="M13 28.5Q7 28.5 5.5 25Q4 22.5 .8 23Q1.5 18 6 18.5Q11 19.5 14 24ZM11.5 25Q8 22.5 7 18Q5.5 14 .8 14Q1.5 8.5 6.5 9Q13 11 14.5 22ZM12 22Q11.5 14 9 10Q6.5 6.5 2.5 6.5Q4 1 9.5 1.8Q18 4.5 16.8 22Z" fill={GREEN} width={2.2} />
    <Inked d="M24.5 8Q21.5 3.5 25.6 3.4Q27 -.4 30 2Q33.8 1 33.5 5Q35 7.5 32.5 9.5Z" fill={SCARLET} width={2} />
    <Inked d="M24 10.5Q25 6 29 6.5Q33.5 7.5 33.3 12.5Q33 16 34.3 19.5Q36 27.5 27.5 30.7Q17 33.5 11.8 27Q10.5 23 12.5 20.5Q19 23.5 22 19Q24.5 15.5 24 10.5Z" fill={PALE} />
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
    <path d="M12.4 6.4L17.4 8.8Q16.8 12 14.8 11.6Q12.4 11 12.4 6.4ZM24 6.4L19 8.8Q19.6 12 21.6 11.6Q24 11 24 6.4Z" fill={PALE} />
    <circle cx={15.7} cy={9.7} r={1.2} fill={INK} /><circle cx={21.9} cy={9.7} r={1.2} fill={INK} />
    <Strokes d="M14.8 13.6Q18.4 15.2 21.8 12.8" color={INK} width={1.5} />
  </>,
];

type Place = [x: number, y: number];
const grid = (xs: number[], ys: number[]): Place[] => ys.flatMap((y) => xs.map((x): Place => [x, y]));

/*
 * The suits, on a 40 x 52 face. Every pattern is centred on (20, 26). Positions, sizes and colours follow measurements of
 * real sets in docs/tile-research.md, with the colours of a set from Malaysia and Singapore. Colours go in the order of the places.
 */
const [B, G, R] = ['#2a5db0', '#1f7f58', SCARLET];
/** A pale shine for each suit colour */
const SHINE: Record<string, string> = { [B]: '#a3c1ee', [G]: '#93d1b1', [R]: '#f0a090' };
const BISCUIT = '#cd9163';

/** 2 to 9 dots */
const DOTS: { r: number; at: Place[]; colors: string[] }[] = [
  { r: 9, at: grid([20], [15, 37]), colors: [G, B] },
  { r: 6.8, at: [[11, 13.6], [20, 26], [29, 38.4]], colors: [G, R, B] },
  { r: 6.4, at: grid([11.5, 28.5], [15, 37]), colors: [B, G, G, B] },
  { r: 6.2, at: [...grid([11.5, 28.5], [15, 37]), [20, 26]], colors: [B, G, G, B, R] },
  { r: 5.3, at: grid([14.4, 25.6], [11.5, 29.3, 40.5]), colors: [G, G, R, R, R, R] },
  { r: 5.3, at: [[10.2, 9.7], [20, 15.3], [29.8, 20.9], ...grid([14.4, 25.6], [31.1, 42.3])], colors: [G, G, G, R, R, R, R] },
  { r: 5.3, at: grid([14.4, 25.6], [9.2, 20.4, 31.6, 42.8]), colors: Array(8).fill(B) },
  { r: 5.3, at: grid([8.8, 20, 31.2], [12, 26, 40]), colors: [G, G, G, R, R, R, B, B, B] },
];

/** 2 to 9 bamboo. 8 is drawn on its own. */
const STICKS: ({ long: number; at: [x: number, y: number][]; colors?: string[] } | null)[] = [
  { long: 17.6, at: grid([20], [15.8, 36.2]) },
  { long: 17.6, at: [[20, 15.8], [10.4, 36.2], [29.6, 36.2]] },
  { long: 17.6, at: grid([12.8, 27.2], [15.8, 36.2]) },
  { long: 17.6, at: [...grid([10.4, 29.6], [15.8, 36.2]), [20, 26]], colors: [G, G, G, G, R] },
  { long: 17.6, at: grid([10.4, 20, 29.6], [15.8, 36.2]) },
  { long: 12, at: [[20, 13], ...grid([10.4, 20, 29.6], [26, 39])], colors: [R, G, B, G, G, B, G] },
  null,
  { long: 12, at: grid([10.4, 20, 29.6], [13, 26, 39]), colors: [G, R, G, G, R, G, G, R, G] },
];
const WIDE = 6.8;

/** The Chinese numbers 1 to 9, centred on (20, 14) and drawn just above that. Five is 伍, as on real tiles. */
const NUMBERS = [
  'M10 14H30', 'M12.5 9.8H27.5M10 18.4H30', 'M11 7.6H29M13 14H27M9.8 20.4H30.2', 'M10.5 7.5H29.5V20.5H10.5ZM17 7.5Q17 13 13.6 15.6M23 7.5V14.6H29.5',
  'M13.6 6.8Q12.4 11 9.2 13.6M11.8 11.8V21M17.4 8H30M23.4 8L21.2 20.6M18 13.8H28V20.6M16 20.6H31',
  'M20 6.8V9M9.8 12.2H30.2M16.4 15.6Q14.6 19 10.6 21.2M23.6 15.6Q25.4 19 29.4 21.2', 'M9.8 14L30.2 11.6M18 6.8V18.4Q18 21 20.6 21H29.4V18.2',
  'M17 8Q16 16.4 10 20.8M21.4 7.2Q23.6 16.4 30 20.8', 'M10.4 11.4H24.6V18.8Q24.6 21 26.8 21H30V18.2M17.2 6.8Q17.2 16.4 10 21.2',
];

/** A star with five points and a radius of 1 */
const STAR = `M${Array.from({ length: 10 }, (_, i) => {
  const [turn, r] = [(i * Math.PI) / 5, i % 2 ? 0.54 : 1];
  return `${(Math.sin(turn) * r).toFixed(3)} ${(-Math.cos(turn) * r).toFixed(3)}`;
}).join('L')}Z`;
const Star = ({ r, color, soft }: { r: number; color: string; soft: number }) => (
  <path d={STAR} transform={`scale(${r})`} fill={color} stroke={color} strokeWidth={soft / r} strokeLinejoin="round" />
);

/**
 * An iced gem: a star of icing on a round biscuit. Small ones are the colour of the icing, with a pale star.
 * `line` is thinner on small gems, so that the icing stays bright.
 */
const Gem = ({ x, y, r, color, plain, line = Math.min(1.1, r * 0.13) }: { x: number; y: number; r: number; color: string; plain: boolean; line?: number }) => {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r} fill={plain ? color : INK} />
      {plain ? <Star r={r * 0.48} color={PAPER} soft={r * 0.12} /> : (
        <>
          <circle r={r - line} fill={BISCUIT} />
          <Star r={r * 0.62} color={INK} soft={r * 0.26 + line * 1.4} />
          <Star r={r * 0.62} color={color} soft={r * 0.26} />
          <Strokes d={`M${-r * 0.18} ${r * 0.14}Q${-r * 0.3} ${-r * 0.18} 0 ${-r * 0.25}Q${r * 0.22} ${-r * 0.2} ${r * 0.14} ${r * 0.02}`} color={SHINE[color]} width={r * 0.12} />
        </>
      )}
    </g>
  );
};

/** One piece of bamboo with a joint in the middle. A gap there would make it look like two. */
const Stick = ({ x, y, lean = 0, long, color, plain }: { x: number; y: number; lean?: number; long: number; color: string; plain: boolean }) => {
  const bar = (wide: number, high: number, fill: string, rx: number) => <rect x={-wide / 2} y={-high / 2} width={wide} height={high} rx={rx} fill={fill} />;
  return (
    <g transform={`translate(${x} ${y}) rotate(${lean})`}>
      {plain ? bar(WIDE - 1, long, color, 2.4) : (
        <>
          {bar(WIDE, long + 0.6, INK, 2.6)}
          {bar(WIDE - 2.1, long - 1.5, color, 1.6)}
          <rect x={1.05 - WIDE / 2} y={-0.5} width={WIDE - 2.1} height={1} fill={INK} opacity={0.4} />
          {[-1, 1].map((half) => <rect key={half} x={-1.35} y={long * (half * 0.22 - 0.1)} width={1.15} height={long * 0.2} rx={0.57} fill={SHINE[color]} />)}
        </>
      )}
    </g>
  );
};

/** 8 bamboo: four sticks that share their ends make a W, over the same upside down. Joined as on real tiles, so none lies on top. */
const Eight = ({ plain }: { plain: boolean }) => {
  const w = 'M8.6 10.1V21.5L20 10.6L31.4 21.5V10.1';
  const half = plain ? <Strokes d={w} color={G} width={5.4} /> : (
    <>
      <Strokes d={w} color={INK} width={6.2} /><Strokes d={w} color={G} width={4.1} />
      {[[8.6, 15.8, 0], [14.3, 16.05, 46.3], [25.7, 16.05, -46.3], [31.4, 15.8, 0]].map(([x, y, lean]) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(${lean})`}>
          <rect x={-2.05} y={-0.5} width={4.1} height={1} fill={INK} opacity={0.4} />
          <Strokes d="M0 -3.8V-2M0 2V3.8" color={SHINE[G]} width={1.15} />
        </g>
      ))}
    </>
  );
  return <>{half}<g transform="matrix(1 0 0 -1 0 52)">{half}</g></>;
};

const WING = '#125039';

/** A mata puteh, the songbird of void deck bird corners, for 1 bamboo. It is as green as its suit, and sits on one stick. */
const MATA_PUTEH = (
  <g transform="translate(.1 1.6) scale(.95)">
    <Inked d="M11 28L3.2 35.4Q3.4 38 6 37.6L15 35Z" fill={WING} width={1.9} />
    <Inked d="M24 7.6C31.4 7.6 34.6 13.4 34 19.4C34.4 29.4 29 38.4 19.4 38.4C10.6 38.4 7 32.4 8.6 26.4C10 20.6 14.4 19.4 15.4 14.8C16.4 10.4 19.4 7.6 24 7.6Z" fill={G} width={1.9} />
    <path d="M33 21C33.4 30 28 37.4 19.8 37.4C21.4 31 25 25 33 21Z" fill="#e3f1df" />
    <path d="M33.1 17C33.6 22.6 31.4 27 27.2 27.6C25 24.4 27.2 19.4 33.1 17Z" fill="#f0cf3c" />
    <Inked d="M33.4 13.2L39 16.2L33.6 17.6Z" fill={GREY} width={1.5} />
    <circle cx={26.8} cy={14.6} r={4.5} fill={PAPER} /><circle cx={27.4} cy={14.7} r={2.6} fill={INK} /><circle cx={28.3} cy={13.8} r={0.85} fill={PAPER} />
    <path d="M11.6 26Q18.4 21.8 23 27Q21.6 34.2 13.6 34.6Q10 31 11.6 26Z" fill={WING} /><Strokes d="M14.4 31.6Q18 31.6 19.8 28.6" color={SHINE[G]} width={1.7} />
    <Stick x={20} y={41.4} lean={90} long={32} color={G} plain={false} />
    {[17.4, 23.4].map((x) => <rect key={x} x={x - 2.3} y={36.8} width={4.6} height={4} rx={1.8} fill={GREY} stroke={INK} strokeWidth={1.2} />)}
  </g>
);

/** A circles, bamboo or characters tile. `plain` leaves out the detail that blurs on a small tile. */
function suited(kind: Kind, plain: boolean): ReactNode {
  const n = rankOf(kind) - 1;
  const suit = suitOf(kind);
  if (suit === 2) return <><g transform="translate(0 -.8)"><Strokes d={NUMBERS[n]} color={B} width={3.4} /></g><Strokes d={WAN} color={R} width={3.5} /></>;
  if (suit === 1) {
    if (n === 0) return MATA_PUTEH;
    const sticks = STICKS[n - 1];
    if (!sticks) return <Eight plain={plain} />;
    return sticks.at.map(([x, y], i) => <Stick key={i} x={x} y={y} long={sticks.long} color={sticks.colors?.[i] ?? G} plain={plain} />);
  }
  // Small, the leaf would make it look like a flower tile.
  if (n === 0) return plain ? <Gem x={20} y={26} r={15} color={R} plain={false} line={1.6} /> : <>{LEAF}<Gem x={20} y={26} r={11.6} color={R} plain={false} /></>;
  const { r, at, colors } = DOTS[n - 1];
  return at.map(([x, y], i) => <Gem key={i} x={x} y={y} r={r} color={colors[i]} plain={plain} />);
}

/** A banana leaf, under the one large gem of 1 circle in your hand */
const LEAF = (
  <g transform="translate(20 26) rotate(-32)">
    <path d="M0 -19Q18.6 -7.6 0 19Q-18.6 7.6 0 -19Z" fill={G} stroke={INK} strokeWidth={1.3} strokeLinejoin="round" />
    <Strokes d="M0 -16.4V-12.6M0 16.4V12.6" color={SHINE[G]} width={1.1} />
  </g>
);

/** One figure or letter in the corner, like the index on a playing card. */
export function Figure({ name }: { name: string | number }) {
  return <svg className="figure" viewBox="-2.5 -2.5 19 25"><Strokes d={FIGURES[name]} color="currentColor" width={4.6} /></svg>;
}

/**
 * The whole face of a tile. In your hand the suits, winds and bonus tiles also have a small figure in the corner, so that nobody
 * has to count or read Chinese. The picture gets a little smaller to make room for it, but stays in the middle.
 */
export function Picture({ kind }: { kind: Kind }) {
  const bonus = kind >= FLOWER && kind < CAT;
  const figure = kind < EAST ? rankOf(kind) : bonus ? ((kind - FLOWER) % 4) + 1 : 'ESWN'[kind - EAST];
  const place = kind < EAST ? 'translate(3.2 4.16) scale(.84)' : figure ? 'translate(5.6 11.6) scale(.72)' : 'translate(3 9) scale(.85)';
  return (
    <svg className="picture" viewBox="0 0 40 52">
      {figure && <g transform="translate(3 3.2) scale(.28)"><Strokes d={FIGURES[figure]} color={!bonus ? INK : kind < SEASON ? CRIMSON : BLUE} width={5} /></g>}
      <g transform={place}>{kind < EAST ? suited(kind, false) : symbol(kind)}</g>
    </svg>
  );
}

/** The whole face of a small circles, bamboo or characters tile */
export function Pattern({ kind }: { kind: Kind }) {
  return <svg className="pattern" viewBox="0 0 40 52">{suited(kind, true)}</svg>;
}

/** The mark that identifies a wind, dragon or bonus tile */
export function Symbol({ kind }: { kind: Kind }) {
  return <svg className="symbol" viewBox="0 0 40 40">{symbol(kind)}</svg>;
}

function symbol(k: Kind): ReactNode {
  if (k === WHITE) return <><rect x={6} y={3} width={28} height={34} rx={2} fill="none" stroke={BLUE} strokeWidth={3} /><rect x={12} y={9} width={16} height={22} rx={1} fill="none" stroke={BLUE} strokeWidth={1.8} /></>;
  if (k < FLOWER) return <Strokes d={HONOURS[k - EAST]} color={k < RED ? INK : k === RED ? CRIMSON : GREEN} width={k > RED ? 3 : undefined} />;
  if (k < SEASON) return FLOWERS[k - FLOWER];
  if (k < CAT) return SEASONS[k - SEASON];
  // A little smaller, so that the outlines stay inside the square
  return <g transform="translate(1.2 1.2) scale(.94)">{ANIMALS[k - CAT]}</g>;
}
