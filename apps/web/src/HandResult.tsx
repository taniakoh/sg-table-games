import { Fragment, type CSSProperties } from 'react';
import { kindOf, type HandResult as Result, type PlayerView, type Seat, type SeatView, type Tile } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { Avatar } from './Avatar.js';
import { Clock } from './Countdown.js';
import { LeaveGame } from './LeaveGame.js';
import { AgainButton, LeaveButton, ReadyButton } from './PaintedButton.js';
import { Order } from './Order.js';
import { Reaction, reactionTo } from './Reaction.js';
import { Sets } from './Sets.js';
import { TableTop } from './TableTop.js';
import { SmallTile } from './Tile.js';
import { Why } from './Why.js';
import { playerName, seatNote, waitingFor } from './names.js';
import { pointsAt, startsAt, usePayout } from './points.js';
import type { LobbyMessage } from './useTable.js';
import './result.css';

interface Props {
  table: Snapshot['table'];
  game: PlayerView;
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
  const held = (winner.hand ?? []).filter((t) => t !== result.tile).sort((a, b) => a - b);
  // Eight flowers win whatever is in the hand, so the flowers are the hand.
  const sets = result.tile === null ? [winner.bonus.slice(0, 4), winner.bonus.slice(4)] : result.sets ?? [held, [result.tile]];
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

export function HandResult({ table, game, endsAt, hold, lobby }: Props) {
  const result = game.result!;
  const ms = usePayout(hold);
  const name = (seat: Seat) => playerName(table, seat);
  const note = (seat: Seat) => seatNote(table.seats[seat]);
  const over = game.phase === 'game-over';
  const { best } = game;
  const ready = table.you !== null && table.seats[table.you].ready;
  const win = result.type === 'win' ? result : null;
  const winner = win && game.seats[win.winner];
  const seats = over ? [...game.seats].sort((a, b) => b.points - a.points) : game.seats;

  return (
    <section className="result">
      <div className="won">
        {!over && <LeaveGame table={table} leave={() => lobby({ type: 'lobby', op: 'leave' })} />}
        {table.you !== null && <Reaction word={reactionTo(game)} hold={hold} />}
        <header>
          {winner && <Avatar seat={winner.seat} info={table.seats[winner.seat]} />}
          <div>
            <h2>{!winner ? 'Nobody won this hand' : winner.seat === table.you ? 'You won' : `${name(winner.seat)} won`}</h2>
            {win && <p>{win.from === null ? 'Zimo (自摸)' : `Shooter: ${name(win.from)}`}{over && `, ${win.tai} tai`}</p>}
          </div>
        </header>
        <div className="laid">
          <TableTop />
          {win && winner && <WinningHand winner={winner} result={win} />}
          <div className="actions">
            {over ? (
              <>
                <AgainButton onClick={() => lobby({ type: 'lobby', op: 'start' })} />
                <LeaveButton onClick={() => lobby({ type: 'lobby', op: 'back' })} />
              </>
            ) : (
              <>
                <ReadyButton ready={ready} onClick={() => lobby({ type: 'lobby', op: 'ready' })} />
                <Clock endsAt={endsAt} total={null} />
                {ready ? <p className="waiting"><strong>You're ready</strong>{waitingFor(table.seats)}</p> : <span>Next hand</span>}
              </>
            )}
            {table.you !== null && <Order seat={table.you} fresh={false} />}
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
        {over && best && (
          <p className="best">Biggest hand: {name(best.seat)}, {best.tai} tai in hand {best.handNumber + 1}: {best.lines.map((l, i) => <Fragment key={l.name}>{i > 0 && ', '}<Why line={l.name} short /></Fragment>)}</p>
        )}
      </div>
    </section>
  );
}
