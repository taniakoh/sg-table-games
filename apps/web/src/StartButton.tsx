import type { CSSProperties } from 'react';
import { PrintTile, reseed, word } from './Print.js';

reseed(31);
/** Drawn once, because every call paints the letters a little differently. Each tile stands a bit crooked, as if put down by hand. */
const TILES = [...'START'].map((letter, i) => ({
  art: word({ text: letter, x: 34, y: 58, width: 160, height: 180 }),
  place: `translate(${12 + i * 232} ${[22, 12, 26, 10, 20][i]}) rotate(${[-3, 2, -1.5, 3, -2][i]} 110 156)`,
}));

/** Starts the game: five mahjong tiles that spell the word, printed like the call-outs. */
export function StartButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      className="start"
      aria-label="Start"
      onClick={() => {
        // A trial, to find out whether Discord lets phones vibrate (#36). iPhones have no `vibrate`.
        navigator.vibrate?.(200);
        onClick();
      }}
    >
      <svg viewBox="0 0 1180 370" aria-hidden="true">
        {TILES.map(({ art, place }, i) => (
          <g key={i} transform={place}><g className="piece" style={{ '--i': i } as CSSProperties}><PrintTile>{art}</PrintTile></g></g>
        ))}
      </svg>
    </button>
  );
}
