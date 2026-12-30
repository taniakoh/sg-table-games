import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Callout, discardSpot, newPong, type Call } from './Callout.js';
import { Dice, justStarted, rollText } from './Dice.js';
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

  // Before the screen is painted, so that the table does not flash up ahead of the dice
  const seen = useRef(current);
  const [rolling, setRolling] = useState(false);
  useLayoutEffect(() => {
    if (justStarted(seen.current, current)) setRolling(true);
    // Somebody skipped the dice and has already moved.
    else if (!game || game.version > 0) setRolling(false);
    seen.current = current;
  }, [current, game]);

  // What the last live view showed. Anything called during a drop is old news, so it is forgotten.
  const known = useRef<typeof game>(null);
  const [call, setCall] = useState<(Call & { version: number; from: DOMRect | null }) | null>(null);
  const spot = useRef<DOMRect | null>(null);
  useLayoutEffect(() => {
    if (status !== 'live') { known.current = null; return; }
    const pong = newPong(known.current, game);
    if (pong) setCall({ ...pong, version: game!.version, from: spot.current });
    // Never in the way of a claim or a result
    else if (!game || game.claimable || game.result) setCall(null);
    known.current = game;
    spot.current = discardSpot();
  }, [game, status]);

  return (
    <main>
      <p role="status">
        {status === 'lost' ? 'Connection lost. Reconnecting…' : error && ERRORS[error]}
      </p>
      {/* Always on the page, because screen readers only announce changes to something already there. */}
      <p className="announcement" aria-live="polite">
        {status === 'live' && current?.game && `${rolling ? `${rollText(current.table, current.game)} ` : ''}${announcement(current.table, current.game)}`}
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
      {call && game && <Callout key={call.version} call={call} you={game.you} from={call.from} done={() => setCall(null)} />}
      {rolling && current?.game?.dice && <Dice table={current.table} game={current.game} done={() => setRolling(false)} />}
    </main>
  );
}
