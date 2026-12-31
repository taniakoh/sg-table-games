import { LIGHT, hull } from './Die.js';
import { INK, PAPER, Print, RED, line, type P } from './Print.js';

/** The shadow of one round end: where it touches the table, and its radius. The table is seen from above at a slant. */
const round = ([x, y]: P, r: number) => Array.from({ length: 24 }, (_, i): P => {
  const a = (i * Math.PI) / 12, height = r * (1 + Math.sin(a));
  return [x + r * 0.4 * Math.cos(a) + height * LIGHT[0], y - r * 0.3 * Math.cos(a) + height * LIGHT[1] * 0.59];
});
const SHADOW = line(hull([...round([-41, 106], 128), ...round([-319, -6], 92)]));

/** A dice cup lying on the table, from an early Discord cover. `x` and `y` are the middle of its mouth, which faces right. */
export const Cup = ({ x, y, scale }: { x: number; y: number; scale: number }) => (
  <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <pattern id="cup-dots" width={13} height={13} patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><circle cx={6.5} cy={6.5} r={3.9} fill={INK} /></pattern>
    <path d={SHADOW} fill={INK} />
    <g transform="rotate(16)">
      <Print
        w={13}
        colour={<>
          <path d="M0 -128L-300 -92A44 92 0 0 0 -300 92L0 128Z" fill={RED} />
          <path d="M-66 -120L-118 -114A56 114 0 0 0 -118 114L-66 120A60 120 0 0 1 -66 -120Z" fill={PAPER} />
          <ellipse rx={64} ry={128} fill={PAPER} /><ellipse cx={5} rx={49} ry={108} fill={INK} />
        </>}
        ink={<>
          <path d="M0 -128L-300 -92A44 92 0 0 0 -300 92L0 128" /><ellipse rx={64} ry={128} />
          <path d="M-66 -120A60 120 0 0 0 -66 120M-118 -114A56 114 0 0 0 -118 114" /><path d="M-250 -66L-150 -78M-262 -40L-222 -45" stroke={PAPER} />
        </>}
      />
      <path d="M0 128L-300 92Q-326 88 -336 56Q-190 92 -58 78Q-40 120 0 128Z" fill="url(#cup-dots)" />
    </g>
  </g>
);
