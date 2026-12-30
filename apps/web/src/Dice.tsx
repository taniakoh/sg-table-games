import { useEffect, useRef, useState } from 'react';
import type { PlayerView, Seat } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { Avatar } from './Avatar.js';
import { playerName } from './names.js';
import { INK, RED, reseed, star } from './Print.js';
import { play } from './sound.js';
import './dice.css';

/** Milliseconds. The dice `tumble`, the count goes round, the dealer's sign stays up for `hold`, then every sign goes `home` to its place at the table. */
const TIMES = { tumble: 1150, step: 100, hold: 1500, home: 320 };
/** The last steps of the count, which slow down so that you can see where it will stop */
const SLOWING = [140, 180, 230, 310];

/** When the count reaches each number, from 1 to the total */
export function countTimes(total: number): number[] {
  let at = TIMES.tumble;
  // The first number comes as soon as the dice lie still.
  return Array.from({ length: total }, (_, i) => (at += i === 0 ? 0 : SLOWING[i - total + SLOWING.length] ?? TIMES.step));
}
/** How long it all takes. The longest roll, 12, and the deal after it must end before the server's `opening` time does. */
export const rollLasts = (total: number) => countTimes(total).at(-1)! + TIMES.hold + TIMES.home;

/** True if a game has just begun in front of this player. Someone who joins or comes back later does not see the roll. */
export function justStarted(was: { game: PlayerView | null } | null, now: { game: PlayerView | null } | null): boolean {
  const game = now?.game;
  if (!was || !game?.dice || game.result || game.version !== 0) return false;
  return was.game === null || was.game.phase === 'game-over';
}

const dealerText = (table: Snapshot['table'], dealer: Seat) =>
  dealer === table.you ? 'You deal first' : `${playerName(table, dealer)} deals first`;

/** For screen readers, which get no animation. */
export const rollText = (table: Snapshot['table'], game: PlayerView) =>
  `The dice show ${game.dice!.join(' and ')}. ${dealerText(table, game.dealer)}.`;

/** Everyone in the order they play, seen from your seat */
const PLACES = ['near', 'right', 'far', 'left'] as const;

interface Props { table: Snapshot['table']; game: PlayerView; done: () => void }

reseed(5);
/** Behind the sign of whoever deals first */
const BURST = star([100, 100], 16, 98, 72, 1);

/**
 * The server's roll. The dice land, then the total is counted aloud round the table: each player's sign jumps up with its
 * number on it. The last one is painted red, and all four go to their places at the table.
 */
export function Dice({ table, game, done }: Props) {
  const dice = game.dice!;
  const total = dice[0] + dice[1];
  const [still] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [count, setCount] = useState(still ? total : 0);
  const [leaving, setLeaving] = useState(false);
  const ring = useRef<HTMLDivElement>(null);
  const finish = useRef(done);
  finish.current = done;

  useEffect(() => {
    play('dice');
    const timers = still ? [] : countTimes(total).map((at, i) => setTimeout(() => {
      setCount(i + 1);
      play(i + 1 === total ? 'dealer' : 'count');
    }, at));
    const lasts = rollLasts(total);
    if (!still) timers.push(setTimeout(() => { setLeaving(true); goHome(ring.current!); }, lasts - TIMES.home));
    timers.push(setTimeout(() => finish.current(), lasts));
    // Any key skips it, and still does what it would have done.
    const skip = () => finish.current();
    window.addEventListener('keydown', skip);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener('keydown', skip);
    };
  }, [still, total]);

  const landed = count === total;
  /** Seat 0 counts as 1. */
  const at = count ? (count - 1) % 4 : null;
  const who = (seat: Seat) => (seat === table.you ? 'You' : playerName(table, seat));
  return (
    <div className={leaving ? 'roll going-home' : 'roll'} aria-hidden="true" onClick={done}>
      <div className={landed ? 'ring landed' : 'ring'} ref={ring}>
        {PLACES.map((place, i) => {
          const seat = ((game.you + i) % 4) as Seat;
          const here = seat === at;
          return (
            <span key={place} className={`banner ${place}${here ? ' here' : ''}`}>
              {landed && here && <svg className="burst" viewBox="0 0 200 200"><path d={BURST} fill={INK} transform="translate(4 5)" /><path d={BURST} fill={RED} stroke={INK} strokeWidth="3" /></svg>}
              <span className="face">
                <Avatar seat={seat} info={table.seats[seat]} />
                {landed && here && <span className="wind dealer">E</span>}
              </span>
              <b>{who(seat)}</b>
              {here && !landed && <i key={count} className="counted">{count}</i>}
            </span>
          );
        })}
        <div className="dice">{dice.map((value, i) => <Die key={i} value={value} />)}</div>
        <div className="outcome">
          {landed ? (
            <>
              <p className="first"><b>{who(game.dealer)}</b> {game.dealer === table.you ? 'deal' : 'deals'} first</p>
              <p className="sum">{dice[0]} + {dice[1]} = {total}</p>
            </>
          ) : <p className="count">Who deals first?</p>}
        </div>
      </div>
    </div>
  );
}

/** Sends each sign to its player's place on the table underneath, picture onto picture. It fades into the real sign as it arrives. */
function goHome(ring: HTMLElement) {
  for (const place of PLACES) {
    const sign = ring.querySelector<HTMLElement>(`.${place}`)!;
    const picture = sign.querySelector('.avatar')!;
    const to = document.querySelector(`.player.${place} .portrait`)?.getBoundingClientRect();
    // As it looks now: the dealer's sign is larger and the others smaller than they are laid out.
    const now = picture.getBoundingClientRect();
    // The floating window shows neither.
    if (!to?.width || !now.width) continue;
    sign.style.transition = 'none';
    sign.style.animation = 'none';
    sign.style.transform = 'none';
    const box = sign.getBoundingClientRect(), laid = picture.getBoundingClientRect();
    const [x, y] = [laid.x + laid.width / 2, laid.y + laid.height / 2];
    sign.style.transformOrigin = `${x - box.x}px ${y - box.y}px`;
    const over = (r: DOMRect) => `translate(${r.x + r.width / 2 - x}px, ${r.y + r.height / 2 - y}px) scale(${r.width / laid.width})`;
    sign.animate([{ transform: over(now) }, { transform: over(to) }], { duration: TIMES.home, easing: 'cubic-bezier(0.5, 0, 0.2, 1)', fill: 'both' });
    sign.animate([{ opacity: getComputedStyle(sign).opacity }, { opacity: 1, offset: 0.3 }, { opacity: 1, offset: 0.78 }, { opacity: 0 }], { duration: TIMES.home, fill: 'both' });
  }
}

/** Which of the nine places on a face have a pip */
const PIPS = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
/** How to turn the die so that each number ends up on top, once dice.css has tipped it. Opposite faces add up to 7. */
const TURNS = [[0, 0], [-90, 0], [0, -90], [0, 90], [90, 0], [0, 180]];

function Die({ value }: { value: number }) {
  return <span className="die"><Cube value={value} /></span>;
}

/** The six sides, turned so that `value` faces you. The size is `--die`. */
export function Cube({ value }: { value: number }) {
  const [x, y] = TURNS[value - 1];
  return (
    <span className="cube" style={{ '--x': `${x}deg`, '--y': `${y}deg` } as React.CSSProperties}>
      {PIPS.map((pips, i) => (
        <span key={i} className={`side side-${i + 1}`}>
          {Array.from({ length: 9 }, (_, n) => <i key={n} className={pips.includes(n) ? 'pip' : undefined} />)}
        </span>
      ))}
    </span>
  );
}
