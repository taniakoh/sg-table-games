import { Fragment, type CSSProperties, type ReactNode } from 'react';
import { kindOf, type HandResult as Result, type PlayerView, type Seat, type SeatView, type Tile } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { AllHands, useFlip, winningSets } from './AllHands.js';
import { Avatar } from './Avatar.js';
import type { Changes } from './changes.js';
import { NextHand } from './Countdown.js';
import { BackToLobby, LeaveGame } from './LeaveGame.js';
import { AgainButton, ContinueButton, ReadyButton, ShowButton } from './PaintedButton.js';
import { Reaction, reactionTo } from './Reaction.js';
import { Sets } from './Sets.js';
import { TableTop } from './TableTop.js';
import { SmallTile } from './Tile.js';
import { Why } from './Why.js';
import { endingSoon, handsShown, playerName, seatNote, waitingFor } from './names.js';
import { pointsAt, startsAt, usePayout } from './points.js';
import type { LobbyMessage } from './useTable.js';
import './result.css';

interface Props {
  table: Snapshot['table'];
  game: PlayerView;
  /** What just happened, for the animations */
  changes: Changes;
  endsAt: number | null;
  /** True while the Hu cut-in is over this. The points are paid out once it has gone. */
  hold: boolean;
  lobby: (m: LobbyMessage) => void;
}

type Win = Extract<Result, { type: 'win' }>;

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

/** Who pays, and how much each, in as few lines as possible. The one who pays most comes first. */
export function bills(payments: number[], you: Seat | null, name: (seat: Seat) => string): { who: string; each: number; yours: boolean }[] {
  const payers = ([0, 1, 2, 3] as Seat[]).filter((s) => payments[s] < 0);
  const amounts = [...new Set(payers.map((s) => -payments[s]))].sort((a, b) => b - a);
  return amounts.map((each) => {
    const seats = payers.filter((s) => -payments[s] === each);
    const yours = you !== null && seats.includes(you);
    const who = seats.length === 1 ? (yours ? 'You pay' : `${name(seats[0])} pays`) : amounts.length === 1 ? 'Everyone pays' : 'The others pay';
    return { who, each, yours };
  });
}

function WinningHand({ winner, result }: { winner: SeatView; result: Win }) {
  const tile = (t: Tile) => <SmallTile key={t} tile={t} marked={t === result.tile} />;
  // Eight flowers win whatever is in the hand, so the flowers are the hand.
  const sets = result.tile === null ? [winner.bonus.slice(0, 4), winner.bonus.slice(4)] : winningSets(winner.hand ?? [], result);
  const melds = result.tile === null ? [] : winner.melds;
  const count = [...sets, ...melds.map((m) => m.tiles)].reduce((n, s) => n + s.length, 0);
  return (
    <div className="winning-hand" style={{ '--tiles': count, '--sets': sets.length + melds.length } as CSSProperties}>
      <Sets melds={melds} />
      {sets.map((set) => <span key={set[0]} className="meld">{set.map(tile)}</span>)}
    </div>
  );
}

function Tai({ winner, result }: { winner: SeatView; result: Win }) {
  const all = [...winner.melds.flatMap((m) => m.tiles), ...(winner.hand ?? []), ...(result.tile === null ? [] : [result.tile]), ...winner.bonus];
  const capped = result.lines.reduce((sum, l) => sum + l.tai, 0) > result.tai;
  return (
    <>
      <ul className="lines">
        {result.lines.map((l) => (
          <li key={l.name}>
            <span><Why line={l.name} /></span>
            {l.kinds?.map((k) => all.find((t) => kindOf(t) === k)).map((t) => t !== undefined && <SmallTile key={t} tile={t} />)}
            <b>{l.tai}</b>
          </li>
        ))}
      </ul>
      <p className="total"><span>Total{capped && <small> (maximum)</small>}</span> <b>{result.tai} tai</b></p>
    </>
  );
}

/** Someone's points, and what this win did to them. Both change while it is paid out. */
function Paid({ points, change, ms }: { points: number; change: number; ms: number }) {
  if (!change) return <b>{points}</b>;
  const now = pointsAt(points, change, ms);
  const started = ms >= startsAt(change);
  return (
    <>
      <small className={`change ${change > 0 ? 'up' : 'down'}${started ? '' : ' soon'}`}>{signed(change)}</small>
      <b className={started && now !== points ? 'counting' : undefined}>{now}</b>
    </>
  );
}

const SEATS: Seat[] = [0, 1, 2, 3];

/** The pictures of whoever has pressed a sign */
function Who({ table, seats, label }: { table: Snapshot['table']; seats: Seat[]; label: string }) {
  const names = seats.map((s) => playerName(table, s)).join(', ');
  return <span className="who" role="img" aria-label={`${label}: ${names}`} title={names}>{seats.map((s) => <Avatar key={s} seat={s} info={table.seats[s]} />)}</span>;
}

function GetReady({ table, endsAt, lobby }: Pick<Props, 'table' | 'endsAt' | 'lobby'>) {
  const ready = table.you !== null && table.seats[table.you].ready;
  const who = SEATS.filter((s) => table.seats[s].ready);
  return (
    <div className={who.length > 0 && !ready ? 'next-step asked' : 'next-step'}>
      <ReadyButton ready={ready} onClick={() => lobby({ type: 'lobby', op: 'ready' })} />
      <p className={ready ? 'waiting' : undefined}>
        <strong>{ready ? "You're ready" : 'Ready'}</strong><NextHand endsAt={endsAt} />
        {ready && <span className="names">{waitingFor(table.seats)}</span>}
        {who.length > 0 && <Who table={table} seats={who} label="Ready" />}
      </p>
    </div>
  );
}

