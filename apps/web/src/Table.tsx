import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode, type RefObject } from 'react';
import { SEATS, type Action, type PlayerView, type Seat, type SeatView, type Tile } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { askOf } from './ask.js';
import { Avatar } from './Avatar.js';
import { Bonus, usePlacing } from './Bonus.js';
import type { Changes } from './changes.js';
import { onTheWay, type Gain } from './Gains.js';
import { Clock, TimeRing, WhenLeft } from './Countdown.js';
import { Guide, markGuideSeen } from './Guide.js';
import { Icon, IconButton } from './Icon.js';
import { LeaveGame } from './LeaveGame.js';
import { Leaving } from './Leaving.js';
import { SIDES, sideOf, type Side, type TablePlaces } from './places.js';
import { Rules } from './Rules.js';
import { Score } from './Score.js';
import { Sets } from './Sets.js';
import { buzz } from './haptics.js';
import { Settings } from './Settings.js';
import { TableTop } from './TableTop.js';
import { play } from './sound.js';
import { lifted, tapOn, type Pick } from './tap.js';
import { useDraws } from './Draw.js';
import { useSignChange } from './Sign.js';
import { inOrder, useSorting } from './Sort.js';
import { TableCode } from './TableCode.js';
import { useThrows } from './Throw.js';
import { HiddenTile, SmallTile, TileFace } from './Tile.js';
import { Zoom } from './Zoom.js';
import { WINDS, actionName, endingSoon, playerName, roundName, seatNote, setTiles, shortLine, tileName } from './names.js';

interface Props {
  table: Snapshot['table'];
  game: PlayerView;
  /** What just happened, for the animations */
  changes: Changes;
  /** Where things lie on this table, for the animations */
  places: TablePlaces;
  endsAt: number | null;
  waiting: boolean;
  act: (action: Action) => void;
  leave: () => void;
  /** The dice or the deal are still over the table */
  rolling?: boolean;
  /** Tai and points that have not landed on anyone's total yet */
  coming?: Gain[];
}

