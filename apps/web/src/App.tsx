import { useEffect, useRef, useState } from 'react';
import { ERRORS, announcement } from './names.js';
import { HandResult } from './HandResult.js';
import { Lobby } from './Lobby.js';
import { browserSession, discordSession, inDiscord, type Session } from './session.js';
import { cuesFor, play } from './sound.js';
import { Table } from './Table.js';
import { useTable } from './useTable.js';

export function App() {
  const [session, setSession] = useState<Session | null>(() => (inDiscord ? null : browserSession()));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!session && !failed) discordSession().then(setSession, () => setFailed(true));
  }, [session, failed]);

  if (session) return <Game session={session} />;
  return (
    <main className="notice">
      {failed ? (
        <>
          <p role="alert">Could not log in with Discord.</p>
          <button className="main" onClick={() => setFailed(false)}>Try again</button>
        </>
      ) : <p>Logging in with Discord…</p>}
    </main>
  );
}

function Game({ session }: { session: Session }) {
  const { current, status, error, waiting, act, lobby } = useTable(session);

  const game = current?.game ?? null;
  const last = useRef(game);
  useEffect(() => {
    cuesFor(last.current, game).forEach(play);
    last.current = game;
  }, [game]);

  return (
    <main>
      <p role="status">
        {status === 'lost' ? 'Connection lost. Reconnecting…' : error && ERRORS[error]}
      </p>
      {/* Always on the page, because screen readers only announce changes to something already there. */}
      <p className="announcement" aria-live="polite">
        {status === 'live' && current?.game && announcement(current.table, current.game)}
      </p>
      {!current && status === 'joining' && !error && <p className="joining"><span>Joining the table…</span></p>}
      {/* Shows the last known table while reconnecting, with every button off. */}
      <fieldset disabled={status !== 'live'}>
        {current && !current.game && <Lobby title={session.title} table={current.table} lobby={lobby} />}
        {current?.game && (
          current.game.result
            ? <HandResult table={current.table} game={current.game} endsAt={current.endsAt} lobby={lobby} />
            : <Table table={current.table} game={current.game} endsAt={current.endsAt} waiting={waiting} act={act} />
        )}
      </fieldset>
    </main>
  );
}
