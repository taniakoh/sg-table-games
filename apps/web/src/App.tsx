import { ERRORS } from './names.js';
import { HandResult } from './HandResult.js';
import { Lobby } from './Lobby.js';
import { Table } from './Table.js';
import { useTable } from './useTable.js';

/** Tabs with the same ?table= share a table. */
function tableFromUrl(): string {
  const id = new URLSearchParams(location.search).get('table') ?? '';
  return /^[A-Za-z0-9_-]{1,100}$/.test(id) ? id : 'main';
}
const tableId = tableFromUrl();

export function App() {
  const { current, status, error, waiting, act, lobby } = useTable(tableId);

  return (
    <main>
      <p role="status">
        {status === 'lost' ? 'Connection lost. Reconnecting…' : error && ERRORS[error]}
      </p>
      {!current && status === 'joining' && !error && <p className="joining">Joining table {tableId}…</p>}
      {/* Shows the last known table while reconnecting, with every button off. */}
      <fieldset disabled={status !== 'live'}>
        {current && !current.game && <Lobby tableId={tableId} table={current.table} lobby={lobby} />}
        {current?.game && (
          current.game.result
            ? <HandResult table={current.table} game={current.game} endsAt={current.endsAt} lobby={lobby} />
            : <Table table={current.table} game={current.game} endsAt={current.endsAt} waiting={waiting} act={act} />
        )}
      </fieldset>
    </main>
  );
}
