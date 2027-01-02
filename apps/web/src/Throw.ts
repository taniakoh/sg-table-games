import { useEffect, useLayoutEffect, useRef } from 'react';
import type { PlayerView, Tile } from '@sg-table-games/mahjong';
import { found, type Changes } from './changes.js';
import { startOf } from './Callout.js';
import { fly, hide } from './fly.js';
import { land as landHard } from './land.js';
import type { TablePlaces } from './places.js';

/** Milliseconds. The discard sound starts with the flight, and its recordings all knock on the table 90 to 150 ms in, so the tile lands on the knock. */
const FLY_TIME = 150;

/** The tile to throw, if any. A cut-in covers the table, and the tile would fly underneath it. */
export const toThrow = (changes: Changes) => (found(changes, 'called') ? undefined : found(changes, 'threw'));

/** Throws each new discard from its owner's hand to its place on the table. The game carries on underneath, so nobody waits for it. */
export function useThrows(places: TablePlaces, game: PlayerView, changes: Changes) {
  const flying = useRef<{ tile: Tile; land: () => void } | null>(null);

  useLayoutEffect(() => {
    // The next throw is here, or the tile has been taken, so this one lands at once. Someone passing does not cut it short.
    if (flying.current && flying.current.tile !== game.latestDiscard) flying.current.land();
    const were = places.before(changes);
    const thrown = toThrow(changes);
    if (!changes.before || !were || !thrown || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const from = startOf({ seat: thrown.seat, tiles: [thrown.tile], last: 0, claimed: false }, game.you, were);
    const el = places.discard();
    const to = places.measure(game, changes).discard;
    // The floating window shows no tiles.
    if (!el || !from?.width || !to?.width) return;
    const show = hide(el);
    // Other players' tiles are seen edge on, so only one from your own hand sets off at the size it had.
    const table = places.table.current!;
    // Never quite the same throw twice
    const spin = (Math.random() - 0.5) * 70;
    const land = fly(table, el, from, { to, time: FLY_TIME, easing: 'cubic-bezier(0.3, 0, 0.75, 0.85)', lift: 1.5, spin, hit: () => landHard(table, el) }, () => { show(); flying.current = null; });
    flying.current = { tile: thrown.tile, land };
  }, [places, game, changes]);

  useEffect(() => () => flying.current?.land(), []);
}
