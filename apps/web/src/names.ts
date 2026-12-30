import { kindName, kindOf, type Action, type PlayerView, type Seat, type Tile } from '@sg-table-games/mahjong';
import type { ErrorCode, Snapshot } from '@sg-table-games/server/messages';

export const WINDS = ['East', 'South', 'West', 'North'];

export const tileName = (t: Tile) => kindName(kindOf(t));
export const tileNames = (tiles: Tile[]) => tiles.map(tileName).join(', ');

export function playerName(table: Snapshot['table'], seat: Seat): string {
  const s = table.seats[seat];
  const name = s.bot ? `Bot ${seat + 1}` : s.name ?? `Seat ${seat + 1}`;
  return seat === table.you ? `${name} (you)` : name;
}

/** The label for every action except a discard, which is made by picking a tile. */
export function actionName(action: Action, game: PlayerView): string {
  switch (action.type) {
    case 'hu': return `Hu, ${game.winning?.tai} tai`;
    case 'pong': return `Pong ${tileName(game.claimable!.tile)}`;
    case 'kong': return `Kong ${kindName(action.kind)}`;
    case 'chi': return `Chi with ${tileNames(action.tiles)}`;
    case 'pass': return 'Pass';
    case 'discard': return `Discard ${tileName(action.tile)}`;
  }
}

export const ERRORS: Record<ErrorCode, string> = {
  'bad-message': 'The server did not understand that.',
  'not-joined': 'You have not joined this table. Reload the page.',
  'bad-token': 'You are not logged in. Open the game from Discord again.',
  'not-in-session': 'Discord does not show you in this game. Close it and open it again.',
  'wrong-table': 'That is a different table. Reload the page.',
  'not-seated': 'Take a seat first.',
  'seat-taken': 'Somebody has that seat.',
  'not-host': 'Only the host can change the rules.',
  'not-now': 'You cannot do that right now.',
  stale: 'The table moved on before your move arrived.',
  illegal: 'That move is not allowed.',
};
