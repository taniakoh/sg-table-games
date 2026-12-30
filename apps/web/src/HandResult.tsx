import type { PlayerView, Seat, SeatView } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { Avatar } from './Avatar.js';
import { Countdown } from './Countdown.js';
import { IconButton } from './Icon.js';
import { Sets } from './Sets.js';
import { SmallTile } from './Tile.js';
import { playerName, shortLine } from './names.js';
import type { LobbyMessage } from './useTable.js';

interface Props {
  table: Snapshot['table'];
  game: PlayerView;
  endsAt: number | null;
  lobby: (m: LobbyMessage) => void;
}

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

export function HandResult({ table, game, endsAt, lobby }: Props) {
  const result = game.result!;
  const name = (seat: Seat) => playerName(table, seat);
  const over = game.phase === 'game-over';
  const { best } = game;
  const ready = table.you !== null && table.seats[table.you].ready;
  const seats = over ? [...game.seats].sort((a, b) => b.points - a.points) : game.seats;
  /** Points won or lost: over the whole game once it ends, otherwise by this win */
  const change = (s: SeatView) => (over ? s.points - game.rules.startingPoints : result.type === 'win' ? result.payments[s.seat] : 0);
  const winner = result.type === 'win' ? game.seats[result.winner] : null;

  return (
    <section className="result">
      <div className="details">
        {result.type === 'draw' || !winner ? <h2>Nobody won this hand</h2> : (
          <>
            <header>
              <div>
                <h2>{name(winner.seat)} won</h2>
                <p>{result.from === null ? 'Zimo (自摸)' : `Shooter: ${name(result.from)}`}</p>
              </div>
              <p className="worth"><span><b>{result.tai}</b> tai</span></p>
            </header>
            <div className="shown">
              <Sets melds={winner.melds} />
              <span className="meld">
                {[...(winner.hand ?? [])].filter((t) => t !== result.tile).sort((a, b) => a - b).map((t) => <SmallTile key={t} tile={t} />)}
              </span>
              {result.tile !== null && <span className="meld"><SmallTile tile={result.tile} marked /></span>}
              {winner.bonus.length > 0 && <span className="meld">{winner.bonus.map((t) => <SmallTile key={t} tile={t} />)}</span>}
            </div>
            <ul className="tai">{result.lines.map((l) => <li key={l.name}><span>{l.name}</span> <b>{l.tai}</b></li>)}</ul>
            {result.lines.reduce((sum, l) => sum + l.tai, 0) > result.tai && <p className="limit">{result.tai} tai is the maximum at this table.</p>}
          </>
        )}
      </div>
      <div className="scores">
        <table>
          <caption>{over ? 'Final ranking' : 'Payments'}</caption>
          <thead><tr><th scope="col">Player</th><th scope="col">{over ? 'Won or lost' : 'This win'}</th><th scope="col">Points</th></tr></thead>
          <tbody>
            {seats.map((s) => (
              <tr key={s.seat} className={!over && s.seat === winner?.seat ? 'won' : undefined}>
                <th scope="row"><span className="person"><Avatar seat={s.seat} info={table.seats[s.seat]} /> {name(s.seat)}</span></th>
                <td className={change(s) > 0 ? 'up' : change(s) < 0 ? 'down' : undefined}>{signed(change(s))}</td>
                <td>{s.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {over && best && (
          <p>Biggest hand: {name(best.seat)}, {best.tai} tai in hand {best.handNumber + 1} ({best.lines.map((l) => shortLine(l.name)).join(', ')})</p>
        )}
        {over ? (
          <div className="actions">
            <IconButton icon="again" label="Play again" className="main" onClick={() => lobby({ type: 'lobby', op: 'start' })} />
            <IconButton icon="leave" label="Back to lobby" onClick={() => lobby({ type: 'lobby', op: 'back' })} />
          </div>
        ) : (
          <div className="actions">
            <IconButton icon="ready" label="Ready" className="main" disabled={ready} onClick={() => lobby({ type: 'lobby', op: 'ready' })} />
            <span>{ready ? 'Waiting for the others' : 'Ready?'} Next hand in <Countdown endsAt={endsAt} /></span>
          </div>
        )}
      </div>
    </section>
  );
}
