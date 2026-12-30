import type { Seat } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import type { LobbyMessage } from './useTable.js';

interface Props { title: string; table: Snapshot['table']; lobby: (m: LobbyMessage) => void }

export function Lobby({ title, table, lobby }: Props) {
  const full = table.seats.every((s) => s.name || s.bot);
  return (
    <section className="lobby">
      <h1>{title}</h1>
      <ol className="seats">
        {table.seats.map((s, i) => (
          <li key={i}>
            {s.avatar
              ? <img className="avatar" src={s.avatar} alt="" />
              : <span className="avatar" aria-hidden="true">{s.bot ? 'B' : s.name && [...s.name][0]}</span>}
            <span className="who">{s.bot ? `Bot ${i + 1}` : s.name ?? 'Empty'}</span>
            {s.name && <small>{i === table.you ? 'You' : s.connected ? 'Here' : 'Away'}</small>}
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
