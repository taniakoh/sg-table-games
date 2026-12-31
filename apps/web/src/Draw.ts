import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import type { PlayerView, Tile } from '@sg-table-games/mahjong';
import { found, type Changes } from './changes.js';
import { SLIDE, hide } from './fly.js';
import { play } from './sound.js';

/** Milliseconds. Yours comes from the middle of the table and turns over on the way. Everyone else's slides in from nearby. */
const YOURS = 380;
const THEIRS = 260;

/** Where each player's new tile slides in from: the side of the wall that faces the middle */
const FROM = { right: '-26px 0', far: '0 22px', left: '26px 0' };
const PLACES = ['near', 'right', 'far', 'left'] as const;

/** Flies a face-down copy of your new tile to your hand and turns it over. The real one can already be tapped, but cannot be seen until this lands. Returns what ends it early. */
function deliver(board: HTMLElement, tile: HTMLElement): () => void {
  const to = tile.getBoundingClientRect();
  const from = board.querySelector('.plate')!.getBoundingClientRect();
  const front = tile.cloneNode(true) as HTMLElement;
  front.style.cssText = `position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; animation: none`;
  const back = document.createElement('i');
  // Inside another .hand, for the look of the tiles there
  const copy = document.createElement('div');
  copy.className = 'hand drawing';
  copy.inert = true;
  copy.style.cssText = `left: ${to.x}px; top: ${to.y}px; width: ${to.width}px; height: ${to.height}px`;
  copy.append(back, front);
  board.append(copy);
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
export function useDraws(board: RefObject<HTMLElement | null>, game: PlayerView, changes: Changes) {
  const coming = useRef<{ tile: Tile; land: () => void } | null>(null);

  useLayoutEffect(() => {
    // The game has moved on, so the last one is there at once.
    if (coming.current && coming.current.tile !== game.drawn) coming.current.land();
    const drew = found(changes, 'drew');
    if (!drew || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const place = PLACES[(drew.seat - game.you + 4) % 4];
    if (place === 'near') {
      const tile = board.current!.querySelector<HTMLElement>('.hand > button.drawn');
      // The floating window shows no tiles.
      if (tile?.offsetWidth) coming.current = { tile: drew.tile!, land: deliver(board.current!, tile) };
      return;
    }
    const tile = board.current!.querySelector<HTMLElement>(`.player.${place} .rack .tile:last-child`);
    // It moves only after the delay, because `tileSpots` measures where it lies as soon as the table has changed.
    tile?.animate({ translate: [FROM[place], '0 0'] }, { delay: 1, duration: THEIRS, easing: SLIDE });
    tile?.animate({ opacity: [0, 1] }, { duration: 90, easing: 'ease-out' });
  }, [board, game, changes]);

  useEffect(() => () => coming.current?.land(), []);
}
