import { useState, type CSSProperties } from 'react';
import type { HandResult, PlayerView, Seat, Tile } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { Avatar } from './Avatar.js';
import { found, type Changes } from './changes.js';
import { playerName } from './names.js';
import { Sets } from './Sets.js';
import { SmallTile } from './Tile.js';

type Win = Extract<HandResult, { type: 'win' }>;

/** The tiles a winner held, as they were scored, with the winning tile. In one piece if they were not scored as sets. */
export function winningSets(hand: Tile[], result: Win): Tile[][] {
  const held = hand.filter((t) => t !== result.tile).sort((a, b) => a - b);
  return result.sets ?? (result.tile === null ? [held] : [held, [result.tile]]);
}

/** The winner first, or the dealer if nobody won, then in playing order */
export const handOrder = ({ result, dealer }: Pick<PlayerView, 'result' | 'dealer'>): Seat[] => {
  const first = result?.type === 'win' ? result.winner : dealer;
  return [0, 1, 2, 3].map((n) => ((first + n) % 4) as Seat);
};

/** Bonus tiles are drawn this much smaller than the rest. */
const BONUS = 0.75;

/** All four hands, once everyone has agreed. They flip over if that happens while you watch, and lie open if you come back later. */
export function AllHands({ table, game, flip }: { table: Snapshot['table']; game: PlayerView; flip: boolean }) {
  const win = game.result?.type === 'win' ? game.result : null;
  const rows = handOrder(game).map((seat) => {
    const s = game.seats[seat];
    const hand = s.hand ?? [];
    // A winning tile that came from someone still in their hand, as a robbed gang does, lies with the winner.
    const held = win?.winner === seat ? winningSets(hand, win) : [hand.filter((t) => t !== win?.tile).sort((a, b) => a - b)];
    const sets = held.filter((set) => set.length);
    return { seat, sets, melds: s.melds, bonus: s.bonus, count: [...sets, ...s.melds.map((m) => m.tiles)].reduce((n, t) => n + t.length, 0) };
  });
  // One size for everyone, set by the longest row
  const style = {
    '--bonus': BONUS,
    '--tiles': Math.max(...rows.map((r) => r.count + r.bonus.length * BONUS)),
    '--sets': Math.max(...rows.map((r) => r.sets.length + r.melds.length + (r.bonus.length ? 1 : 0))),
  } as CSSProperties;
  return (
    <div className={flip ? 'all-hands flip' : 'all-hands'} style={style}>
      {rows.map(({ seat, sets, melds, bonus }) => (
        <div key={seat} role="group" aria-label={`${playerName(table, seat)}, hand`}>
          <span title={playerName(table, seat)}><Avatar seat={seat} info={table.seats[seat]} /></span>
          <Sets melds={melds} />
          {sets.map((set) => <span key={set[0]} className="meld">{set.map((t) => <SmallTile key={t} tile={t} marked={t === win?.tile} />)}</span>)}
          {bonus.length > 0 && <span className="meld extra" role="group" aria-label="Flowers and animals">{bonus.map((t) => <SmallTile key={t} tile={t} />)}</span>}
        </div>
      ))}
    </div>
  );
}

/** True if this hand's tiles were turned over while you watched */
export function useFlip(game: PlayerView, changes: Changes): boolean {
  const [flipped, setFlipped] = useState<number | null>(null);
  if (flipped !== game.handNumber && found(changes, 'opened')) setFlipped(game.handNumber);
  return flipped === game.handNumber;
}
