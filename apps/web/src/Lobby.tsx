import type { Seat } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { playerName } from './names.js';
import type { LobbyMessage } from './useTable.js';

interface Props { tableId: string; table: Snapshot['table']; lobby: (m: LobbyMessage) => void }

export function Lobby({ tableId, table, lobby }: Props) {
  const full = table.seats.every((s) => s.name || s.bot);
  return (
    <section className="lobby">
      <h1>Table {tableId}</h1>
      <ol className="seats">
        {table.seats.map((s, i) => (
          <li key={i}>
            <span>{s.name || s.bot ? playerName(table, i as Seat) : 'Empty'}{s.name && !s.connected && ' (away)'}</span>
            {!s.name && !s.bot && <button onClick={() => lobby({ type: 'lobby', op: 'sit', seat: i as Seat })}>Sit</button>}
          </li>
        ))}
      </ol>
      {table.you === null ? (
        <p>{full ? 'This table is full.' : 'Take a seat to play.'}</p>
      ) : (
        <>
          <div className="actions">
            <button className="main" onClick={() => lobby({ type: 'lobby', op: 'start' })}>Start</button>
            <button onClick={() => lobby({ type: 'lobby', op: 'leave' })}>Leave seat</button>
          </div>
          <p>Bots take any empty seats.</p>
        </>
      )}
    </section>
  );
}
