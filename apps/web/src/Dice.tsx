import { useEffect, useRef, useState } from 'react';
import type { PlayerView, Seat } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { Avatar } from './Avatar.js';
import { playerName } from './names.js';
import { play } from './sound.js';
import './dice.css';

/** Milliseconds. The longest roll, 12, and the deal after it must end before the server's `opening` time does. */
export const TIMES = { tumble: 1150, step: 110, hold: 1700 };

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

/** The server's roll: the dice land, then a ring counts their total round the table to the first dealer. */
export function Dice({ table, game, done }: Props) {
  const dice = game.dice!;
  const total = dice[0] + dice[1];
  const [still] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [count, setCount] = useState(still ? total : 0);
  const finish = useRef(done);
  finish.current = done;

  useEffect(() => {
    play('dice');
    const timers = still ? [] : Array.from({ length: total }, (_, i) =>
      setTimeout(() => setCount(i + 1), TIMES.tumble + i * TIMES.step));
    timers.push(setTimeout(() => finish.current(), TIMES.tumble + total * TIMES.step + TIMES.hold));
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
    <div className="roll" aria-hidden="true" onClick={done}>
      <div className={landed ? 'ring landed' : 'ring'}>
        {PLACES.map((place, i) => {
          const seat = ((game.you + i) % 4) as Seat;
          return (
            <span key={place} className={`${place}${seat === at ? ' here' : ''}`}>
              <span className="face">
                <Avatar seat={seat} info={table.seats[seat]} />
                {landed && seat === at && <span className="wind dealer">E</span>}
              </span>
              <b>{who(seat)}</b>
            </span>
          );
        })}
        <div className="dice">{dice.map((value, i) => <Die key={i} value={value} />)}</div>
        <div className="outcome">
          {landed ? (
            <>
              <p className="first"><Avatar seat={game.dealer} info={table.seats[game.dealer]} /><b>{who(game.dealer)}</b> {game.dealer === table.you ? 'deal' : 'deals'} first</p>
              <p className="sum">{dice[0]} + {dice[1]} = {total}</p>
            </>
          ) : <p className="count">{count || 'Who deals first?'}</p>}
        </div>
      </div>
    </div>
  );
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