export function Table({ table, game, changes, places, endsAt, waiting, act, leave, rolling = false, coming = NOTHING }: Props) {
  /** The panel over the table */
  const [open, setOpen] = useState<'menu' | 'guide' | null>(null);
  const menu = useRef<HTMLButtonElement>(null);
  const board = places.table;
  // First, so that whatever moves next ends where its tile lies once everything fits
  useFit(board, [
    ...SIDES.filter((side) => side !== 'near').map((side) => {
      const seat = game.seats.find((s) => sideOf(s.seat, game.you) === side)!;
      return { selector: `.top > .player.${side}`, tiles: `${seat.melds.map((m) => m.tiles.length)} ${seat.bonus.length} ${seat.handCount} ${seatNote(table.seats[seat.seat])}`, across: side === 'far' };
    }),
    { selector: '.top > .discards', tiles: game.seats.map((s) => s.discards.length).join() },
  ]);
  // Now that the discards fit, and before anything moves. The sign comes next, because it looks for itself. The rest use what was measured.
  useLayoutEffect(() => { places.measure(game, changes); }, [places, game, changes]);
  useSignChange(board);
  usePlacing(places, game, changes, rolling);
  useThrows(places, game, changes);
  useDraws(places, game, changes);
  useSorting(places, game, changes);
  useEffect(markGuideSeen, []);
  /** The name of the table tile that was just tapped, because those only show a picture. Also why a tile cannot be thrown while you have a choice to make. */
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
  /** You first, then everyone in the order they play, which is how SIDES seats them. */
  const order = SEATS.map((i) => ((game.you + i) % 4) as Seat);
  const claiming = game.phase === 'claim';
  const total = claiming ? table.settings.claim : table.settings.turn;

  const player = (s: Seat, side: Side) => (
    <Player
      side={side}
      table={table}
      seat={game.seats[s]}
      coming={onTheWay(coming, s)}
      timer={(game.phase === 'turn' ? s === game.turn : claiming && s === game.you && choices.length > 0) && <TimeRing endsAt={endsAt} total={total} />}
    />
  );

  const who = (s: Seat) => <span className="named"><Avatar seat={s} info={table.seats[s]} /><b>{playerName(table, s)}</b></span>;
  let prompt: ReactNode = <>{who(game.turn)} to&nbsp;play</>;
  const ask = askOf(game);
  // The tile itself is shown beside this. A discard is also marked in front of whoever threw it.
  if (ask?.type === 'take') prompt = <><small>{ask.gang ? 'Gang' : 'Discarded'} by </small>{who(ask.from)}</>;
  else if (ask) prompt = ask.hu ? 'You can hu!' : 'Your turn';
  else if (claiming) prompt = 'Waiting…';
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
    <section className={`table${!game.legal.length ? '' : game.claimable ? ' deciding' : ' your-turn'}${rolling ? ' rolling' : ''}`} ref={board} onClick={nameTile} onKeyDown={(e) => { if (e.key === 'Escape') setOpen(null); }}>
      <div className="top">
        <TableTop />
        {order.map((s, i) => (
          <Fragment key={s}>
            {s !== game.you && player(s, SIDES[i])}
            <Discards
              side={SIDES[i]}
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
              <h2>{roundName(game)}</h2>
              <LeaveGame table={table} leave={leave} />
              <IconButton icon="help" label="How to play" onClick={() => setOpen('guide')} /><Settings />
              <IconButton icon="close" label="Close" onClick={() => setOpen(null)} />
            </header>
            {endingSoon(game) && <p>{endingSoon(game)}</p>}
            <ul className="tally">{order.map((s) => <li key={s}>{playerName(table, s)} <b>{game.seats[s].points}</b></li>)}</ul>
            {table.code && <TableCode code={table.code} />}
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
      <Hand game={game} waiting={waiting} act={act} say={(name) => setNamed({ name })} />
      <Leaving shows={open} find={() => board.current?.querySelector('.top > :is(.overlay, .guide)')} way={() => 'up'} />
      <Zoom board={board} game={game} />
      <p className="sideways"><span className="phone">Turn your phone sideways to play</span><span className="window">Make the window wider to play</span></p>
    </section>
  );
}

const NOTHING: Gain[] = [];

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

const SMALLEST = 16;
/** Smaller, because everything the player across has shares one line with their name */
const SMALLEST_ACROSS = 13;

/** Parts of the table whose tiles shrink together, all to one size, until none is hidden. `tiles` says what lies there. `across` is for a part that runs out of width. */
interface Fit { selector: string; tiles: string; across?: boolean }

/**
 * Fits the parts whose tiles have changed, in the order given: one may leave more or less room for the next. All of them
 * are put back to full size before any is measured. In turns, the browser would work out the whole table again for each.
 */
function useFit(board: RefObject<HTMLElement | null>, fits: Fit[]) {
  const latest = useRef(fits);
  latest.current = fits;
  const fitted = useRef<Record<string, string>>({});

  const fit = (some: Fit[]) => {
    const groups = some.map(({ selector, across }) => ({ across, parts: [...board.current!.querySelectorAll<HTMLElement>(selector)] })).filter((g) => g.parts.length);
    for (const { parts } of groups) parts.forEach((el) => el.style.removeProperty('--small'));
    for (const { across, parts } of groups) {
      const full = (el: HTMLElement) => (across ? el.scrollWidth > el.clientWidth + 1 : el.scrollHeight > el.clientHeight + 1);
      let size = parseFloat(getComputedStyle(parts[0]).getPropertyValue('--small'));
      while (size > (across ? SMALLEST_ACROSS : SMALLEST) && parts.some(full)) {
        size -= 1;
        parts.forEach((el) => el.style.setProperty('--small', `${size}px`));
      }
    }
  };

  useLayoutEffect(() => {
    const changed = fits.filter((f) => fitted.current[f.selector] !== f.tiles);
    for (const f of changed) fitted.current[f.selector] = f.tiles;
    fit(changed);
  }, [fits.map((f) => f.tiles).join('|')]);

  useLayoutEffect(() => {
    const resized = new ResizeObserver(() => fit(latest.current));
    // The space they all share, which does not change as their tiles shrink
    resized.observe(board.current!.querySelector('.top')!);
    return () => resized.disconnect();
  }, []);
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

interface PlayerProps { side: Side; table: Snapshot['table']; seat: SeatView; /** Not on their total yet */ coming: { points: number; tai: number }; /** Shown while everyone waits for this player */ timer: ReactNode }

/** One side of the table: who sits there, their points and, in one line along their edge, their bonus tiles, the tiles they hold and the sets they have shown. */
function Player({ side, table, seat, coming, timer }: PlayerProps) {
  const info = table.seats[seat.seat];
  const status = seatNote(info);
  const name = playerName(table, seat.seat);
  const wind = `${WINDS[seat.wind]}${seat.wind === 0 ? ', the dealer' : ''}`;
  /** What you have on the table already. Everybody else's only shows as they earn it. */
  const tai = seat.tai.reduce((sum, l) => sum + l.tai, 0) - coming.tai;
  /** Across the table there is no room for it below the name except over their tiles. */
  const note = status && <p className="status" title={status}>{status}</p>;
  return (
    <section className={`player ${side}${timer ? ' active' : ''}`} aria-label={name}>
      <header>
        <span className="portrait">
          {timer}
          <Avatar seat={seat.seat} info={info} />
          <span className={seat.wind === 0 ? 'wind dealer' : 'wind'} role="img" aria-label={wind} title={wind}>{WINDS[seat.wind][0]}</span>
        </span>
        <div className="about">
          <strong>{seat.seat === table.you ? 'You' : name}</strong>
          <div className="under">
            <Score points={seat.points} coming={coming.points} />
            {side === 'near' && tai > 0 && <small key={tai} className="so-far" title={seat.tai.map((l) => `${shortLine(l.name)}: ${l.tai}`).join(', ')}>{tai} tai</small>}
            {side === 'far' && note}
          </div>
        </div>
      </header>
      {side !== 'far' && note}
      {side !== 'near' && (
        <div className="line" style={{ '--n': seat.handCount } as CSSProperties}>
          <Bonus name={name} tiles={seat.bonus} />
          <Rack name={name} count={seat.handCount} />
          {seat.melds.length > 0 && <div className="shown"><Sets melds={seat.melds} zoom /></div>}
        </div>
      )}
    </section>
  );
}

interface DiscardsProps { side: Side; name: string; tiles: Tile[]; claimable: Tile | null; latest: Tile | null }

/** What one player has thrown, in the middle of the table on their side. */
function Discards({ side, name, tiles, claimable, latest }: DiscardsProps) {
  return (
    <div className={`discards ${side}`} role="group" aria-label={`${name}, discards`}>
      {tiles.map((t) => <SmallTile key={t} tile={t} marked={t === claimable} latest={t === latest} zoom />)}
    </div>
  );
}

interface HandProps { game: PlayerView; waiting: boolean; act: (action: Action) => void; /** Writes on the sign for a moment */ say: (words: string) => void }

const NONE: Tile[] = [];

/** Milliseconds for the reason a tile stays in your hand to float away, as in style.css */
const REFUSED = 1600;
/** Pixels the words can reach above a tile, and past each side of it */
const WORDS = { high: 85, wide: 60 };

function Hand({ game, waiting, act, say }: HandProps) {
  const { drawn, version } = game;
  const tiles = game.seats[game.you].hand ?? NONE;
  const [pick, setPick] = useState<Pick | null>(null);
  const picked = lifted(pick, game);
  /** When the table last changed */
  const changed = useRef(0);
  useLayoutEffect(() => { changed.current = performance.now(); }, [version]);

  /** Why the tile you just tried to throw stays in your hand, the middle of that tile, and whether the sign is in the way. `at` starts the words again for every tap. */
  const [refused, setRefused] = useState<{ why: string; x: number; over: boolean; at: number } | null>(null);
  useEffect(() => {
    if (!refused) return;
    const timer = setTimeout(() => setRefused(null), REFUSED);
    return () => clearTimeout(timer);
  }, [refused]);
  // Old news as soon as you can move, or can no longer
  const able = game.legal.length > 0;
  useEffect(() => setRefused(null), [able]);

  const tap = (tile: Tile, el: HTMLElement) => {
    const now = tapOn(tile, pick, game, waiting, performance.now() - changed.current);
    if (now.does === 'throw') { buzz('discard'); act(now.action); }
    if (now.does === 'lift') { buzz('pick'); setPick({ tile, version, handNumber: game.handNumber }); setRefused(null); }
    if (now.does !== 'refuse') return;
    // Above your hand it would cover your choices.
    if (able) say(now.why);
    else {
      const tile = el.getBoundingClientRect();
      const sign = el.closest('.table')!.querySelector('.plate')!.getBoundingClientRect();
      const over = sign.bottom > tile.top - WORDS.high && sign.left < tile.right + WORDS.wide && sign.right > tile.left - WORDS.wide;
      setRefused({ why: now.why, x: el.offsetLeft + el.offsetWidth / 2, over, at: performance.now() });
    }
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) el.animate({ translate: ['0', '-5px', '5px', '-4px', '4px', '-2px', '0'] }, 340);
  };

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
        return (
          <button
            key={t}
            className={t === drawn ? 'drawn' : undefined}
            style={{ '--i': index } as CSSProperties}
            aria-label={t === drawn ? `${tileName(t)}, just drawn` : tileName(t)}
            aria-pressed={t === picked}
            // Not `disabled`, which would drop the keyboard focus after every move.
            aria-disabled={waiting}
            onFocus={() => { focused.current = { tile: t, index }; }}
            // A finger only enters a tile by tapping it.
            onPointerEnter={(e) => { if (e.pointerType !== 'touch') play('touch'); }}
            onClick={(e) => tap(t, e.currentTarget)}
          >
            <TileFace tile={t} big />
          </button>
        );
      })}
      <p className={refused?.over ? 'refused over' : 'refused'} aria-live="polite" style={{ '--x': `${refused?.x ?? 0}px` } as CSSProperties}>{refused && <span key={refused.at}>{refused.why}</span>}</p>
    </div>
  );
}
