import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { SEATS, type Action, type PlayerView, type Seat, type SeatView, type Tile } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { Avatar } from './Avatar.js';
import { Bonus, usePlacing } from './Bonus.js';
import { Clock, TimeRing, WhenLeft } from './Countdown.js';
import { Guide, markGuideSeen } from './Guide.js';
import { Icon, IconButton } from './Icon.js';
import { LeaveGame } from './LeaveGame.js';
import { Leaving } from './Leaving.js';
import { MusicButton } from './MusicButton.js';
import { Rules } from './Rules.js';
import { Sets } from './Sets.js';
import { SoundButton } from './SoundButton.js';
import { TableTop } from './TableTop.js';
import { play } from './sound.js';
import { useDraws } from './Draw.js';
import { inOrder, useSorting } from './Sort.js';
import { useThrows } from './Throw.js';
import { HiddenTile, SmallTile, TileFace } from './Tile.js';
import { Zoom } from './Zoom.js';
import { WINDS, actionName, playerName, setTiles, tileName } from './names.js';

interface Props {
  table: Snapshot['table'];
  game: PlayerView;
  endsAt: number | null;
  waiting: boolean;
  act: (action: Action) => void;
  leave: () => void;
  /** The dice or the deal are still over the table */
  rolling?: boolean;
}

