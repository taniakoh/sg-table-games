import { Fragment, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type RefObject } from 'react';
import { SEATS, kindOf, type Action, type PlayerView, type Seat, type SeatView, type Tile } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { Symbol } from './Art.js';
import { Avatar } from './Avatar.js';
import { TimeBar } from './Countdown.js';
import { Guide, markGuideSeen } from './Guide.js';
import { Rules } from './Rules.js';
import { Sets } from './Sets.js';
import { SoundButton } from './SoundButton.js';
import { TableTop } from './TableTop.js';
import { SmallTile, TileFace } from './Tile.js';
import { WINDS, actionName, playerName, setTiles, tileName } from './names.js';

interface Props {
  table: Snapshot['table'];
  game: PlayerView;
  endsAt: number | null;
  waiting: boolean;
  act: (action: Action) => void;
}

export function Table({ table, game, endsAt, waiting, act }: Props) {
  /** The panel over the table: the menu, the guide, or one player's bonus tiles */
  const [open, setOpen] = useState<'menu' | 'guide' | Seat | null>(null);
  const menu = useRef<HTMLButtonElement>(null);
  useEffect(markGuideSeen, []);
  /** The name of the table tile that was just tapped, because those only show a picture */
  const [named, setNamed] = useState<{ name: string } | null>(null);
  useEffect(() => {
    if (!named) return;
    const timer = setTimeout(() => setNamed(null), 2500);
    return () => clearTimeout(timer);
  }, [named]);

  const me = game.seats[game.you];
  const discards = game.legal.filter((a) => a.type === 'discard');
  const choices = game.legal.filter((a) => a.type !== 'discard');
  /** You first, then everyone in the order they play, which is how PLACES seats them. */
  const order = SEATS.map((i) => ((game.you + i) % 4) as Seat);
  const claiming = game.phase === 'claim';
  const round = `${WINDS[game.prevailingWind]} round`;

  const player = (s: Seat, place: Place) => (
    <Player
      place={place}
      table={table}
      seat={game.seats[s]}
      active={game.phase === 'turn' && s === game.turn}
      showBonus={() => setOpen(open === s ? null : s)}
    />
  );

  let prompt = `${playerName(table, game.turn)} to play`;
  // The tile itself is shown beside this, and is marked in front of whoever played it.
  if (game.claimable) prompt = `${playerName(table, game.claimable.from)} played this`;
  else if (game.winning) prompt = 'You can hu!';
  else if (claiming) prompt = 'Waiting for claims';
  else if (discards.length) prompt = 'Your turn';
  else if (choices.length) prompt = 'Your last tile';
  if (waiting) prompt = 'Sending your move…';

  let detail = `${round}, ${game.tilesLeft} tiles left`;
  if (discards.length && game.handNumber === 0 && !game.winning) detail = 'Tap a tile twice to discard it';
  if (named) detail = named.name;

  const nameTile = (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    const tile = target.closest('button') ? null : target.closest<HTMLElement>('.tile[title]');
    if (tile) setNamed({ name: tile.title });
  };

  /** What is happening, for the plate and for the guide that covers it */
  const now = (
    <>
      {game.claimable && <SmallTile tile={game.claimable.tile} />}
      <TimeBar endsAt={endsAt} total={claiming ? table.settings.claim : table.settings.turn}>{prompt}</TimeBar>
    </>
  );

  return (
    <section className="table" onClick={nameTile} onKeyDown={(e) => { if (e.key === 'Escape') setOpen(null); }}>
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
        <div className={`plate${game.legal.length ? ' yours' : ''}${game.claimable ? ' taking' : ''}`}>
          {now}
          {(!game.claimable || named) && <p className="detail">{detail}</p>}
        </div>
        <button className="menu" ref={menu} aria-expanded={open === 'menu'} onClick={() => setOpen(open === 'menu' ? null : 'menu')}>Menu</button>
        {open === 'guide' && (
          <Guide settings={table.settings} now={now} yours={game.legal.length > 0} close={() => { setOpen(null); menu.current?.focus(); }} />
        )}
        {open !== null && open !== 'guide' && (
          <div className="overlay">
            <header>
              <h2>{open === 'menu' ? `${round}, hand ${game.handNumber + 1}` : `Bonus tiles: ${playerName(table, open)}`}</h2>
              {open === 'menu' && <button onClick={() => setOpen('guide')}>How to play</button>}
              {open === 'menu' && <SoundButton />}
              <button className="pass" onClick={() => setOpen(null)}>Close</button>
            </header>
            {open === 'menu' ? <Rules settings={table.settings} /> : (
              <div className="shown">{game.seats[open].bonus.map((t) => <SmallTile key={t} tile={t} named />)}</div>
            )}
          </div>
        )}
      </div>
      <div className="mine">
        {player(game.you, 'near')}
        <Moves choices={choices} game={game} waiting={waiting} act={act} />
      </div>
      <Hand version={game.version} melds={me.melds} tiles={me.hand ?? []} drawn={game.drawn} discards={discards} waiting={waiting} act={act} />
    </section>
  );
}

type Choice = Exclude<Action, { type: 'discard' }>;
interface MovesProps { choices: Choice[]; game: PlayerView; waiting: boolean; act: (action: Action) => void }

const LABELS: Record<Choice['type'], string> = { hu: 'Hu', pong: 'Pong', kong: 'Gang', chi: 'Chi', pass: 'Pass' };

