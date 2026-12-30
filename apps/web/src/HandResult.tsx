import type { PlayerView, Seat } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { Avatar } from './Avatar.js';
import { Countdown } from './Countdown.js';
import { Sets } from './Sets.js';
import { SmallTile } from './Tile.js';
import { playerName } from './names.js';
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
  const winner = result.type === 'win' ? game.seats[result.winner] : null;

  return (
    <section className="result">
      <div className="details">
        {result.type === 'draw' || !winner ? <h2>Nobody won this hand</h2> : (
          <>
            <h2>{name(winner.seat)} won with {result.tai} tai</h2>
            <p>{result.from === null ? 'Self-draw' : `Discarded by ${name(result.from)}`}</p>
            <div className="shown">
              <Sets melds={winner.melds} named />
              <span className="meld">
                {[...(winner.hand ?? [])].filter((t) => t !== result.tile).sort((a, b) => a - b).map((t) => <SmallTile key={t} tile={t} named />)}
              </span>
              {result.tile !== null && <span className="meld"><SmallTile tile={result.tile} marked named /></span>}
              {winner.bonus.length > 0 && <span className="meld">{winner.bonus.map((t) => <SmallTile key={t} tile={t} named />)}</span>}
            </div>
            <ul className="tai">{result.lines.map((l) => <li key={l.name}><span>{l.name}</span> <span>{l.tai} tai</span></li>)}</ul>
          </>
        )}
      </div>
      <div className="scores">
        <table>
          <caption>{over ? 'Final ranking' : 'Payments'}</caption>
          <thead><tr><th scope="col">Player</th><th scope="col">{over ? 'Won or lost' : 'This win'}</th><th scope="col">Points</th></tr></thead>
          <tbody>
            {seats.map((s) => (
              <tr key={s.seat}>
                <th scope="row"><span className="person"><Avatar seat={s.seat} info={table.seats[s.seat]} /> {name(s.seat)}</span></th>
                <td>{over ? signed(s.points - game.rules.startingPoints) : result.type === 'win' ? signed(result.payments[s.seat]) : '0'}</td>
                <td>{s.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {over && best && (
          <p>Biggest hand: {name(best.seat)}, {best.tai} tai in hand {best.handNumber + 1} ({best.lines.map((l) => l.name).join(', ')})</p>
        )}
        {over ? (
          <div className="actions">
            <button className="main" onClick={() => lobby({ type: 'lobby', op: 'start' })}>Play again</button>
            <button onClick={() => lobby({ type: 'lobby', op: 'back' })}>Back to lobby</button>
          </div>
        ) : (
          <div className="actions">
            <button className="main" disabled={ready} onClick={() => lobby({ type: 'lobby', op: 'ready' })}>
              {ready ? 'Waiting for the others' : 'Ready'}
            </button>
            <span>Next hand in <Countdown endsAt={endsAt} /></span>
          </div>
        )}
      </div>
    </section>
  );
}
