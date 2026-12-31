import { useLayoutEffect, useRef } from 'react';
import type { PlayerView, Seat } from '@sg-table-games/mahjong';
import { unplayed } from './changes.js';
import { EDGE, mix, type Spot } from './shuffle.js';
import { play } from './sound.js';
import './deal.css';

/** Milliseconds. The heap is mixed, then squared up into a wall by the end of `shuffle`. Tiles go out in 16 handfuls, `apart` from each other, and yours `turn` over at the end. */
interface Times { shuffle: number; square: number; apart: number; fly: number; turn: number }
/** For the first hand of a game, and for every later one */
export const FULL: Times = { shuffle: 2100, square: 380, apart: 75, fly: 320, turn: 300 };
export const SHORT: Times = { shuffle: 1000, square: 280, apart: 48, fly: 260, turn: 260 };
const HANDFULS = 16;

/** How much longer than planned the tiles may take, in milliseconds */
export const LATE = 200;
/** Must be shorter than the time the server adds: `opening` with the longest roll of the dice, and `deal` without. */
export const lasts = (t: Times) => t.shuffle + (HANDFULS - 1) * t.apart + t.fly + t.turn;

/** True if a hand has just begun in front of this player. `was` is null for someone who has only now joined or come back, and they see no deal. */
export function justDealt(was: { game: PlayerView | null } | null, now: { game: PlayerView | null } | null): boolean {
  const game = now?.game;
  if (!was || !game || game.phase !== 'turn' || game.result || !unplayed(game)) return false;
  return !was.game || was.game.phase === 'game-over' || was.game.handNumber !== game.handNumber;
}

/** Which tiles go to whom, in order: from the dealer round the table, four at a time and then what is left. */
export function handfuls(dealer: Seat, counts: number[]): { seat: Seat; from: number; to: number }[] {
  return Array.from({ length: HANDFULS }, (_, i) => {
    const seat = ((dealer + i) % 4) as Seat;
    const from = Math.floor(i / 4) * 4;
    return { seat, from, to: from < 12 ? from + 4 : counts[seat] };
  });
}

/** The tiles each player holds, as they are drawn on the table, from your seat in the order they play */
const HELD = ['.hand > button', '.player.right .rack .tile', '.player.far .rack .tile', '.player.left .rack .tile'];
/** Tiles in the heap. The ones nobody is dealt stay behind as the wall. */
const HEAP = 72;
/** Where tile `i` stands in the wall: two rows, each two tiles high. A column is one handful of four, so the wall is dealt away from one end. */
export function inWall(i: number, width: number): { x: number; y: number; top: boolean } {
  const column = Math.floor(i / 4), [row, top] = [Math.floor((i % 4) / 2), i % 2 === 0];
  return { x: (column - (HEAP / 4 - 1) / 2) * width, y: (row ? 1 : -1) * width * 0.85 - (top ? width * 0.26 : 0), top };
}

/**
 * For show only: every hand is already dealt, and the tiles here are blank backs. They are mixed by hand
 * and squared up into a wall in the middle, then fly to where the real ones lie. deal.css hides those until this shows them.
 */