/** One button for every way to move, each showing the set it would make. The tile you would take is marked. */
function Moves({ choices, game, waiting, act }: MovesProps) {
  const winningTile = game.claimable?.tile ?? game.drawn;
  return (
    <div className="actions moves">
      {choices.map((a) => {
        const set = setTiles(a, game);
        return (
          <button key={JSON.stringify(a)} className={a.type} data-action={a.type} aria-label={actionName(a, game)} disabled={waiting} onClick={() => act(a)}>
            <span>{LABELS[a.type]}</span>
            {a.type === 'hu' && (
              <span className="worth">
                {winningTile !== null && <SmallTile tile={winningTile} marked />}
                <b>{game.winning?.tai}</b> tai
              </span>
            )}
            {set.length > 0 && <span className="set">{set.map((t) => <SmallTile key={t} tile={t} marked={t === game.claimable?.tile} />)}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Where everyone sits, in the order they play: mahjong goes round to the right. */
const PLACES = ['near', 'right', 'far', 'left'] as const;
type Place = (typeof PLACES)[number];

const SMALLEST = 16;

/** Shrinks the tiles in a part of the table until they all fit, so that none is ever hidden. */
function useFit(ref: RefObject<HTMLElement | null>, tiles: number) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.removeProperty('--small');
      let size = parseFloat(getComputedStyle(el).getPropertyValue('--small'));
      while (el.scrollHeight > el.clientHeight + 1 && size > SMALLEST) el.style.setProperty('--small', `${(size -= 2)}px`);
    };
    fit();
    const resized = new ResizeObserver(fit);
    // The space it can have, which does not change as its tiles shrink
    resized.observe(el.parentElement!);
    return () => resized.disconnect();
  }, [ref, tiles]);
}

interface PlayerProps { place: Place; table: Snapshot['table']; seat: SeatView; active: boolean; showBonus: () => void }

/** One side of the table: who sits there and the sets they have shown. Your own sets lie beside your hand instead. */
function Player({ place, table, seat, active, showBonus }: PlayerProps) {
  const info = table.seats[seat.seat];
  const status = info.away ? 'Away, bot playing' : !info.bot && !info.connected ? 'Away' : info.next ? `${info.next} is next` : '';
  const name = playerName(table, seat.seat);
  const melds = place === 'near' ? [] : seat.melds;
  const wind = `${WINDS[seat.wind]}${seat.wind === 0 ? ', the dealer' : ''}`;
  const side = useRef<HTMLElement>(null);
  useFit(side, melds.length);
  return (
    <section className={`player ${place}${active ? ' active' : ''}`} aria-label={name} ref={place === 'left' || place === 'right' ? side : undefined}>
      <header>
        <span className="portrait">
          <Avatar seat={seat.seat} info={info} />
          <span className={seat.wind === 0 ? 'wind dealer' : 'wind'} role="img" aria-label={wind} title={wind}>{WINDS[seat.wind][0]}</span>
        </span>
        <div className="about">
          <strong>{seat.seat === table.you ? 'You' : name}</strong>
          <p>
            <span className="points" title="Points">{seat.points}</span>
            {seat.bonus.length > 0 && (
              <button className="bonus" aria-label={`${name}, ${seat.bonus.length} bonus tiles`} onClick={showBonus}>
                <Symbol kind={kindOf(seat.bonus[0])} />{seat.bonus.length}
              </button>
            )}
          </p>
        </div>
      </header>
      {status && <p className="status" title={status}>{status}</p>}
      {melds.length > 0 && <div className="shown"><Sets melds={melds.slice(0, 2)} /></div>}
      {melds.length > 2 && <div className="shown"><Sets melds={melds.slice(2)} /></div>}
    </section>
  );
}

interface DiscardsProps { place: Place; name: string; tiles: Tile[]; claimable: Tile | null; latest: Tile | null }

/** What one player has thrown, in the middle of the table on their side. */
function Discards({ place, name, tiles, claimable, latest }: DiscardsProps) {
  const pool = useRef<HTMLDivElement>(null);
  useFit(pool, tiles.length);
  return (
    <div className={`discards ${place}`} role="group" aria-label={`${name}, discards`} ref={pool}>
      {tiles.map((t) => <SmallTile key={t} tile={t} marked={t === claimable} latest={t === latest} />)}
    </div>
  );
}

interface HandProps {
  version: number;
  melds: SeatView['melds'];
  tiles: Tile[];
  drawn: Tile | null;
  discards: Extract<Action, { type: 'discard' }>[];
  waiting: boolean;
  act: (action: Action) => void;
}

function Hand({ version, melds, tiles, drawn, discards, waiting, act }: HandProps) {
  // A pick lasts until the table changes, so an old one can never turn a single tap into a discard.
  const [pick, setPick] = useState<{ tile: Tile; version: number } | null>(null);
  const picked = pick?.version === version ? pick.tile : null;
  const row = useRef<HTMLDivElement>(null);
  /** Where the keyboard last was in the hand */
  const focused = useRef<{ tile: Tile; index: number } | null>(null);
  const sorted = tiles.filter((t) => t !== drawn).sort((a, b) => a - b);
  if (drawn !== null) sorted.push(drawn);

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
      {melds.length > 0 && <div className="shown"><Sets melds={melds} /></div>}
      {sorted.map((t, index) => {
        const discard = discards.find((a) => a.tile === t);
        return (
          <button
            key={t}
            className={t === drawn ? 'drawn' : undefined}
            aria-label={t === drawn ? `${tileName(t)}, just drawn` : tileName(t)}
            aria-pressed={t === picked}
            // Not `disabled`, which would drop the keyboard focus at the end of every turn.
            aria-disabled={!discard || waiting}
            onFocus={() => { focused.current = { tile: t, index }; }}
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
