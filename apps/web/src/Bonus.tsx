import { useLayoutEffect, useRef } from 'react';
import type { PlayerView, Tile } from '@sg-table-games/mahjong';
import { found, type Changes } from './changes.js';
import type { TablePlaces } from './places.js';
import { play } from './sound.js';
import { SmallTile } from './Tile.js';

/** Someone's flowers, seasons and animals, lying face up beside them for the whole hand. */
export function Bonus({ name, tiles }: { name: string; tiles: Tile[] }) {
  if (!tiles.length) return null;
  return (
    <div className={tiles.length > 4 ? 'bonus many' : 'bonus'} role="group" aria-label={`${name}, bonus tiles`}>
      {tiles.map((t) => <span key={t} data-bonus={t}><SmallTile tile={t} zoom /></span>)}
    </div>
  );
}

/** Milliseconds. A tile is held up, then laid down. */
export const PLACE = { time: 850, lands: 0.82, apart: 130 };

/** Bonus tiles that are held back until the deal is over, and the hand they belong to */
interface Waiting { hand: number; tiles: Tile[] }

/** What is waiting after this change. Coming back to a hand that has gone on without you makes the old ones old news, but a deal you are still watching goes on. */
export function stillWaiting(old: Waiting, hand: number, changes: Changes, wait: boolean): Waiting {
  const stale = old.hand !== hand || found(changes, 'began') || (!changes.before && !wait);
  return { hand, tiles: [...(stale ? [] : old.tiles), ...found(changes, 'bonus')?.tiles ?? []] };
}

/** Holds each new bonus tile up in front of its owner, large, and then lays it down beside them. While the deal is over the table they `wait`. */
export function usePlacing(places: TablePlaces, { handNumber }: PlayerView, changes: Changes, wait: boolean) {
  const heard = useRef<Changes | null>(null);
  const waiting = useRef<Waiting>({ hand: handNumber, tiles: [] });
  useLayoutEffect(() => {
    // This also runs when the wait ends, which is not news.
    if (heard.current !== changes) waiting.current = stillWaiting(waiting.current, handNumber, changes, wait);
    heard.current = changes;
    if (wait) return;
    const fresh = waiting.current.tiles;
    waiting.current = { hand: handNumber, tiles: [] };
    if (!fresh.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // This one, even if a new table is there by the time they all lie down
    const table = places.table.current!;
    const middle = places.middle()!.getBoundingClientRect();
    fresh.forEach((tile, i) => {
      const el = places.bonus(tile);
      const at = el?.getBoundingClientRect();
      // The floating window shows no tiles.
      if (!el || !at?.width) return;
      const x = (middle.x + middle.width / 2 - at.x) * 0.3;
      const y = (middle.y + middle.height / 2 - at.y) * 0.45;
      const up = `translate(${x}px, ${y}px) scale(2.4)`;
      places.playerAround(el)?.toggleAttribute('data-placing', true);
      el.animate([
        { transform: `translate(${x}px, ${y}px) scale(1.6)`, opacity: 0, zIndex: 4, easing: 'ease-out' },
        { transform: up, opacity: 1, zIndex: 4, offset: 0.2 },
        { transform: up, opacity: 1, zIndex: 4, offset: 0.6, easing: 'cubic-bezier(0.5, 0, 0.8, 0.6)' },
        { transform: 'none', opacity: 1, zIndex: 4, offset: PLACE.lands },
        { transform: 'scale(1.12)', opacity: 1, zIndex: 4, offset: 0.9 },
        { transform: 'none', opacity: 1, zIndex: 4 },
      ], { duration: PLACE.time, delay: i * PLACE.apart, fill: 'backwards' });
      setTimeout(() => play('discard'), i * PLACE.apart + PLACE.time * PLACE.lands);
    });
    const end = (fresh.length - 1) * PLACE.apart + PLACE.time;
    setTimeout(() => {
      table.querySelectorAll('[data-placing]').forEach((el) => el.removeAttribute('data-placing'));
    }, end);
  }, [places, handNumber, changes, wait]);
}
