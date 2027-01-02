import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ErrorCode } from '@sg-table-games/server/messages';
import { Callout, startOf } from './Callout.js';
import { found, unplayed, useChanges, type Call, type Changes } from './changes.js';
import { Deal } from './Deal.js';
import { Door } from './Door.js';
import { Dice, rollText } from './Dice.js';
import { ERRORS, announcement, peopleNews } from './names.js';
import { Gains, gainNews, gainsOf, type Gain } from './Gains.js';
import { buzz, buzzFor } from './haptics.js';
import { Games } from './Games.js';
import { HandResult } from './HandResult.js';
import { Leaving, wayBetween, type Screen } from './Leaving.js';
import { Loading } from './Loading.js';
import { DAMAGED, joinedTable, keepJoined, linkDamaged, linkTo, linkedTable, linksOn, myName, myToken } from './link.js';
import { fillOnTap, fillScreen, giveScreenBack } from './phone.js';
import { tableName } from './tableName.js';
import { Lobby } from './Lobby.js';
import { nextRoom, type Room } from './room.js';
import { tablePlaces } from './places.js';
import { presenceFor } from './presence.js';
import { atNamedTable, browserSession, discordSession, inDiscord, type Session } from './session.js';
import { cuesFor, fetchSounds, play } from './sound.js';
import { Table } from './Table.js';
import { useTable } from './useTable.js';

export function App() {
  if (inDiscord) return <InDiscord />;
  return linksOn && !atNamedTable ? <ByLink /> : <InBrowser />;
}

/** For development. It is also what a published build without links shows to anyone who opens it outside Discord. */
function InBrowser() {
  const [session] = useState(browserSession);
  return <Game session={session} />;
}

/** In a browser, at a table that people join by link or code */
function ByLink() {
  /** Straight back in after a reload. Anyone else says who they are first. */
  const here = () => {
    const linked = linkedTable();
    return { linked, session: linked && linked === joinedTable() ? sessionAt(linked, myName()) : null, refused: linkDamaged() ? DAMAGED : null };
  };
  const [{ linked, session, refused }, setPlace] = useState(here);
  useEffect(() => {
    const moved = () => {
      const place = here();
      if (!place.session) giveScreenBack();
      setPlace(place);
    };
    window.addEventListener('popstate', moved);
    return () => window.removeEventListener('popstate', moved);
  }, []);

  const playing = session !== null;
  useEffect(() => (playing ? fillOnTap() : undefined), [playing]);

  if (!session) {
    return (
      <Door
        key={linked}
        linked={linked}
        refused={refused}
        enter={(id, name) => {
          fillScreen();
          keepJoined(id);
          // The address is the link, so that a reload comes back here.
          if (id !== linked) history.pushState(null, '', linkTo(id));
          setPlace({ linked: id, session: sessionAt(id, name), refused: null });
        }}
      />
    );
  }
  return (
    <Game
      key={session.tableId}
      session={session}
      exit={() => {
        giveScreenBack();
        keepJoined(null);
        history.pushState(null, '', '/');
        setPlace(here());
      }}
      turnedAway={(code) => {
        giveScreenBack();
        keepJoined(null);
        // A closed table never opens again, but a full one may have room later.
        if (code === 'no-table') history.replaceState(null, '', '/');
        setPlace({ ...here(), refused: ERRORS[code] });
      }}
    />
  );
}
const sessionAt = (tableId: string, name: string): Session => ({ tableId, token: myToken(), name });

