import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import type { PlayerView, Seat, Tile } from '@sg-table-games/mahjong';
import { newCall, startOf, tileSpots, type Spots } from './Callout.js';
import './throw.css';

/** Milliseconds. The discard sound starts with the flight, and its recordings all knock on the table 90 to 150 ms in, so the tile lands on the knock. */
const FLY_TIME = 150;
const SETTLE_TIME = 200;

/** The tile that was just thrown, if any. `was` is null for someone who has only now joined or come back, and they see it already lying there. */
export function newThrow(was: PlayerView | null, now: PlayerView): { seat: Seat; tile: Tile } | null {
  const tile = now.latestDiscard;
  if (!was || was.handNumber !== now.handNumber || now.result || tile === null || tile === was.latestDiscard) return null;
  // A cut-in covers the table, and the tile would fly underneath it.
  if (newCall(was, now)) return null;
  const thrower = now.seats.find((s) => s.discards.at(-1) === tile);
  return thrower ? { seat: thrower.seat, tile } : null;
}

/** Throws each new discard from its owner's hand to its place on the table. The game carries on underneath, so nobody waits for it. */
export function useThrows(board: RefObject<HTMLElement | null>, game: PlayerView) {
  // What the last live view showed, and where its tiles lay
  const known = useRef<{ game: PlayerView; spots: Spots } | null>(null);
  const flying = useRef<{ tile: Tile; land: () => void } | null>(null);

  // After every render, because the connection can drop without the game changing
  useLayoutEffect(() => {
    // The table is switched off while the connection is lost. Anything thrown meanwhile is old news.
    if (board.current!.closest('fieldset:disabled')) { known.current = null; return; }
    const was = known.current;
    if (was?.game === game) return;
    known.current = { game, spots: tileSpots() };
    // The next throw is here, or the tile has been taken, so this one lands at once. Someone passing does not cut it short.
    if (flying.current && flying.current.tile !== game.latestDiscard) flying.current.land();
    const thrown = newThrow(was?.game ?? null, game);
    if (!was || !thrown || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const from = startOf({ seat: thrown.seat, tiles: [thrown.tile], last: 0, claimed: false }, was.game, was.spots);
    const el = board.current!.querySelector<HTMLElement>('.discards :is(.latest, .marked)');
    // The floating window shows no tiles.
    if (!el || !from?.width || !el.offsetWidth) return;
    const land = fly(board.current!, el, from, () => { flying.current = null; });
    flying.current = { tile: thrown.tile, land };
  });

  useEffect(() => () => flying.current?.land(), []);
}

/**
 * Flies a copy of the tile, while the real one waits unseen in its place. Moving the real one would mislead `useFit`,
 * which measures the discards, and a cut-in, which starts from where the discard lies. Returns a way to land it early.
 */
function fly(board: HTMLElement, el: HTMLElement, from: DOMRect, landed: () => void) {
  const to = el.getBoundingClientRect();
  const copy = el.cloneNode(true) as HTMLElement;
  // The real tile gets its mark as it lands.
  copy.className = 'tile thrown';
  copy.removeAttribute('title');
  copy.removeAttribute('role');
  copy.removeAttribute('aria-label');
  copy.setAttribute('aria-hidden', 'true');
  copy.style.cssText = `left: ${to.x}px; top: ${to.y}px; --small: ${to.width}px`;
  board.append(copy);

  const x = from.x + from.width / 2 - to.x - to.width / 2;
  const y = from.y + from.height / 2 - to.y - to.height / 2;
  // Other players' tiles are seen edge on, so only one from your own hand starts at the size it had. All are nearer to you in the air.
  const start = Math.max(1.5, from.width / to.width);
  const flight = copy.animate(
    [{ transform: `translate(${x}px, ${y}px) scale(${start})` }, { transform: 'scale(1.15)' }],
    { duration: FLY_TIME, easing: 'cubic-bezier(0.3, 0, 0.75, 0.85)', fill: 'forwards' },
  );
  const hidden = el.animate({ opacity: [0, 0] }, { duration: FLY_TIME, fill: 'forwards' });
  let over = false;
  const land = () => {
    if (over) return;
    over = true;
    flight.cancel();
    hidden.cancel();
    copy.remove();
    landed();
  };
  flight.onfinish = () => {
    land();
    el.animate(
      [{ transform: 'scale(1.15)', zIndex: 1 }, { transform: 'scale(0.96)', zIndex: 1, offset: 0.45 }, { transform: 'none', zIndex: 1 }],
      { duration: SETTLE_TIME, easing: 'ease-out' },
    );
  };
  return land;
}
