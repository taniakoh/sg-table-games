import { kindName, kindOf, type Action, type PlayerView, type Seat, type Tile } from '@sg-table-games/mahjong';
import type { ErrorCode, Snapshot } from '@sg-table-games/server/messages';

export const WINDS = ['East', 'South', 'West', 'North'];

export const tileName = (t: Tile) => kindName(kindOf(t));
/** The name of a tai pattern without its Chinese, for where there is little room */
export const shortLine = (name: string) => name.replace(/ \(.+\)$/, '');
export const tileNames = (tiles: Tile[]) => tiles.map(tileName).join(', ');

/** The tiles of the set a claim or gang would make, so that the player can see it before choosing. */
export function setTiles(action: Action, game: PlayerView): Tile[] {
  const me = game.seats[game.you];
  const taken = game.claimable ? [game.claimable.tile] : [];
  const own = [...(me.hand ?? []), ...me.melds.filter((m) => m.type === 'pong').flatMap((m) => m.tiles)];
  switch (action.type) {
    case 'chi': return [...action.tiles, ...taken].sort((a, b) => a - b);
    case 'pong': return [...own.filter((t) => kindOf(t) === kindOf(taken[0])).slice(0, 2), ...taken];
    case 'kong': return [...own.filter((t) => kindOf(t) === action.kind), ...taken];
    default: return [];
  }
}

export function playerName(table: Snapshot['table'], seat: Seat): string {
  const s = table.seats[seat];
  const name = s.bot ? `Bot ${seat + 1}` : s.name ?? `Seat ${seat + 1}`;
  return seat === table.you ? `${name} (you)` : name;
}

/** Everyone agreed to show their tiles, so the view holds all four hands. */
export const handsShown = (game: PlayerView) => !!game.result && game.seats.every((s) => !!s.hand);

/** What a screen reader says when the table changes. Leaves out the timer, which would never stop talking. */
export function announcement(table: Snapshot['table'], game: PlayerView): string {
  if (game.result) return handsShown(game) ? 'Everyone\'s hands are shown.' : '';
  if (game.claimable) return `${playerName(table, game.claimable.from)} discarded ${tileName(game.claimable.tile)}. Take it?`;
  const tile = game.latestDiscard;
  const from = tile === null ? undefined : game.seats.find((s) => s.discards.includes(tile))?.seat;
  const said = tile !== null && from !== undefined && from !== game.you ? `${playerName(table, from)} discarded ${tileName(tile)}.` : '';
  if (game.legal.length) return `${said} Your turn.${game.drawn === null ? '' : ` You drew ${tileName(game.drawn)}.`}`.trim();
  return said || (game.phase === 'turn' ? `${playerName(table, game.turn)} to play.` : '');
}

/** The label for every action except a discard, which is made by picking a tile. */
export function actionName(action: Action, game: PlayerView): string {
  switch (action.type) {
    case 'hu': return `Hu, ${game.winning?.tai} tai`;
    case 'pong': return `Pong ${tileName(game.claimable!.tile)}`;
    case 'kong': return `Gang ${kindName(action.kind)}`;
    case 'chi': return `Chi ${tileNames(setTiles(action, game))}`;
    case 'pass': return 'Pass';
    case 'discard': return `Discard ${tileName(action.tile)}`;
  }
}

export const ERRORS: Record<ErrorCode, string> = {
  'bad-message': 'Something went wrong. Try that again.',
  'not-joined': 'You have not joined this table. Reload the page.',
  'bad-token': 'You are not logged in. Open the game from Discord again.',
  'not-in-session': 'Discord does not show you in this game. Close it and open it again.',
  'wrong-table': 'That is a different table. Reload the page.',
  'not-seated': 'Take a seat first.',
  'seat-taken': 'Someone is already sitting there.',
  'not-host': 'Only the host can change the rules.',
  'not-now': 'You cannot do that right now.',
  stale: 'Too late, the game has moved on.',
  illegal: 'You cannot play that.',
};
