import type { PlayerView, Seat, Tile } from '@sg-table-games/mahjong';

/** What you are being asked to do. `hu` is true if one of your choices is to win. */
export type Ask =
  /** Take this tile, or pass. `gang` is true if `from` is adding it to a gang, so nobody discarded it. */
  | { type: 'take'; tile: Tile; from: Seat; gang: boolean; hu: boolean }
  /** Play your turn */
  | { type: 'turn'; hu: boolean };

/** What the table is asking you now, or null if it is waiting for somebody else. The sign and the screen reader both say this. */
export function askOf(game: PlayerView): Ask | null {
  if (!game.legal.length) return null;
  const hu = game.legal.some((a) => a.type === 'hu');
  if (!game.claimable) return { type: 'turn', hu };
  const { tile, from } = game.claimable;
  return { type: 'take', tile, from, gang: !game.seats[from].discards.includes(tile), hu };
}
