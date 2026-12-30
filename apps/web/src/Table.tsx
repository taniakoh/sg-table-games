import { Fragment, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type RefObject } from 'react';
import { SEATS, kindName, kindOf, type Action, type PlayerView, type Seat, type SeatView, type Tile } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { Symbol } from './Art.js';
import { Avatar } from './Avatar.js';
import { TimeBar } from './Countdown.js';
import { Rules } from './Rules.js';
import { Sets } from './Sets.js';
import { SoundButton } from './SoundButton.js';
import { TableTop } from './TableTop.js';
import { SmallTile, TileFace } from './Tile.js';
import { WINDS, actionName, playerName, tileName } from './names.js';

interface Props {
  table: Snapshot['table'];
  game: PlayerView;
  endsAt: number | null;
  waiting: boolean;
  act: (action: Action) => void;
}

export function Table({ table, game, endsAt, waiting, act }: Props) {
  /** The panel over the table: the menu, or one player's bonus tiles */
  const [open, setOpen] = useState<'menu' | Seat | null>(null);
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
  // The tile is marked in front of whoever threw it.
  if (game.claimable) prompt = `Take ${tileName(game.claimable.tile)}?`;
  else if (claiming) prompt = 'Waiting for claims';
  else if (discards.length) prompt = 'Your turn';
  else if (choices.length) prompt = 'Your last tile';
  if (waiting) prompt = 'Sending your move…';

  let detail = `${round}, ${game.tilesLeft} tiles left`;
  if (discards.length && game.handNumber === 0) detail = 'Tap a tile twice to discard it';
  if (named) detail = named.name;

  const nameTile = (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    const tile = target.closest('button') ? null : target.closest<HTMLElement>('.tile[title]');
    if (tile) setNamed({ name: tile.title });
  };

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
        <div className={game.legal.length ? 'plate yours' : 'plate'}>
          <TimeBar endsAt={endsAt} total={claiming ? table.settings.claim : table.settings.turn}>{prompt}</TimeBar>
          <p className="detail">{detail}</p>
        </div>
        <button className="menu" aria-expanded={open === 'menu'} onClick={() => setOpen(open === 'menu' ? null : 'menu')}>Menu</button>
        {open !== null && (
          <div className="overlay">
            <header>
              <h2>{open === 'menu' ? `${round}, hand ${game.handNumber + 1}` : `Bonus tiles: ${playerName(table, open)}`}</h2>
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
        {/* A new tile to act on starts a new choice. */}
        <Moves key={`${game.turn} ${game.phase} ${game.latestDiscard} ${game.drawn}`} choices={choices} game={game} waiting={waiting} act={act} />
      </div>
      <Hand version={game.version} melds={me.melds} tiles={me.hand ?? []} drawn={game.drawn} discards={discards} waiting={waiting} act={act} />
    </section>
  );
}

type Choice = Exclude<Action, { type: 'discard' }>;
interface MovesProps { choices: Choice[]; game: PlayerView; waiting: boolean; act: (action: Action) => void }

/** One button for each kind of move. If there are several ways to make it, the button asks which. */
function Moves({ choices, game, waiting, act }: MovesProps) {
  const [asking, setAsking] = useState<Choice['type'] | null>(null);
  const types = [...new Set(choices.map((a) => a.type))];
  const shown = asking ? choices.filter((a) => a.type === asking) : types.map((type) => choices.find((a) => a.type === type)!);
  return (
    <div className="actions moves">
      {shown.map((a) => {
        const several = !asking && choices.filter((c) => c.type === a.type).length > 1;
        return (
          <button
            key={JSON.stringify(a)}
            className={a.type}
            data-action={a.type}
            aria-label={several ? `${LABELS[a.type]}, choose which` : actionName(a, game)}
            disabled={waiting}
            onClick={() => (several ? setAsking(a.type) : act(a))}
          >
            {asking ? <Option action={a} /> : LABELS[a.type]}
            {a.type === 'hu' && <small>{game.winning?.tai} tai</small>}
          </button>
        );
      })}
      {asking && <button className="pass" onClick={() => setAsking(null)}>Back</button>}
    </div>
  );
}

const LABELS: Record<Choice['type'], string> = { hu: 'Hu', pong: 'Pong', kong: 'Kong', chi: 'Chi', pass: 'Pass' };

function Option({ action }: { action: Choice }) {
  if (action.type === 'chi') return action.tiles.map((t) => <SmallTile key={t} tile={t} />);
  return action.type === 'kong' ? kindName(action.kind) : LABELS[action.type];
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
