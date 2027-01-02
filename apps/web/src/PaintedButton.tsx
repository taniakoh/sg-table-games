import type { ReactNode } from 'react';
import { DEEP, GREEN, INK, PAPER, RED, Print } from './Print.js';

const PLATE = 'M14 20L204 11L211 194L9 203Z';

interface Props { label: string; colour?: string; /** Pushed in for good, and no longer a choice */ done?: boolean; /** Pushed in, but another press lets it out again. Leave it out for a button that does not stay in. */ on?: boolean; onClick: () => void; children: ReactNode }

/** A picture on a small painted sign, like Start. Pressing it pushes it down onto its shadow. */
function PaintedButton({ label, colour = RED, done = false, on, onClick, children }: Props) {
  return (
    <button className={`painted${done || on ? ' done' : ''}`} aria-label={label} title={label} aria-pressed={on} disabled={done} onClick={onClick}>
      <svg viewBox="0 0 234 226" aria-hidden="true">
        <path d={PLATE} fill={INK} stroke={INK} strokeWidth={10} strokeLinejoin="round" transform="translate(13 16)" />
        <g className="sign">
          <Print w={10} colour={<path d={PLATE} fill={colour} />} ink={<path d={PLATE} />} />
          <path d="M27 34L190 26L196 181L23 188Z" fill="none" stroke={done || on ? INK : PAPER} strokeWidth={4.5} strokeLinejoin="round" />
          {children}
        </g>
      </svg>
    </button>
  );
}

/** A brushed line with an arrowhead, in white with an ink edge and a hard shadow */
const Arrow = ({ line, head, colour = PAPER }: { line: string; head: string; colour?: string }) => {
  const layer = (colour: string, edge: number) => (
    <>
      <path d={line} fill="none" stroke={colour} strokeWidth={19 + edge} strokeLinejoin="round" />
      <path d={head} fill={colour} stroke={colour} strokeWidth={edge} strokeLinejoin="round" />
    </>
  );
  return <><g transform="translate(6 7)">{layer(INK, 13)}</g>{layer(INK, 9)}{layer(colour, 0)}</>;
};

const TICK = 'M42 111Q54 93 68 84Q83 98 93 116Q124 68 167 41Q178 50 184 63Q138 103 103 164Q95 169 87 163Q69 133 42 111Z';

/** Ready for the next hand. The tick is only an outline until you press it. Then the sign turns to paper, stays pushed in and the tick is slammed onto it. */
export const ReadyButton = ({ ready, onClick }: { ready: boolean; onClick: () => void }) => (
  <PaintedButton label={ready ? "You're ready" : 'Ready'} colour={ready ? PAPER : RED} done={ready} onClick={onClick}>
    {ready
      ? <g className="ticked"><path d={TICK} fill={GREEN} stroke={INK} strokeWidth={11} strokeLinejoin="round" paintOrder="stroke" transform="translate(-17 -16) scale(1.16)" /></g>
      : <path d={TICK} fill="#8f2415" stroke={PAPER} strokeWidth={6} strokeLinejoin="round" />}
  </PaintedButton>
);

/** Three tiles standing up, faces to the table. The sign turns to paper once you agree, and pressing it again takes that back. */
export const ShowButton = ({ on, onClick }: { on: boolean; onClick: () => void }) => (
  <PaintedButton label="Show everyone's hands" colour={on ? PAPER : DEEP} on={on} onClick={onClick}>
    {[['rotate(-13 56 170)', 38], ['rotate(13 168 170)', 138], ['translate(0 -7)', 88]].map(([turn, x]) => (
      <g key={x} transform={turn as string} stroke={INK} strokeWidth={8} strokeLinejoin="round">
        <rect x={Number(x) + 5} y={67} width={48} height={82} rx={8} fill={GREEN} />
        <rect x={x} y={60} width={48} height={82} rx={8} fill={PAPER} />
        <circle cx={Number(x) + 24} cy={101} r={11} fill={RED} stroke="none" />
      </g>
    ))}
  </PaintedButton>
);

interface ChoiceProps { chosen: boolean; onClick: () => void }

/** The two ways to go on after a game. The one you choose turns to paper and stays pushed in until you choose the other. */
export const ContinueButton = ({ chosen, onClick }: ChoiceProps) => (
  <PaintedButton label="Continue" colour={chosen ? PAPER : RED} done={chosen} onClick={onClick}>
    <Arrow line="M47 106H132" head="M126 62L181 105L128 150Z" colour={chosen ? GREEN : PAPER} />
  </PaintedButton>
);

export const AgainButton = ({ chosen, onClick }: ChoiceProps) => (
  <PaintedButton label="Play again" colour={chosen ? PAPER : DEEP} done={chosen} onClick={onClick}>
    <Arrow line="M151 124A46 46 0 1 1 131 68" head="M168 89L148 41L115 95Z" colour={chosen ? GREEN : PAPER} />
  </PaintedButton>
);
