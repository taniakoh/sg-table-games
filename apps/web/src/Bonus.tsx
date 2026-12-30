import { useLayoutEffect, useRef, type RefObject } from 'react';
import type { PlayerView, Tile } from '@sg-table-games/mahjong';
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
const PLACE = { time: 850, lands: 0.82, apart: 130 };

const shown = (game: PlayerView) => game.seats.flatMap((s) => s.bonus);

/** True until the first move of a hand */
export const unplayed = (game: PlayerView) => game.latestDiscard === null && !game.seats.some((s) => s.discards.length || s.melds.length);

/** The bonus tiles to show being placed. `seen` is null when the table first appears: only a hand nobody has played in is new. */
export function newBonus(seen: ReadonlySet<Tile> | null, game: PlayerView): Tile[] {
  if (seen) return shown(game).filter((t) => !seen.has(t));
  return unplayed(game) ? shown(game) : [];
}

/** Holds each new bonus tile up in front of its owner, large, and then lays it down beside them. */
export function usePlacing(board: RefObject<HTMLElement | null>, game: PlayerView, wait: boolean) {
  const seen = useRef<ReadonlySet<Tile> | null>(null);
  useLayoutEffect(() => {
    if (wait) return;
    const fresh = newBonus(seen.current, game);
    seen.current = new Set(shown(game));
    if (!fresh.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const middle = board.current!.querySelector('.top')!.getBoundingClientRect();
    fresh.forEach((tile, i) => {
      const el = board.current!.querySelector<HTMLElement>(`[data-bonus='${tile}']`);
      const at = el?.getBoundingClientRect();
      // The floating window shows no tiles.
      if (!el || !at?.width) return;
      const x = (middle.x + middle.width / 2 - at.x) * 0.3;
      const y = (middle.y + middle.height / 2 - at.y) * 0.45;
      const up = `translate(${x}px, ${y}px) scale(2.4)`;
      el.closest('.player')?.toggleAttribute('data-placing', true);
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
      board.current?.querySelectorAll('[data-placing]').forEach((el) => el.removeAttribute('data-placing'));
    }, end);
  }, [board, game, wait]);
}
