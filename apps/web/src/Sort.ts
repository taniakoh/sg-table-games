import { useEffect, useLayoutEffect, useRef } from 'react';
import type { PlayerView, Tile } from '@sg-table-games/mahjong';
import type { Changes } from './changes.js';
import { SLIDE } from './fly.js';
import type { TablePlaces } from './places.js';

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
 * sorted place. Null if your hand is the same.
 */
export function newSort(was: PlayerView, now: PlayerView): { stay: Tile[]; crosses: Tile | null } | null {
  const before = yours(was), after = yours(now);
  if (before.length === after.length && before.every((t, i) => t === after[i])) return null;
  const stay = after.filter((t) => before.includes(t));
  // The one you drew was at the end, so it crosses every tile that now lies after it.
  const crosses = was.drawn !== null && stay.includes(was.drawn) && stay.at(-1) !== was.drawn ? was.drawn : null;
  return { stay, crosses };
}

/** Slides the tiles in your hand to their new places whenever it changes: apart for a new tile, and closed up once some have left. */
export function useSorting(places: TablePlaces, game: PlayerView, changes: Changes) {
  const sliding = useRef<Animation[]>([]);

  useLayoutEffect(() => {
    const was = places.before(changes);
    const { hand, handWidth } = places.measure(game, changes);
    const sort = changes.before && newSort(changes.before, game);
    if (!was || !sort) return;
    // Your hand has changed again, so the last slide is over at once.
    sliding.current.forEach((a) => a.cancel());
    sliding.current = [];
    // The floating window shows no tiles, and a screen that was turned has moved them all.
    if (!handWidth || handWidth !== was.handWidth || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const buttons = places.held('near');
    yours(game).forEach((tile, i) => {
      const from = was.hand.get(tile);
      if (!from) return;
      const to = hand.get(tile)!;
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
  }, [places, game, changes]);

  useEffect(() => () => sliding.current.forEach((a) => a.cancel()), []);
}
