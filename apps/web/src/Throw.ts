import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import type { PlayerView, Seat, Tile } from '@sg-table-games/mahjong';
import { newCall } from './changes.js';
import { startOf, tileSpots, type Spots } from './Callout.js';
import { fly, hide } from './fly.js';
import { land as landHard } from './land.js';

/** Milliseconds. The discard sound starts with the flight, and its recordings all knock on the table 90 to 150 ms in, so the tile lands on the knock. */
const FLY_TIME = 150;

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
    const show = hide(el);
    // Other players' tiles are seen edge on, so only one from your own hand sets off at the size it had.
    const table = board.current!;
    // Never quite the same throw twice
    const spin = (Math.random() - 0.5) * 70;
    const land = fly(table, el, from, { time: FLY_TIME, easing: 'cubic-bezier(0.3, 0, 0.75, 0.85)', lift: 1.5, spin, hit: () => landHard(table, el) }, () => { show(); flying.current = null; });
    flying.current = { tile: thrown.tile, land };
  });

  useEffect(() => () => flying.current?.land(), []);
}
