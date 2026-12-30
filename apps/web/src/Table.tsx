import { useEffect, useRef, useState } from 'react';
import { SEATS, kindName, type Action, type PlayerView, type Seat, type SeatView, type Tile } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { Countdown } from './Countdown.js';
import { Rules } from './Rules.js';
import { Sets } from './Sets.js';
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
  const [showRules, setShowRules] = useState(false);
  const me = game.seats[game.you];
  const discards = game.legal.filter((a) => a.type === 'discard');
  const choices = game.legal.filter((a) => a.type !== 'discard');
  /** You first, then everyone in the order they play. */
  const order = SEATS.map((i) => ((game.you + i) % 4) as Seat);

  let prompt = `${playerName(table, game.turn)} to play`;
  if (game.claimable) {
    prompt = `Claim ${tileName(game.claimable.tile)} from ${playerName(table, game.claimable.from)}?`;
  } else if (game.phase === 'claim') prompt = 'Waiting for claims';
  else if (discards.length) prompt = 'Your turn. Tap a tile twice to discard it.';
  else if (choices.length) prompt = 'Your turn. This is the last tile.';
  if (waiting) prompt = 'Sending your move…';

  return (
    <section className="table">
      <p className="round">
        <span>{WINDS[game.prevailingWind]} round, hand {game.handNumber + 1}</span>
        <span>{game.tilesLeft} tiles left</span>
        <button aria-expanded={showRules} onClick={() => setShowRules(!showRules)}>{showRules ? 'Close rules' : 'Rules'}</button>
      </p>
      {showRules && <div className="overlay"><Rules settings={table.settings} /></div>}
      <div className="players">
        {order.map((s) => (
          <Player
            key={s}
            table={table}
            seat={game.seats[s]}
            active={game.phase === 'turn' && s === game.turn}
            claimable={game.claimable?.tile ?? null}
          />
        ))}
      </div>
      <div className="moves">
        <p className="prompt"><Countdown endsAt={endsAt} /> <span>{prompt}</span></p>
        <div className="actions">
          {choices.map((a) => (
            <button
              key={JSON.stringify(a)}
              className={a.type}
              data-action={a.type}
              aria-label={actionName(a, game)}
              disabled={waiting}
              onClick={() => act(a)}
            >
              <ActionLabel action={a} game={game} />
            </button>
          ))}
        </div>
      </div>
      {/* A new version means a new hand of tiles, so nothing stays picked. */}
      <Hand key={game.version} tiles={me.hand ?? []} drawn={game.drawn} discards={discards} waiting={waiting} act={act} />
    </section>
  );
}

function ActionLabel({ action, game }: { action: Action; game: PlayerView }) {
  switch (action.type) {
    case 'hu': return <>Hu <small>{game.winning?.tai} tai</small></>;
    case 'chi': return <>Chi {action.tiles.map((t) => <SmallTile key={t} tile={t} />)}</>;
    // Several kongs can be offered at once on your own turn.
    case 'kong': return game.claimable ? <>Kong</> : <>Kong <small>{kindName(action.kind)}</small></>;
    case 'pong': return <>Pong</>;
    default: return <>Pass</>;
  }
}

interface PlayerProps { table: Snapshot['table']; seat: SeatView; active: boolean; claimable: Tile | null }

function Player({ table, seat, active, claimable }: PlayerProps) {
  const info = table.seats[seat.seat];
  const status = info.away ? 'Away, bot playing. ' : !info.bot && !info.connected ? 'Away. ' : info.next ? `${info.next} is next. ` : '';
  const name = playerName(table, seat.seat);
  const tiles = useRef<HTMLDivElement>(null);
  // On a very crowded table this keeps the latest discard in sight.
  useEffect(() => { tiles.current?.scrollTo(0, tiles.current.scrollHeight); }, [seat.discards.length]);
  return (
    <section className={active ? 'player active' : 'player'} aria-label={name}>
      <header>
        <span className={seat.wind === 0 ? 'wind dealer' : 'wind'} title={seat.wind === 0 ? 'East, the dealer' : undefined}>
          {WINDS[seat.wind]}
        </span>
        <strong>{seat.seat === table.you ? 'You' : name}</strong>
        <span className="points" title="Points">{seat.points}</span>
      </header>
      <p className="count" title={status || undefined}>{status}{seat.handCount} in hand</p>
      <div className="tiles" ref={tiles}>
        {(seat.melds.length > 0 || seat.bonus.length > 0) && (
          <div className="shown">
            <Sets melds={seat.melds} />
            {seat.bonus.length > 0 && (
              <span className="meld" role="group" aria-label="Bonus tiles">
                {seat.bonus.map((t) => <SmallTile key={t} tile={t} />)}
              </span>
            )}
          </div>
        )}
        <div className="discards" role="group" aria-label="Discards">
          {seat.discards.map((t) => <SmallTile key={t} tile={t} marked={t === claimable} />)}
        </div>
      </div>
    </section>
  );
}

interface HandProps {
  tiles: Tile[];
  drawn: Tile | null;
  discards: Extract<Action, { type: 'discard' }>[];
  waiting: boolean;
  act: (action: Action) => void;
}

function Hand({ tiles, drawn, discards, waiting, act }: HandProps) {
  const [picked, setPicked] = useState<Tile | null>(null);
  const sorted = tiles.filter((t) => t !== drawn).sort((a, b) => a - b);
  if (drawn !== null) sorted.push(drawn);
  return (
    <div className="hand" role="group" aria-label="Your hand">
      {sorted.map((t) => {
        const discard = discards.find((a) => a.tile === t);
        return (
          <button
            key={t}
            className={t === drawn ? 'drawn' : undefined}
            aria-label={t === drawn ? `${tileName(t)}, just drawn` : tileName(t)}
            aria-pressed={t === picked}
            disabled={!discard || waiting}
            onClick={() => (t === picked && discard ? act(discard) : setPicked(t))}
          >
            <TileFace tile={t} />
          </button>
        );
      })}
    </div>
  );
}