export function Table({ table, game, endsAt, waiting, act, leave, rolling = false }: Props) {
  /** The panel over the table */
  const [open, setOpen] = useState<'menu' | 'guide' | null>(null);
  const menu = useRef<HTMLButtonElement>(null);
  const board = useRef<HTMLElement>(null);
  usePlacing(board, game, rolling);
  useThrows(board, game);
  useDraws(board, game);
  useSorting(board, game);
  useFit(() => [...board.current!.querySelectorAll<HTMLElement>('.discards')], game.seats.map((s) => s.discards.length).join());
  useEffect(markGuideSeen, []);
  /** The name of the table tile that was just tapped, because those only show a picture */
  const [named, setNamed] = useState<{ name: string } | null>(null);
  useEffect(() => {
    if (!named) return;
    const timer = setTimeout(() => setNamed(null), 2500);
    return () => clearTimeout(timer);
  }, [named]);

  /** Your move has been on its way for a while. Most land at once, and a word then would only flicker. */
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setSlow(true), SLOW);
    return () => { clearTimeout(timer); setSlow(false); };
  }, [waiting]);

  const me = game.seats[game.you];
  const discards = game.legal.filter((a) => a.type === 'discard');
  const choices = game.legal.filter((a) => a.type !== 'discard');
  /** You have discarded before. Your pile alone cannot say so, because someone may have taken the tile. */
  const discarding = discards.length > 0;
  const began = useRef(false);
  const [discarded, setDiscarded] = useState(false);
  useEffect(() => {
    if (discarding) began.current = true;
    else if (began.current) setDiscarded(true);
  }, [discarding]);
  /** You first, then everyone in the order they play, which is how PLACES seats them. */
  const order = SEATS.map((i) => ((game.you + i) % 4) as Seat);
  const claiming = game.phase === 'claim';
  const total = claiming ? table.settings.claim : table.settings.turn;
  const round = `${WINDS[game.prevailingWind]} round`;

  const player = (s: Seat, place: Place) => (
    <Player
      place={place}
      table={table}
      seat={game.seats[s]}
      timer={(game.phase === 'turn' ? s === game.turn : claiming && s === game.you && choices.length > 0) && <TimeRing endsAt={endsAt} total={total} />}
    />
  );

  const who = (s: Seat) => <span className="named"><Avatar seat={s} info={table.seats[s]} /><b>{playerName(table, s)}</b></span>;
  let prompt: ReactNode = <>{who(game.turn)} to&nbsp;play</>;
  // The tile itself is shown beside this, and is marked in front of whoever discarded it.
  if (game.claimable) prompt = <><small>Discarded by </small>{who(game.claimable.from)}</>;
  else if (game.winning) prompt = 'You can hu!';
  else if (claiming) prompt = 'Waiting…';
  else if (discards.length) prompt = 'Your turn';
  else if (choices.length) prompt = 'Last tile!';
  if (slow) prompt = 'Wait ah…';

  let detail: ReactNode = <TilesLeft count={game.tilesLeft} />;
  if (discards.length && !game.winning && !slow) {
    // How to discard, the first time and then only if you seem stuck
    const how = 'Tap twice to discard';
    detail = game.handNumber === 0 && !me.discards.length && !discarded ? how : <WhenLeft endsAt={endsAt} ms={STUCK} before={detail}>{how}</WhenLeft>;
  }
  if (named) detail = named.name;

  const nameTile = (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    const tile = target.closest('button') ? null : target.closest<HTMLElement>('.tile[aria-label]');
    if (tile) setNamed({ name: tile.ariaLabel! });
  };

  /** What is happening, for the plate and for the guide that covers it */
  const now = (
    <>
      {game.claimable && <SmallTile tile={game.claimable.tile} />}
      <Clock endsAt={endsAt} total={total} />
      <p className="prompt">{prompt}</p>
    </>
  );

  return (
    <section className={`table${!game.legal.length ? ' resting' : game.claimable ? ' deciding' : ' your-turn'}${rolling ? ' rolling' : ''}`} ref={board} onClick={nameTile} onKeyDown={(e) => { if (e.key === 'Escape') setOpen(null); }}>
      <div className="top">
        <TableTop />
        {order.map((s, i) => (
          <Fragment key={s}>
            {s !== game.you && player(s, PLACES[i])}
            <Discards
              place={PLACES[i]}
              name={playerName(table, s)}
              tiles={game.seats[s].discards}
              claimable={game.claimable?.tile ?? null}
              latest={game.latestDiscard}
            />
          </Fragment>
        ))}
        <div className={`plate${game.legal.length ? ' yours' : ''}${game.claimable ? ' taking' : ''}${game.phase === 'turn' && game.turn !== game.you ? ' watching' : ''}`}>
          {now}
          {(!game.claimable || named) && <p className="detail">{detail}</p>}
        </div>
        <IconButton ref={menu} icon="menu" label="Menu" className="menu" expanded={open === 'menu'} onClick={() => setOpen(open === 'menu' ? null : 'menu')} />
        {open === 'guide' && (
          <Guide settings={table.settings} now={now} yours={game.legal.length > 0} close={() => { setOpen(null); menu.current?.focus(); }} />
        )}
        {open === 'menu' && (
          <div className="overlay">
            <header>
              <h2>{`${round}, hand ${game.handNumber + 1}`}</h2>
              <LeaveGame table={table} leave={leave} />
              <IconButton icon="help" label="How to play" onClick={() => setOpen('guide')} /><MusicButton /><SoundButton />
              <IconButton icon="close" label="Close" onClick={() => setOpen(null)} />
            </header>
            <ul className="tally">{order.map((s) => <li key={s}>{playerName(table, s)} <b>{game.seats[s].points}</b></li>)}</ul>
            <Rules settings={table.settings} />
          </div>
        )}
      </div>
      <div className="mine">
        {player(game.you, 'near')}
        <Bonus name={playerName(table, game.you)} tiles={me.bonus} />
        {me.melds.length > 0 && <div className="shown"><Sets melds={me.melds} zoom /></div>}
        <Moves choices={choices} game={game} waiting={waiting} act={act} />
      </div>
      <Hand version={game.version} tiles={me.hand ?? []} drawn={game.drawn} discards={discards} waiting={waiting} act={act} />
      <Leaving shows={open} find={() => board.current?.querySelector('.top > :is(.overlay, .guide)')} way={() => 'up'} />
      <Zoom board={board} game={game} />
      <p className="sideways"><span className="phone">Turn your phone sideways to play</span><span className="window">Make the window wider to play</span></p>
    </section>
  );
}

/** Milliseconds before a move on its way gets a word */
const SLOW = 1000;

/** Milliseconds left when you are reminded how to discard */
const STUCK = 7000;

/** The tiles left, printed on the back of one. When they are gone nobody wins, so the tile turns red for the last few. */
function TilesLeft({ count }: { count: number }) {
  return (
    <span className={count <= 12 ? 'left-over low' : 'left-over'} role="img" aria-label={`${count} tiles left`} title={`${count} tiles left`}>
      <b>{count}</b> left
    </span>
  );
}

