import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import type { PlayerView, Tile } from '@sg-table-games/mahjong';
import { SLIDE } from './fly.js';

/** Milliseconds */
const SORT_TIME = 300;
/** How far the tile you drew rises as it crosses the others, as a share of its height */
const RISE = 0.2;

/** Your tiles from left to right: sorted, with the one you just drew at the end */
export function inOrder(tiles: readonly Tile[], drawn: Tile | null): Tile[] {
  const sorted = tiles.filter((t) => t !== drawn).sort((a, b) => a - b);
  return drawn === null ? sorted : [...sorted, drawn];
}

const yours = (view: PlayerView) => inOrder(view.seats[view.you].hand ?? [], view.drawn);

/**
 * Which of your tiles stay in your hand while others join or leave it, and which one of them crosses the rest to its
 * sorted place. Null if your hand is the same. `was` is null for someone who has only now joined or come back.
 */
export function newSort(was: PlayerView | null, now: PlayerView): { stay: Tile[]; crosses: Tile | null } | null {
  // The deal has its own animation.
  if (!was || was.handNumber !== now.handNumber || now.result) return null;
  const before = yours(was), after = yours(now);
  if (before.length === after.length && before.every((t, i) => t === after[i])) return null;
  const stay = after.filter((t) => before.includes(t));
  // The one you drew was at the end, so it crosses every tile that now lies after it.
  const crosses = was.drawn !== null && stay.includes(was.drawn) && stay.at(-1) !== was.drawn ? was.drawn : null;
  return { stay, crosses };
}

interface Place { x: number; y: number }

/** Slides the tiles in your hand to their new places whenever it changes: apart for a new tile, and closed up once some have left. */
export function useSorting(board: RefObject<HTMLElement | null>, game: PlayerView) {
  // What the last live view showed, and where each of your tiles lay in a hand this wide
  const known = useRef<{ game: PlayerView; places: Map<Tile, Place>; width: number } | null>(null);
  const sliding = useRef<Animation[]>([]);

  // After every render, because the connection can drop without the game changing
  useLayoutEffect(() => {
    if (board.current!.closest('fieldset:disabled')) { known.current = null; return; }
    const was = known.current;
    if (was?.game === game) return;
    const row = board.current!.querySelector<HTMLElement>('.hand')!;
    const buttons = [...row.querySelectorAll<HTMLElement>(':scope > button')];
    // Where they lie in the layout, which a tile that is still sliding does not change
    const places = new Map(yours(game).map((t, i) => [t, { x: buttons[i].offsetLeft, y: buttons[i].offsetTop }]));
    const width = row.offsetWidth;
    known.current = { game, places, width };

    const sort = newSort(was?.game ?? null, game);
    if (!was || !sort) return;
    // Your hand has changed again, so the last slide is over at once.
    sliding.current.forEach((a) => a.cancel());
    sliding.current = [];
    // The floating window shows no tiles, and a screen that was turned has moved them all.
    if (!width || width !== was.width || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    yours(game).forEach((tile, i) => {
      const from = was.places.get(tile);
      if (!from) return;
      const to = places.get(tile)!;
      const el = buttons[i];
      const x = from.x - to.x, y = from.y - to.y;
      // Added to the lift of a picked tile, so that neither stops the other
      const move = (frames: Keyframe[], easing: string) => sliding.current.push(el.animate(frames, { duration: SORT_TIME, easing, composite: 'add' }));
      if (x || y) move([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'translate(0, 0)' }], SLIDE);
      if (tile !== sort.crosses) return;
      move([
        { transform: 'translateY(0)', zIndex: 2, easing: 'ease-out' },
        { transform: `translateY(${-el.offsetHeight * RISE}px)`, zIndex: 2, offset: 0.3, easing: 'ease-in-out' },
        { transform: 'translateY(0)', zIndex: 2 },
      ], 'linear');
    });
  });

  useEffect(() => () => sliding.current.forEach((a) => a.cancel()), []);
}
