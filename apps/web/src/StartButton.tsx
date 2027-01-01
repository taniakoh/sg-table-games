import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { buzz } from './haptics.js';
import { PrintTile, PrintTileBack, reseed, word } from './Print.js';
import { layStart } from './sound.js';

reseed(31);
/** Drawn once, because every call paints the letters a little differently. Each tile stands a bit crooked, as if put down by hand. */
const TILES = [...'START'].map((letter, i) => ({
  art: word({ text: letter, x: 34, y: 58, width: 160, height: 180 }),
  place: `translate(${12 + i * 232} ${[22, 12, 26, 10, 20][i]}) rotate(${[-3, 2, -1.5, 3, -2][i]} 110 156)`,
}));

/**
 * Starts the game: five mahjong tiles that spell the word, printed like the call-outs. With `fresh`, you can only now
 * start: they drop onto the table face down, then turn over one by one. It can be pressed from the first moment.
 */
export function StartButton({ fresh, onClick }: { fresh: boolean; onClick: () => void }) {
  // Only how it first appeared counts, or later updates would cut it short.
  const [laid] = useState(fresh);
  const heard = useRef(false);
  useEffect(() => {
    if (!laid || heard.current) return;
    heard.current = true;
    layStart();
  }, [laid]);
  return (
    <button
      className={laid ? 'start laid' : 'start'}
      aria-label="Start"
      onClick={() => {
        buzz('start');
        onClick();
      }}
    >
      {/* A picture for each tile, all as big as the whole word and on top of each other. The spans are what floats: Chrome lets the graphics chip move those, but not an svg or a part of one. */}
      {TILES.map(({ art, place }, i) => (
        <span key={i} className="piece" style={{ '--i': i } as CSSProperties}>
          <svg viewBox="0 0 1180 370" aria-hidden="true">
            <g transform={place}>
              <g className="drop"><g className="turn">
                {laid && <g className="back"><PrintTileBack /></g>}
                <g className="front"><PrintTile>{art}</PrintTile></g>
              </g></g>
            </g>
          </svg>
        </span>
      ))}
    </button>
  );
}
