import type { Action, PlayerView, Tile } from '@sg-table-games/mahjong';

/** Milliseconds. Your turn can start under a finger that is already coming down, before you have seen the tile you drew. */
export const SETTLE = 500;

/** The tile you have lifted, and the view it was lifted in */
export interface Pick { tile: Tile; version: number; handNumber: number }

/** The tile that is lifted now. It can be lifted long before your turn and stays up until it is thrown, but the same tile in the next hand is a new one. */
export const lifted = (pick: Pick | null, game: PlayerView): Tile | null => (pick?.handNumber === game.handNumber ? pick.tile : null);

export type Tap = { does: 'lift' } | { does: 'throw'; action: Action } | { does: 'refuse'; why: string } | { does: 'nothing' };

/** What a tap on one of your tiles does. `since` is how long ago the table last changed. */
export function tapOn(tile: Tile, pick: Pick | null, game: PlayerView, waiting: boolean, since: number): Tap {
  if (waiting) return { does: 'nothing' };
  if (lifted(pick, game) !== tile) return { does: 'lift' };
  const action = game.legal.find((a) => a.type === 'discard' && a.tile === tile);
  if (!action) return { does: 'refuse', why: game.legal.length ? 'Choose first!' : 'Not your turn yet!' };
  if (pick!.version !== game.version && since < SETTLE) return { does: 'nothing' };
  return { does: 'throw', action };
}