const CHOICES = { continue: { op: 'continue', label: 'Continue', Button: ContinueButton }, again: { op: 'start', label: 'Play again', Button: AgainButton } } as const;

/** One way to go on after the game. It happens once everyone has chosen it, so the line under it makes way for the people who have. */
function GoOn({ choice, table, lobby, children }: Pick<Props, 'table' | 'lobby'> & { choice: keyof typeof CHOICES; children: ReactNode }) {
  const { op, label, Button } = CHOICES[choice];
  const mine = table.you === null ? null : table.seats[table.you].choice;
  const who = SEATS.filter((s) => table.seats[s].choice === choice);
  return (
    <div className={who.length > 0 && !mine ? 'next-step asked' : 'next-step'}>
      <Button chosen={mine === choice} onClick={() => lobby({ type: 'lobby', op })} />
      <p>
        <strong>{label}</strong>
        {who.length > 0 ? <Who table={table} seats={who} label={label} /> : children}
      </p>
    </div>
  );
}

/** The sign to agree, what it is for, and the people who have. It shakes once when somebody else is the first. Bots always agree, so they are left out. */
function Agree({ table, lobby }: Pick<Props, 'table' | 'lobby'>) {
  const on = table.you !== null && table.seats[table.you].agreed;
  const who = SEATS.filter((s) => table.seats[s].agreed && !table.seats[s].bot && !table.seats[s].away);
  return (
    <div className={who.length > 0 && !on ? 'next-step asked' : 'next-step'}>
      <ShowButton on={on} onClick={() => lobby({ type: 'lobby', op: 'show', on: !on })} />
      <p>
        <strong>Show hands</strong>
        {who.length > 0 ? <Who table={table} seats={who} label="Want to show hands" /> : 'If everyone agrees'}
      </p>
    </div>
  );
}

export function HandResult({ table, game, changes, endsAt, hold, lobby }: Props) {
  const result = game.result!;
  const ms = usePayout(hold);
  const name = (seat: Seat) => playerName(table, seat);
  const note = (seat: Seat) => seatNote(table.seats[seat]);
  const over = game.phase === 'game-over';
  const { best } = game;
  const shown = handsShown(game);
  const ending = endingSoon(table, game);
  const flip = useFlip(game, changes);
  const win = result.type === 'win' ? result : null;
  const winner = win && game.seats[win.winner];
  const seats = over ? [...game.seats].sort((a, b) => b.points - a.points) : game.seats;

  return (
    <section className="result">
      <div className="won">
        {over
          ? <BackToLobby back={() => lobby({ type: 'lobby', op: 'back' })} />
          : <LeaveGame table={table} leave={() => lobby({ type: 'lobby', op: 'leave' })} />}
        {table.you !== null && !shown && <Reaction word={reactionTo(game)} hold={hold} />}
        <header>
          {winner && <Avatar seat={winner.seat} info={table.seats[winner.seat]} />}
          <div>
            <h2>{over ? 'Game over' : !winner ? 'Nobody won this hand' : winner.seat === table.you ? 'You won' : `${name(winner.seat)} won`}</h2>
            {win && winner && <p>{over ? `${winner.seat === table.you ? 'You' : name(winner.seat)} won the last hand, ${win.tai} tai` : win.from === null ? 'Zimo (自摸)' : `Shooter: ${name(win.from)}`}</p>}
          </div>
        </header>
        <div className="laid">
          <TableTop />
          {shown ? <AllHands table={table} game={game} flip={flip} /> : win && winner && <WinningHand winner={winner} result={win} />}
          <div className={over ? 'actions after' : 'actions'}>
            {over ? (
              <>
                <GoOn choice="continue" table={table} lobby={lobby}>Keep points</GoOn>
                <GoOn choice="again" table={table} lobby={lobby}>Start over</GoOn>
              </>
            ) : <GetReady table={table} endsAt={endsAt} lobby={lobby} />}
            {table.you !== null && !shown && <Agree table={table} lobby={lobby} />}
          </div>
        </div>
      </div>
      <div className={over ? 'bill ranking' : 'bill'}>
        {over && <h3>Final ranking</h3>}
        {!over && win && winner && (
          <>
            <Tai winner={winner} result={win} />
            <ul className="pays">
              {bills(win.payments, table.you, name).map((b) => <li key={b.each} className={b.yours ? 'yours' : undefined}><span>{b.who}</span> <b>{b.each}</b></li>)}
            </ul>
          </>
        )}
        <ol className="points" aria-label="Points">
          {seats.map((s) => (
            <li key={s.seat} className={s.seat === table.you ? 'yours' : undefined}>
              <Avatar seat={s.seat} info={table.seats[s.seat]} /> <span>{s.seat === table.you ? 'You' : name(s.seat)}{!over && note(s.seat) && <small className="note">{note(s.seat)}</small>}</span>
              {over ? <><small>{signed(s.points - game.rules.startingPoints)}</small><b>{s.points}</b></> : <Paid points={s.points} change={win?.payments[s.seat] ?? 0} ms={ms} />}
            </li>
          ))}
        </ol>
        {ending && <p className="ending">{ending}</p>}
        {over && best && (
          <p className="best">Biggest hand: {name(best.seat)}, {best.tai} tai in hand {best.handNumber + 1}: {best.lines.map((l, i) => <Fragment key={l.name}>{i > 0 && ', '}<Why line={l.name} short /></Fragment>)}</p>
        )}
      </div>
    </section>
  );
}
