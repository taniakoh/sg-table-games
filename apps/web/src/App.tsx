import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PlayerView } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { Callout, newCall, startOf, tileSpots, type Call, type Spots } from './Callout.js';
import { unplayed, useChanges } from './changes.js';
import { Deal, justDealt } from './Deal.js';
import { Dice, justStarted, rollText } from './Dice.js';
import { ERRORS, announcement, peopleNews } from './names.js';
import { buzz, buzzFor } from './haptics.js';
import { HandResult } from './HandResult.js';
import { Leaving, wayBetween, type Screen } from './Leaving.js';
import { Loading } from './Loading.js';
import { tableName } from './tableName.js';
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

/** What to show over the table before the first move, if this change of view began a hand */
function openingOf(was: { game: PlayerView | null } | null, now: { game: PlayerView | null } | null): 'dice' | 'deal' | null {
  if (justStarted(was, now)) return 'dice';
  return justDealt(was, now) && !still() ? 'deal' : null;
}
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function Game({ session }: { session: Session }) {
  const { current, status, error, waiting, playedForYou, act, lobby } = useTable(session);

  const game = current?.game ?? null;
  const changes = useChanges(current, status === 'live');
  useEffect(() => {
    const cues = cuesFor(changes);
    cues.forEach(play);
    buzz(buzzFor(cues));
  }, [changes]);

  // Most moves change nothing on the profile, so Discord hears only about those that do.
  const shown = useRef('');
  useEffect(() => {
    if (!current || !session.present) return;
    const presence = presenceFor(current), key = JSON.stringify(presence);
    if (key === shown.current) return;
    shown.current = key;
    session.present(presence);
  }, [current, session]);

  // Before the screen is painted, so that the table does not flash up ahead of the dice or the deal
  /** What the last live view showed. A hand that began during a drop has no opening. */
  const seen = useRef<typeof current>(null);
  const [opening, setOpening] = useState<'dice' | 'deal' | null>(null);
  useLayoutEffect(() => {
    if (status !== 'live') { seen.current = null; return; }
    const next = openingOf(seen.current, current);
    if (next) setOpening(next);
    // Somebody skipped it and has already moved.
    else if (!game || game.result || !unplayed(game)) setOpening(null);
    seen.current = current;
  }, [current, game, status]);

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

  const screens = useRef<HTMLFieldSetElement>(null);
  const screen: Screen | null = !current ? null : !current.game ? 'lobby' : current.game.result ? 'result' : 'table';

  // The last news stays until there is more, because taking it away at once could stop it being read.
  const met = useRef<Snapshot['table'] | null>(null);
  const [news, setNews] = useState('');
  useEffect(() => {
    if (status !== 'live') { met.current = null; setNews(''); return; }
    if (!current) return;
    const said = met.current && peopleNews(met.current, current.table);
    if (said) setNews(said);
    met.current = current.table;
  }, [current, status]);

  return (
    <main>
      <p role="status" className={status === 'lost' ? 'lost' : undefined}>
        {status === 'lost' ? <Loading>Connection lost. Reconnecting</Loading> : error ? ERRORS[error] : playedForYou && 'A bot played for you while you were away'}
      </p>
      {/* Always on the page, because screen readers only announce changes to something already there. */}
      <p className="announcement" aria-live="polite">
        {status === 'live' && current?.game && `${opening === 'dice' ? `${rollText(current.table, current.game)} ` : ''}${announcement(current.table, current.game)}`}
      </p>
      <p className="announcement" aria-live="polite">{news}</p>
      {!current && status === 'joining' && !error && <Loading>Joining the table</Loading>}
      {/* Shows the last known table while reconnecting, with every button off. */}
      <fieldset ref={screens} disabled={status !== 'live'}>
        {current && !current.game && <Lobby title={tableName(session.tableId)} table={current.table} lobby={lobby} />}
        {current?.game && (
          current.game.result
            ? <HandResult table={current.table} game={current.game} endsAt={current.endsAt} hold={call?.type === 'hu'} lobby={lobby} />
            : <Table table={current.table} game={current.game} changes={changes} endsAt={current.endsAt} waiting={waiting} act={act} leave={() => lobby({ type: 'lobby', op: 'leave' })} rolling={opening !== null || openingOf(seen.current, current) !== null} />
        )}
      </fieldset>
      <Leaving shows={screen} find={() => screens.current?.firstElementChild} way={(from, to) => wayBetween(from, to!)} />
      {call && current && game && <Callout key={call.version} call={call} you={game.you} table={current.table} from={call.from} done={() => setCall(null)} />}
      {opening === 'dice' && current?.game?.dice && <Dice table={current.table} game={current.game} done={() => setOpening(still() ? null : 'deal')} />}
      {opening === 'deal' && game && <Deal key={game.handNumber} game={game} done={() => setOpening(null)} />}
    </main>
  );
}
