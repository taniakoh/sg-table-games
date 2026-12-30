import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Callout, newCall, startOf, tileSpots, type Call, type Spots } from './Callout.js';
import { Dice, justStarted, rollText } from './Dice.js';
import { ERRORS, announcement } from './names.js';
import { HandResult } from './HandResult.js';
import { Loading } from './Loading.js';
import { Lobby } from './Lobby.js';
import { presenceFor } from './presence.js';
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
      ) : <Loading>Logging in with Discord</Loading>}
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

  // Most moves change nothing on the profile, so Discord hears only about those that do.
  const shown = useRef('');
  useEffect(() => {
    if (!current || !session.present) return;
    const presence = presenceFor(current), key = JSON.stringify(presence);
    if (key === shown.current) return;
    shown.current = key;
    session.present(presence);
  }, [current, session]);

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
  const spots = useRef<Spots | null>(null);
  useLayoutEffect(() => {
    if (status !== 'live') { known.current = null; return; }
    const made = newCall(known.current, game);
    if (made) setCall({ ...made, version: game!.version, from: startOf(made, known.current!, spots.current!) });
    // Never in the way of a claim. A hu stays over its result while people tap Ready, but not into the next hand.
    else if (!game || game.claimable || game.handNumber !== known.current?.handNumber || (game.result && !known.current.result)) setCall(null);
    known.current = game;
    spots.current = tileSpots();
  }, [game, status]);

  return (
    <main>
      <p role="status" className={status === 'lost' ? 'lost' : undefined}>
        {status === 'lost' ? <Loading>Connection lost. Reconnecting</Loading> : error && ERRORS[error]}
      </p>
      {/* Always on the page, because screen readers only announce changes to something already there. */}
      <p className="announcement" aria-live="polite">
        {status === 'live' && current?.game && `${rolling ? `${rollText(current.table, current.game)} ` : ''}${announcement(current.table, current.game)}`}
      </p>
      {!current && status === 'joining' && !error && <Loading>Joining the table</Loading>}
      {/* Shows the last known table while reconnecting, with every button off. */}
      <fieldset disabled={status !== 'live'}>
        {current && !current.game && <Lobby title={session.title} table={current.table} lobby={lobby} />}
        {current?.game && (
          current.game.result
            ? <HandResult table={current.table} game={current.game} endsAt={current.endsAt} lobby={lobby} />
            : <Table table={current.table} game={current.game} endsAt={current.endsAt} waiting={waiting} act={act} rolling={rolling || justStarted(seen.current, current)} />
        )}
      </fieldset>
      {call && current && game && <Callout key={call.version} call={call} you={game.you} table={current.table} from={call.from} done={() => setCall(null)} />}
      {rolling && current?.game?.dice && <Dice table={current.table} game={current.game} done={() => setRolling(false)} />}
    </main>
  );
}
