import type { CSSProperties, ReactNode } from 'react';
import { EAST, WHITE } from '@sg-table-games/mahjong';
import { Picture } from './Art.js';
import { Cube } from './Dice.js';

const HONOURS = Array.from({ length: WHITE - EAST + 1 }, (_, i) => EAST + i);

/** What is loading, over a die that bounces along a row of tiles and turns each one over: first up, to show the winds and dragons, then back down. */
export function Loading({ children }: { children: ReactNode }) {
  return (
    <span className="loading">
      <span className="words">{children}<span className="ellipsis" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></span>
      <span className="bounce" aria-hidden="true"><span><Cube value={1} /></span></span>
      <span className="turning" aria-hidden="true">
        {HONOURS.map((kind, i) => (
          <i key={kind} style={{ '--i': i } as CSSProperties}>
            <span className="front"><Picture kind={kind} /></span>
            <span className="under" />
            {/* The four rounded corners of the block */}
            <b /><b /><b /><b />
          </i>
        ))}
      </span>
    </span>
  );
}
