import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react';
import type { PlayerView, Seat, Tile } from '@sg-table-games/mahjong';
import { reseed, word } from './Print.js';
import { SmallTile } from './Tile.js';
import './callout.css';

/** Milliseconds from the call until it is gone. The game carries on underneath. */
export const CALL_TIME = 1300;
/** How long the taken tile travels. callout.css waits for it. */
const FLY_TIME = 260;

/** `taken` is the tile that was claimed. `pair` came from the hand of whoever called. */
export interface Call { seat: Seat; taken: Tile; pair: Tile[] }

/** The pong that was just made, if any. `was` is null for someone who has only now joined or come back, and they see nothing. */
export function newPong(was: PlayerView | null, now: PlayerView | null): Call | null {
  if (!was || !now || now.result || was.handNumber !== now.handNumber) return null;
  for (const { seat, melds } of now.seats) {
    const last = melds.at(-1);
    if (last?.type !== 'pong' || melds.length <= was.seats[seat].melds.length) continue;
    const taken = last.tiles.find((t) => t === was.latestDiscard) ?? last.tiles[0];
    return { seat, taken, pair: last.tiles.filter((t) => t !== taken) };
  }
  return null;
}

/** Where the newest discard lies on the screen. Ask before the table changes, because a pong takes it away. */
export const discardSpot = (): DOMRect | null =>
  document.querySelector('.discards .tile.marked, .discards .tile.latest')?.getBoundingClientRect() ?? null;

/** Where each player's call appears, in the order they play from you */
const PLACES = ['near', 'right', 'far', 'left'] as const;

// Drawn once, so that the letters keep their shape.
reseed(11);
const PONG = word({ text: 'PONG', x: 10, y: 14, width: 424, height: 128, slope: -14 });

interface Props { call: Call; you: Seat; /** Where the taken tile was */ from: DOMRect | null; done: () => void }

/** Someone's pong, in front of them: the discard they took flies to the two from their hand. It never takes a tap, so nobody has to wait for it. */
export function Callout({ call, you, from, done }: Props) {
  const finish = useRef(done);
  finish.current = done;
  useEffect(() => {
    const timer = setTimeout(() => finish.current(), CALL_TIME);
    return () => clearTimeout(timer);
  }, []);

  const taken = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = taken.current!;
    if (!from || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const to = el.getBoundingClientRect();
    const x = from.x + from.width / 2 - to.x - to.width / 2;
    const y = from.y + from.height / 2 - to.y - to.height / 2;
    const flight = el.animate(
      [{ transform: `translate(${x}px, ${y}px) scale(${from.width / to.width})` }, { transform: 'none' }],
      { duration: FLY_TIME, easing: 'cubic-bezier(0.5, 0, 0.8, 0.6)' },
    );
    return () => flight.cancel();
  }, [from]);

  return (
    <div
      className={`callout ${PLACES[(call.seat - you + 4) % 4]}`}
      style={{ '--call': `${CALL_TIME}ms`, '--fly': `${FLY_TIME}ms` } as CSSProperties}
      aria-hidden="true"
    >
      <div>
        <div className="three">
          <span className="held"><SmallTile tile={call.pair[0]} /></span>
          <span className="taken" ref={taken}><SmallTile tile={call.taken} marked /></span>
          <span className="held"><SmallTile tile={call.pair[1]} /></span>
        </div>
        <svg className="word" viewBox="0 0 450 176">{PONG}</svg>
      </div>
    </div>
  );
}
