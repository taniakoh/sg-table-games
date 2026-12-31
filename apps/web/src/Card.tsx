import { INK, Print, RED } from './Print.js';

const SUITS = {
  spade: 'M0 -50C10 -30 46 -10 46 18C46 40 20 46 8 28Q10 44 20 52H-20Q-10 44 -8 28C-20 46 -46 40 -46 18C-46 -10 -10 -30 0 -50Z',
  heart: 'M0 48C-12 28 -48 6 -48 -20C-48 -48 -12 -52 0 -26C12 -52 48 -48 48 -20C48 6 12 28 0 48Z',
  diamond: 'M0 -52Q16 -22 40 0Q16 22 0 52Q-16 22 -40 0Q-16 -22 0 -52Z',
  club: 'M-8 20A24 24 0 1 1 -20 -16A24 24 0 1 1 20 -16A24 24 0 1 1 8 20Q10 42 20 52H-20Q-10 42 -8 20Z',
};
/** Painted ranks, each in the corner of the card */
const RANKS: Record<string, string> = {
  2: 'M23 37Q24 22 39 22Q54 23 53 37Q51 48 27 70H56',
  3: 'M23 31Q28 22 39 22Q53 23 53 34Q52 45 37 45Q55 46 55 58Q53 71 38 71Q26 71 21 61',
};
/** A playing card by its middle. The rank is painted, or set in a `font` that the page has loaded. In Dai Di the 2 of spades is the highest card and the 3 of diamonds the lowest. */
export function Card({ x, y, turn, size, suit, rank, font }: { x: number; y: number; turn: number; size: number; suit: keyof typeof SUITS; rank: string; font?: string }) {
  const colour = suit === 'heart' || suit === 'diamond' ? RED : INK;
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size}) translate(-112 -160)`}>
      <rect x={10} y={12} width={220} height={312} rx={24} fill={INK} />
      <Print colour={<rect width={220} height={312} rx={24} fill="#f4f9f6" />} ink={<rect width={220} height={312} rx={24} />} />
      {font ? <text x={38} y={76} textAnchor="middle" fontFamily={font} fontWeight={900} fontSize={84} fill={colour}>{rank}</text>
        : <path d={RANKS[rank]} fill="none" stroke={colour} strokeWidth={13.5} strokeLinejoin="round" />}
      <path d={SUITS[suit]} fill={colour} transform="translate(38 112) scale(.46)" />
      <path d={SUITS[suit]} fill={colour} transform="translate(122 184) scale(1.42)" />
    </g>
  );
}
