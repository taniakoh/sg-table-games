import { useEffect, useLayoutEffect, useRef } from 'react';
import type { PlayerView, Tile } from '@sg-table-games/mahjong';
import { found, type Changes } from './changes.js';
import { SLIDE, hide } from './fly.js';
import { sideOf, type TablePlaces } from './places.js';
import { play } from './sound.js';

/** Milliseconds. Yours comes from the middle of the table and turns over on the way. Everyone else's slides in from nearby. */
const YOURS = 380;
const THEIRS = 260;

/** Where each player's new tile slides in from: the side of the wall that faces the middle */
const FROM = { right: '-26px 0', far: '0 22px', left: '26px 0' };

/** Flies a face-down copy of your new tile to your hand and turns it over. The real one can already be tapped, but cannot be seen until this lands. Returns what ends it early. */
function deliver(places: TablePlaces, tile: HTMLElement): () => void {
  const to = tile.getBoundingClientRect();
  const from = places.sign()!.getBoundingClientRect();
  const front = tile.cloneNode(true) as HTMLElement;
  front.style.cssText = `position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; animation: none`;
  const back = document.createElement('i');
  // Inside another .hand, for the look of the tiles there
  const copy = document.createElement('div');
  copy.className = 'hand drawing';
  copy.inert = true;
  copy.style.cssText = `left: ${to.x}px; top: ${to.y}px; width: ${to.width}px; height: ${to.height}px`;
  copy.append(back, front);
  places.table.current!.append(copy);
  const show = hide(tile);

  const x = from.x + from.width / 2 - to.x - to.width / 2;
  const y = from.y + from.height / 2 - to.y - to.height / 2;
  const flight = copy.animate([{ transform: `translate(${x}px, ${y}px) scale(0.5)` }, { transform: 'none' }], { duration: YOURS, easing: SLIDE, fill: 'forwards' });
  back.animate({ transform: ['scaleX(1)', 'scaleX(0)'] }, { delay: YOURS * 0.28, duration: YOURS * 0.22, easing: 'ease-in', fill: 'both' });
  front.animate({ transform: ['scaleX(0)', 'scaleX(1)'] }, { delay: YOURS * 0.5, duration: YOURS * 0.28, easing: 'ease-out', fill: 'both' });
  let over = false;
  const end = () => {
    if (over) return;
    over = true;
    flight.cancel();
    copy.remove();
    show();
  };
  flight.onfinish = () => {
    end();
    play('deal');
  };
  return end;
}

/** Brings each new tile from the wall to whoever drew it. */
export function useDraws(places: TablePlaces, game: PlayerView, changes: Changes) {
  const coming = useRef<{ tile: Tile; land: () => void } | null>(null);

  useLayoutEffect(() => {
    // The game has moved on, so the last one is there at once.
    if (coming.current && coming.current.tile !== game.drawn) coming.current.land();
    const drew = found(changes, 'drew');
    if (!drew || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const side = sideOf(drew.seat, game.you);
    if (side === 'near') {
      const tile = places.drawn();
      // The floating window shows no tiles.
      if (tile?.offsetWidth) coming.current = { tile: drew.tile!, land: deliver(places, tile) };
      return;
    }
    const tile = places.lastHeld(side);
    // It moves only after the delay, because `tileSpots` measures where it lies as soon as the table has changed.
    tile?.animate({ translate: [FROM[side], '0 0'] }, { delay: 1, duration: THEIRS, easing: SLIDE });
    tile?.animate({ opacity: [0, 1] }, { duration: 90, easing: 'ease-out' });
  }, [places, game, changes]);

  useEffect(() => () => coming.current?.land(), []);
}
