import { useLayoutEffect, useRef } from 'react';
import type { PlayerView, Seat } from '@sg-table-games/mahjong';
import { unplayed } from './Bonus.js';
import { play } from './sound.js';
import './deal.css';

/** Milliseconds. Tiles go out in 16 handfuls, `apart` from each other, and yours `turn` over at the end. */
interface Times { shuffle: number; apart: number; fly: number; turn: number }
/** For the first hand of a game, and for every later one */
export const FULL: Times = { shuffle: 1200, apart: 75, fly: 320, turn: 300 };
export const SHORT: Times = { shuffle: 550, apart: 48, fly: 260, turn: 260 };
const HANDFULS = 16;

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
/** How often the shuffle rattles */
const RATTLE = 95;
/** Where a tile is at each step of the shuffle, in turns round its own half of the heap */
const STEPS = [0, 0.3, 0.62, 0.86, 1];

/**
 * For show only: every hand is already dealt, and the tiles here are blank backs. They are mixed in the middle, then fly
 * to where the real ones lie. deal.css hides those until this shows them.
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
    const reach = { x: Math.min(top.width * 0.11, 150), y: Math.min(top.height * 0.2, 110) };
    const landed = times.shuffle + (HANDFULS - 1) * times.apart + times.fly;

    handfuls(dealer, [0, 1, 2, 3].map((s) => at(s as Seat).length)).forEach(({ seat, from, to }, turn) => {
      const leaves = times.shuffle + turn * times.apart;
      const lands = leaves + times.fly;
      timers.push(setTimeout(() => play('deal'), lands));
      for (const real of at(seat).slice(from, to)) {
        const spot = real.getBoundingClientRect();
        const back = document.createElement('span');
        back.style.cssText = `left:${middle.x - small / 2}px;top:${middle.y - small * 0.65}px`;
        // The first to leave lie on top of the heap.
        layer.current!.prepend(back);

        // Two hands push the tiles round in two circles that turn against each other.
        const side = Math.random() < 0.5 ? -1 : 1;
        const start = Math.random() * Math.PI * 2;
        const spin = Math.random() * 360;
        const heap = STEPS.map((step) => {
          const angle = start + side * step * Math.PI * (times === FULL ? 3 : 1.5);
          const out = Math.sqrt(Math.random()) * 0.8 + 0.2;
          const x = (side * 0.65 + Math.cos(angle) * out) * reach.x;
          const y = Math.sin(angle) * out * reach.y;
          return `translate(${x}px, ${y}px) rotate(${spin + side * step * 200}deg) scale(1, 1)`;
        });
        const there = `translate(${spot.x + spot.width / 2 - middle.x}px, ${spot.y + spot.height / 2 - middle.y}px) rotate(0deg)`;
        const held = `${there} scale(${spot.width / small}, ${spot.height / (small * 1.3)})`;
        animate(back, heap.map((transform, i) => ({ transform, offset: STEPS[i], easing: 'ease-in-out' })), { duration: times.shuffle, fill: 'both' });
        animate(back, [{ opacity: 0 }, { opacity: 1 }], { duration: 150, fill: 'backwards' });
        animate(back, [{ transform: heap.at(-1)! }, { transform: held }], { delay: leaves, duration: times.fly, easing: 'cubic-bezier(0.25, 0.7, 0.35, 1)', fill: 'forwards' });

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
    for (let t = 0; t < times.shuffle - RATTLE; t += RATTLE) timers.push(setTimeout(() => play('shuffle'), t));
    timers.push(setTimeout(() => finish.current(), lasts(times)));

    // Any key skips it, and still does what it would have done. After a change of size the tiles would land in the wrong places.
    const skip = () => finish.current();
    window.addEventListener('keydown', skip);
    window.addEventListener('resize', skip);
    const el = layer.current!;
    return () => {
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
