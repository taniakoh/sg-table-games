import { INK, PAPER, RED, Print, PrintTile, reseed, word } from './Print.js';

reseed(23);
/** Drawn once, because every call paints the letters a little differently */
const WORD = word({ text: 'START', x: 318, y: 122, width: 590, height: 170 });
const PLATE = 'M96 92L946 78L962 338L84 348Z';

/** Starts the game: a painted sign with a tile standing against it, like the call-outs. */
export function StartButton({ onClick }: { onClick: () => void }) {
  return (
    <button className="start" aria-label="Start" onClick={onClick}>
      <svg viewBox="0 0 990 380" aria-hidden="true">
        <path className="under" d={PLATE} fill={INK} stroke={INK} strokeWidth={12} strokeLinejoin="round" transform="translate(16 20)" />
        <g className="sign">
          <Print w={12} colour={<path d={PLATE} fill={RED} />} ink={<path d={PLATE} />} />
          <path d="M118 114L926 101L939 317L108 326Z" fill="none" stroke={PAPER} strokeWidth={6} strokeLinejoin="round" />
          {WORD}
          <g transform="translate(52 34) rotate(-8 110 156)">
            <g className="piece">
              <PrintTile>
                <Print w={11} colour={<path d="M66 66L176 143L66 220Z" fill={RED} />} ink={<path d="M66 66L176 143L66 220Z" />} />
              </PrintTile>
            </g>
          </g>
        </g>
      </svg>
    </button>
  );
}