export function Deal({ game, done }: { game: PlayerView; done: () => void }) {
  const layer = useRef<HTMLDivElement>(null);
  const finish = useRef(done);
  finish.current = done;
  const { dealer, you } = game;

  useLayoutEffect(() => {
    const times = game.handNumber === 0 ? FULL : SHORT;
    const tiles = HELD.map((selector) => [...document.querySelectorAll<HTMLElement>(`.table ${selector}`)]);
    const top = document.querySelector('.table .top')?.getBoundingClientRect();
    const at = (seat: Seat) => tiles[(seat - you + 4) % 4];
    const moves: Animation[] = [];
    const timers: ReturnType<typeof setTimeout>[] = [];
    const animate = (el: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions) => moves.push(el.animate(frames, options));
    // The floating window shows no tiles.
    if (!top || !tiles.some((t) => t[0]?.getBoundingClientRect().width)) {
      timers.push(setTimeout(() => finish.current()));
      return () => timers.forEach(clearTimeout);
    }

    const small = parseFloat(getComputedStyle(layer.current!).getPropertyValue('--small')) || 24;
    // A little lower than halfway, because the far player's tiles take the top edge
    const middle = { x: top.x + top.width / 2, y: top.y + top.height * 0.56 };
    // The heap is mixed in the middle of the marble itself, and no tile hangs over its edge.
    const slab = document.querySelector('.table .slab')?.getBoundingClientRect() ?? top;
    const lower = slab.y + slab.height / 2 - middle.y;
    const reach = { x: Math.min(top.width * 0.27, 330), y: Math.min(top.height * 0.29, (slab.height / 2 - small) / EDGE, 175) };
    // On a narrow table the wall is drawn smaller, to fit.
    const wall = Math.min(1, (top.width * 0.66) / ((HEAP / 4) * small));
    const wash = times.shuffle - times.square;
    const landed = times.shuffle + (HANDFULS - 1) * times.apart + times.fly;

    const { paths, rattles } = mix({ count: HEAP, time: wash, reach, size: small });
    for (const spot of paths.flat()) spot.y += lower;
    // Each column of the wall is made from the tiles that ended up nearest to it.
    paths.sort((a, b) => a.at(-1)!.x - b.at(-1)!.x);

    /** Puts tile `i` of the wall through the shuffle. Returns it, and how it lies in the wall. */
    const shuffled = (i: number) => {
      const back = document.createElement('span');
      const slot = inWall(i, small * wall);
      back.style.cssText = `left:${middle.x - small / 2}px;top:${middle.y - small * 0.65}px;z-index:${slot.top ? 1 : 0}`;
      layer.current!.append(back);
      const path = paths[i]!;
      const end = path.at(-1)!;
      const at = ({ x, y, turn }: Spot, scale = 1) => `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${scale}, ${scale})`;
      // The nearest way up that lies straight
      const stood = at({ ...slot, turn: Math.round(end.turn / 360) * 360 }, wall);
      const straight = at({ ...slot, turn: 0 }, wall);
      animate(back, path.map((spot) => ({ transform: at(spot) })), { duration: wash, fill: 'both' });
      animate(back, [{ opacity: 0 }, { opacity: 1 }], { duration: 110, fill: 'backwards' });
      // The wall closes up from the end that is dealt first, and every tile is in before that end is needed.
      const wait = (i / HEAP) * times.square * 0.35;
      animate(back, [{ transform: at(end) }, { transform: stood }], { delay: wash + wait, duration: times.square * 0.55, easing: 'cubic-bezier(0.6, 0, 0.3, 1)', fill: 'forwards' });
      return { back, straight };
    };
    let used = 0;
    timers.push(setTimeout(() => play('deal'), wash + times.square * 0.5), setTimeout(() => play('deal'), wash + times.square * 0.85));

    handfuls(dealer, [0, 1, 2, 3].map((s) => at(s as Seat).length)).forEach(({ seat, from, to }, turn) => {
      const leaves = times.shuffle + turn * times.apart;
      const lands = leaves + times.fly;
      timers.push(setTimeout(() => play('deal'), lands));
      for (const real of at(seat).slice(from, to)) {
        const spot = real.getBoundingClientRect();
        const { back, straight } = shuffled(used++);
        const there = `translate(${spot.x + spot.width / 2 - middle.x}px, ${spot.y + spot.height / 2 - middle.y}px) rotate(0deg)`;
        const held = `${there} scale(${spot.width / small}, ${spot.height / (small * 1.3)})`;
        animate(back, [{ transform: straight }, { transform: held }], { delay: leaves, duration: times.fly, easing: 'cubic-bezier(0.25, 0.7, 0.35, 1)', fill: 'forwards' });

        const half = times.turn / 2;
        if (seat === you) {
          animate(back, [{ transform: held }, { transform: `${there} scale(0, ${spot.height / (small * 1.3)})` }], { delay: landed, duration: half, easing: 'ease-in', fill: 'forwards' });
          animate(real, [{ transform: 'scaleX(0)', opacity: 1 }, { transform: 'none', opacity: 1 }], { delay: landed + half, duration: half, easing: 'ease-out', fill: 'forwards' });
        } else {
          animate(back, [{ opacity: 0 }, { opacity: 0 }], { delay: lands, duration: 1, fill: 'forwards' });
          animate(real, [{ opacity: 1 }, { opacity: 1 }], { delay: lands, duration: 1, fill: 'forwards' });
        }
      }
    });
    // What is left of the wall shrinks into the little one on the plate, which counts it.
    const count = document.querySelector('.table .plate')?.getBoundingClientRect() ?? top;
    const rest = `translate(${count.x + count.width / 2 - middle.x}px, ${count.y + count.height / 2 - middle.y}px) rotate(0deg) scale(0.4, 0.4)`;
    while (used < HEAP) {
      const { back, straight } = shuffled(used++);
      animate(back, [{ transform: straight, opacity: 1 }, { transform: rest, opacity: 0 }], { delay: landed, duration: times.turn, easing: 'ease-in', fill: 'forwards' });
    }
    for (const t of rattles) timers.push(setTimeout(() => play('shuffle'), t));
    // Ends with the last tile, which on a slow phone can be a little later than planned. The timer is for a hidden page, where nothing moves.
    let gone = false;
    Promise.all(moves.map((m) => m.finished)).then(() => { if (!gone) finish.current(); }, () => {});
    timers.push(setTimeout(() => finish.current(), lasts(times) + LATE));

    // Any key skips it, and still does what it would have done. After a change of size the tiles would land in the wrong places.
    const skip = () => finish.current();
    window.addEventListener('keydown', skip);
    window.addEventListener('resize', skip);
    const el = layer.current!;
    return () => {
      gone = true;
      timers.forEach(clearTimeout);
      moves.forEach((m) => m.cancel());
      el.replaceChildren();
      window.removeEventListener('keydown', skip);
      window.removeEventListener('resize', skip);
    };
    // One deal from start to end, whatever else changes at the table
  }, []);

  return <div className="deal" ref={layer} aria-hidden="true" onClick={done} />;
}