function InDiscord() {
  const [session, setSession] = useState<Session | null>(null);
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

/** What to show over the table before the first move, if a hand has just begun */
function openingOf(changes: Changes): 'dice' | 'deal' | null {
  const began = found(changes, 'began');
  if (!began) return null;
  return began.roll ? 'dice' : still() ? null : 'deal';
}
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** `exit` and `turnedAway` are for tables joined by link, which have no screen with every game to go back to. */
function Game({ session, exit, turnedAway }: { session: Session; exit?: () => void; turnedAway?: (code: ErrorCode) => void }) {
  const { current, status, error, refused, waiting, playedForYou, act, lobby } = useTable(session);

  const shows = current !== null;
  useEffect(() => { if (shows) fetchSounds(); }, [shows]);

  /** Without `turnedAway` they stay here, so this is where they are told. */
  const problem = error ?? (turnedAway ? null : refused);
  const game = current?.game ?? null;
  const changes = useChanges(current, status === 'live');
  const [places] = useState(tablePlaces);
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

  const [opening, setOpening] = useState<'dice' | 'deal' | null>(null);
  // While rendering, so that the table does not flash up ahead of the dice or the deal
  const [checked, setChecked] = useState(changes);
  if (checked !== changes) {
    setChecked(changes);
    const next = openingOf(changes);
    if (next) setOpening(next);
    // Somebody skipped it and has already moved.
    else if (status === 'live' && (!game || game.result || !unplayed(game))) setOpening(null);
  }

  const [call, setCall] = useState<(Call & { version: number; from: DOMRect | null }) | null>(null);
  /** Tai and points to show once the call or the deal is over */
  const [gains, setGains] = useState<Gain[]>([]);
  /** Those and the ones in the air. Nobody's total shows them until they land. */
  const [coming, setComing] = useState<Gain[]>([]);
  useLayoutEffect(() => {
    if (status !== 'live') { setGains([]); setComing([]); return; }
    const fresh = gainsOf(changes);
    // A new hand or a result makes the old ones old news.
    const stale = !game || !!game.result || !!found(changes, 'began');
    if (stale || fresh.length) for (const set of [setGains, setComing]) set((old) => (stale ? fresh : [...old, ...fresh]));
    const { before } = changes;
    const made = found(changes, 'called')?.call;
    if (made) setCall({ ...made, version: game!.version, from: startOf(made, before!.you, places.before(changes)!) });
    // Never in the way of a claim. A hu stays over its result while people tap Ready, but not into the next hand.
    else if (!game || !before || game.claimable || (game.result && !before.result)) setCall(null);
    // The table has done this already, unless it has just gone.
    places.measure(game, changes);
  }, [changes, game, status]);

  // While rendering, so that nobody with a seat sees the games flash up first
  const [wasIn, setRoom] = useState<Room>(exit ? 'lobby' : 'games');
  const room = current ? nextRoom(wasIn, current.table, status === 'live') : wasIn;
  if (room !== wasIn) setRoom(room);
  const toGames = () => {
    if (current?.table.you != null) lobby({ type: 'lobby', op: 'leave' });
    setRoom('leaving');
  };

  const out = room === 'games' && exit !== undefined;
  // Only when it happens. The functions are new each time.
  useEffect(() => { if (out) exit!(); }, [out]);
  useEffect(() => { if (refused) turnedAway?.(refused); }, [refused]);

  const screens = useRef<HTMLFieldSetElement>(null);
  const screen: Screen | null = !current ? null : !current.game ? (room === 'games' && !exit ? 'games' : 'lobby') : current.game.result ? 'result' : 'table';

  // The last news stays until there is more, because taking it away at once could stop it being read.
  const [news, setNews] = useState('');
  useEffect(() => {
    if (status !== 'live') { setNews(''); return; }
    const said = [peopleNews(changes), game && gainNews(changes, game.you)].filter(Boolean).join(' ');
    if (said) setNews(said);
  }, [changes, status]);

  return (
    <main>
      <p role="status" className={status === 'lost' ? 'lost' : undefined}>
        {status === 'lost' ? <Loading>Connection lost. Reconnecting</Loading> : problem ? ERRORS[problem] : playedForYou && 'A bot played for you while you were away'}
      </p>
      {/* Always on the page, because screen readers only announce changes to something already there. */}
      <p className="announcement" aria-live="polite">
        {status === 'live' && current?.game && `${opening === 'dice' ? `${rollText(current.table, current.game)} ` : ''}${announcement(current.table, current.game)}`}
      </p>
      <p className="announcement" aria-live="polite">{news}</p>
      {!current && status === 'joining' && !problem && <Loading>Joining the table</Loading>}
      {/* Shows the last known table while reconnecting, with every button off. */}
      <fieldset ref={screens} disabled={status !== 'live'}>
        {screen === 'games' && <Games openMahjong={() => setRoom('lobby')} />}
        {current && screen === 'lobby' && <Lobby title={tableName(session.tableId)} table={current.table} lobby={lobby} toGames={toGames} />}
        {current?.game && (
          current.game.result
            ? <HandResult table={current.table} game={current.game} changes={changes} endsAt={current.endsAt} hold={call?.type === 'hu'} lobby={lobby} />
            : <Table table={current.table} game={current.game} changes={changes} places={places} endsAt={current.endsAt} waiting={waiting} act={act} leave={() => lobby({ type: 'lobby', op: 'leave' })} rolling={opening !== null} coming={coming} />
        )}
      </fieldset>
      <Leaving shows={screen} find={() => screens.current?.firstElementChild} way={(from, to) => wayBetween(from, to!)} />
      {game && !game.result && <Gains game={game} places={places} queued={gains} hold={call !== null || opening !== null} taken={() => setGains([])} landed={(gain) => setComing((old) => old.filter((g) => g !== gain))} />}
      {call && current && game && <Callout key={call.version} call={call} you={game.you} table={current.table} places={places} from={call.from} done={() => setCall(null)} />}
      {opening === 'dice' && current?.game?.dice && <Dice table={current.table} game={current.game} places={places} done={() => setOpening(still() ? null : 'deal')} />}
      {opening === 'deal' && game && <Deal key={game.handNumber} game={game} places={places} done={() => setOpening(null)} />}
    </main>
  );
}
