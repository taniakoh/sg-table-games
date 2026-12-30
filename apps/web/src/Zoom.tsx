import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { PlayerView, Tile } from '@sg-table-games/mahjong';
import { TileFace } from './Tile.js';
import './zoom.css';

export interface Box { x: number; y: number; width: number; height: number }

/** Pixels between a tile and its large version */
const GAP = 8;
/** Pixels kept clear at the edge of the screen */
const EDGE = 4;
/** Milliseconds it stays after the mouse leaves, which carries it over the gap to the next tile */
const LINGER = 80;

const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

/** Where the large version goes: beside the tile, wholly on screen, and off everything in `avoid`, or as nearly so as there is room for. */
export function placeZoom(tile: Box, size: { width: number; height: number }, screen: { width: number; height: number }, avoid: Box[]): { x: number; y: number } {
  const { width, height } = size;
  const within = (at: number, length: number, room: number) => Math.max(EDGE, Math.min(at, room - length - EDGE));
  const above = tile.y - GAP - height;
  const below = tile.y + tile.height + GAP;
  const before = tile.x - GAP - width;
  const after = tile.x + tile.width + GAP;
  // Centred on the tile first, then level with either end of it
  const across = [tile.x + (tile.width - width) / 2, tile.x, tile.x + tile.width - width];
  const down = [tile.y + (tile.height - height) / 2, tile.y, tile.y + tile.height - height];
  const spots = [
    ...across.map((x) => ({ x, y: above })), ...across.map((x) => ({ x, y: below })),
    ...down.map((y) => ({ x: after, y })), ...down.map((y) => ({ x: before, y })),
  ].map(({ x, y }) => ({ x: within(x, width, screen.width), y: within(y, height, screen.height) }));
  let best = spots[0];
  let least = Infinity;
  for (const spot of spots) {
    const box = { ...spot, ...size };
    // Hiding the tile itself is worst.
    const covered = overlap(box, tile) * 100 + avoid.reduce((sum, a) => sum + overlap(box, a), 0);
    if (covered < least) { best = spot; least = covered; }
  }
  return best;
}

/** A tile being thrown, claimed or laid down, itself or with its set */
const moving = (el: HTMLElement) => [el, el.parentElement!].some((e) => e.getAnimations().length > 0);

interface Held { tile: Tile; el: HTMLElement; at: DOMRect }

/** Shows a larger version of the face-up table tile under the mouse. Those tiles carry `data-zoom`. */
export function Zoom({ board, game }: { board: RefObject<HTMLElement | null>; game: PlayerView }) {
  const [held, setHeld] = useState<Held | null>(null);
  const large = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = board.current!;
    let leaving: ReturnType<typeof setTimeout> | undefined;
    let over: HTMLElement | null = null;
    const stop = () => { clearTimeout(leaving); leaving = undefined; over = null; setHeld(null); };
    const leave = () => { over = null; leaving ??= setTimeout(stop, LINGER); };
    const point = (e: PointerEvent) => {
      // A finger only touches a tile to tap it, which writes its name on the plate.
      const tile = e.pointerType === 'touch' ? null : (e.target as HTMLElement).closest<HTMLElement>('[data-zoom]');
      if (!tile || moving(tile)) { leave(); return; }
      clearTimeout(leaving);
      leaving = undefined;
      if (tile === over) return;
      over = tile;
      setHeld({ tile: Number(tile.dataset.zoom), el: tile, at: tile.getBoundingClientRect() });
    };
    el.addEventListener('pointerover', point);
    // A tile that was still moving when the mouse reached it
    el.addEventListener('pointermove', point);
    el.addEventListener('pointerleave', leave);
    window.addEventListener('resize', stop);
    return () => {
      clearTimeout(leaving);
      el.removeEventListener('pointerover', point);
      el.removeEventListener('pointermove', point);
      el.removeEventListener('pointerleave', leave);
      window.removeEventListener('resize', stop);
    };
  }, [board]);

  // The tile may have been taken, or moved to make room for others.
  useLayoutEffect(() => {
    setHeld((was) => {
      if (!was) return was;
      const now = was.el.getBoundingClientRect();
      return was.el.isConnected && now.x === was.at.x && now.y === was.at.y && now.width === was.at.width ? was : null;
    });
  }, [game]);

  useLayoutEffect(() => {
    const el = large.current;
    if (!held || !el) return;
    // Your hand, your moves, and who everyone is waiting for
    const avoid = [...board.current!.querySelectorAll('.hand, .moves, .plate, .timer')].map((e) => e.getBoundingClientRect());
    const { x, y } = placeZoom(held.at, { width: el.offsetWidth, height: el.offsetHeight }, { width: innerWidth, height: innerHeight }, avoid);
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
  }, [board, held]);

  // The tile itself already has a name for screen readers.
  return held && <div className="zoom" ref={large} aria-hidden="true"><TileFace tile={held.tile} big /></div>;
}