type Choice = Exclude<Action, { type: 'discard' }>;
interface MovesProps { choices: Choice[]; game: PlayerView; waiting: boolean; act: (action: Action) => void }

const LABELS: Record<Choice['type'], string> = { hu: 'Hu', pong: 'Pong', kong: 'Gang', chi: 'Chi', pass: 'Pass' };

/** One button for every way to move, each showing the set it would make. The tile you would take is marked. Ways to chi share one label. */
function Moves({ choices, game, waiting, act }: MovesProps) {
  const winningTile = game.claimable?.tile ?? game.drawn;
  const chis = choices.filter((a) => a.type === 'chi');
  const pass = choices.find((a) => a.type === 'pass');
  const button = (a: Choice, labelled = true) => {
    const set = setTiles(a, game);
    return (
      <button key={JSON.stringify(a)} className={a.type} data-action={a.type} aria-label={actionName(a, game)} disabled={waiting} onClick={() => act(a)}>
        {labelled && <span>{LABELS[a.type]}</span>}
        {a.type === 'hu' && (
          <span className="worth">
            {winningTile !== null && <SmallTile tile={winningTile} marked />}
            <span><b>{game.winning?.tai}</b> tai</span>
          </span>
        )}
        {set.length > 0 && <span className="set">{set.map((t) => <SmallTile key={t} tile={t} marked={t === game.claimable?.tile} />)}</span>}
      </button>
    );
  };
  return (
    <div className={choices.length > 5 ? 'actions moves full' : 'actions moves'}>
      {choices.filter((a) => a.type !== 'chi' && a.type !== 'pass').map((a) => button(a))}
      {chis.length === 1 && button(chis[0])}
      {chis.length > 1 && (
        <div className="choice" role="group" aria-label="Chi">
          <span>{LABELS.chi}</span>
          <div>{chis.map((a) => button(a, false))}</div>
        </div>
      )}
      {pass && <button className="pass" data-action="pass" disabled={waiting} onClick={() => act(pass)}><Icon icon="close" />{LABELS.pass}</button>}
    </div>
  );
}

/** Where everyone sits, in the order they play: mahjong goes round to the right. */
const PLACES = ['near', 'right', 'far', 'left'] as const;
type Place = (typeof PLACES)[number];

const SMALLEST = 16;

/** Shrinks the tiles in some parts of the table, all to one size, until none is hidden. `across` is for a part that runs out of width. */
function useFit(find: () => HTMLElement[], tiles: string, across = false) {
  useLayoutEffect(() => {
    const parts = find();
    if (!parts.length) return;
    const full = (el: HTMLElement) => (across ? el.scrollWidth > el.clientWidth + 1 : el.scrollHeight > el.clientHeight + 1);
    const fit = () => {
      parts.forEach((el) => el.style.removeProperty('--small'));
      let size = parseFloat(getComputedStyle(parts[0]).getPropertyValue('--small'));
      while (size > SMALLEST && parts.some(full)) {
        size -= 1;
        parts.forEach((el) => el.style.setProperty('--small', `${size}px`));
      }
    };
    fit();
    const resized = new ResizeObserver(fit);
    // The space they can have, which does not change as their tiles shrink
    resized.observe(parts[0].parentElement!);
    return () => resized.disconnect();
    // `find` only looks things up, so a new one changes nothing.
  }, [tiles, across]);
}

/** The backs of the tiles someone holds. All we know is how many. One just drawn stands apart, as it does in your own hand. */
function Rack({ name, count }: { name: string; count: number }) {
  const label = `${name}, ${count} tiles in hand`;
  return (
    <div className={count % 3 === 2 ? 'rack drawn' : 'rack'} role="img" aria-label={label} title={label}>
      {Array.from({ length: count }, (_, i) => <HiddenTile key={i} />)}
    </div>
  );
}

interface PlayerProps { place: Place; table: Snapshot['table']; seat: SeatView; /** Shown while everyone waits for this player */ timer: ReactNode }

/** One side of the table: who sits there and, in one line along their edge, their bonus tiles, the tiles they hold and the sets they have shown. */
function Player({ place, table, seat, timer }: PlayerProps) {
  const info = table.seats[seat.seat];
  const status = info.away ? 'Away, bot playing' : !info.bot && !info.connected ? 'Away' : info.next ? `${info.next} is next` : info.left ? `${info.left} left` : '';
  const name = playerName(table, seat.seat);
  const wind = `${WINDS[seat.wind]}${seat.wind === 0 ? ', the dealer' : ''}`;
  const side = useRef<HTMLElement>(null);
  useFit(() => (place === 'near' ? [] : [side.current!]), `${seat.melds.map((m) => m.tiles.length)} ${seat.bonus.length} ${seat.handCount}`, place === 'far');
  return (
    <section className={`player ${place}${timer ? ' active' : ''}`} aria-label={name} ref={side}>
      <header>
        <span className="portrait">
          {timer}
          <Avatar seat={seat.seat} info={info} />
          <span className={seat.wind === 0 ? 'wind dealer' : 'wind'} role="img" aria-label={wind} title={wind}>{WINDS[seat.wind][0]}</span>
        </span>
        <div className="about">
          <strong>{seat.seat === table.you ? 'You' : name}</strong>
        </div>
      </header>
      {status && <p className="status" title={status}>{status}</p>}
      {place !== 'near' && (
        <div className="line" style={{ '--n': seat.handCount } as CSSProperties}>
          <Bonus name={name} tiles={seat.bonus} />
          <Rack name={name} count={seat.handCount} />
          {seat.melds.length > 0 && <div className="shown"><Sets melds={seat.melds} zoom /></div>}
        </div>
      )}
    </section>
  );
}

interface DiscardsProps { place: Place; name: string; tiles: Tile[]; claimable: Tile | null; latest: Tile | null }

/** What one player has thrown, in the middle of the table on their side. */
function Discards({ place, name, tiles, claimable, latest }: DiscardsProps) {
  return (
    <div className={`discards ${place}`} role="group" aria-label={`${name}, discards`}>
      {tiles.map((t) => <SmallTile key={t} tile={t} marked={t === claimable} latest={t === latest} zoom />)}
    </div>
  );
}

interface HandProps {
  version: number;
  tiles: Tile[];
  drawn: Tile | null;
  discards: Extract<Action, { type: 'discard' }>[];
  waiting: boolean;
  act: (action: Action) => void;
}

function Hand({ version, tiles, drawn, discards, waiting, act }: HandProps) {
  // A pick lasts until the table changes, so an old one can never turn a single tap into a discard.
  const [pick, setPick] = useState<{ tile: Tile; version: number } | null>(null);
  const picked = pick?.version === version ? pick.tile : null;
  const row = useRef<HTMLDivElement>(null);
  /** Where the keyboard last was in the hand */
  const focused = useRef<{ tile: Tile; index: number } | null>(null);

  // When the focused tile leaves the hand, focus the one that took its place.
  useLayoutEffect(() => {
    const was = focused.current;
    if (!was || tiles.includes(was.tile)) return;
    focused.current = null;
    if (document.activeElement !== document.body) return;
    const buttons = row.current!.querySelectorAll('button');
    buttons[Math.min(was.index, buttons.length - 1)]?.focus();
  }, [tiles]);

  return (
    <div className="hand" ref={row} role="group" aria-label="Your hand">
      {inOrder(tiles, drawn).map((t, index) => {
        const discard = discards.find((a) => a.tile === t);
        return (
          <button
            key={t}
            className={t === drawn ? 'drawn' : undefined}
            style={{ '--i': index } as CSSProperties}
            aria-label={t === drawn ? `${tileName(t)}, just drawn` : tileName(t)}
            aria-pressed={t === picked}
            // Not `disabled`, which would drop the keyboard focus at the end of every turn.
            aria-disabled={!discard || waiting}
            onFocus={() => { focused.current = { tile: t, index }; }}
            // A finger only enters a tile by tapping it.
            onPointerEnter={(e) => { if (e.pointerType !== 'touch') play('touch'); }}
            onClick={() => {
              if (!discard || waiting) return;
              if (t === picked) act(discard);
              else setPick({ tile: t, version });
            }}
          >
            <TileFace tile={t} big />
          </button>
        );
      })}
    </div>
  );
}
