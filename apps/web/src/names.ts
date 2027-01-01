import { kindName, kindOf, type Action, type PlayerView, type Seat, type Tile } from '@sg-table-games/mahjong';
import type { ErrorCode, Progress, SeatInfo, Snapshot } from '@sg-table-games/server/messages';
import { askOf } from './ask.js';
import type { Changes } from './changes.js';

export const WINDS = ['East', 'South', 'West', 'North'];

/** What the bot in each seat is called. Its picture says Bot, so nobody takes it for a person. */
export const BOTS = ['Auntie Lim', 'Uncle Tan', 'Auntie Siti', 'Uncle Raju'];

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
  const name = s.bot ? BOTS[seat] : s.name ?? `Seat ${seat + 1}`;
  return seat === table.you ? `${name} (you)` : name;
}

/** What to say beside someone's name when they are not simply playing, or '' */
export const seatNote = (info: SeatInfo): string =>
  info.away ? 'Away, bot playing' : info.name !== null && !info.connected ? 'Away' : info.next ? `${info.next} is next` : info.left ? `${info.left} left` : '';

/** "Ann", "Ann and Ben" or "Ann, Ben and Cat" */
const list = (names: string[]) => [names.slice(0, -1).join(', '), names.at(-1)].filter(Boolean).join(' and ');

/** Whom the next hand waits for, once you are ready. Nobody waits for bots, or for someone a bot is playing for. */
export function waitingFor(seats: SeatInfo[]): string {
  const names = seats.filter((s) => s.name !== null && !s.ready && !s.away).map((s) => s.name!);
  return `Waiting for ${names.length ? list(names) : 'the next hand'}`;
}

export const roundName = ({ prevailingWind, handNumber }: Progress) => `${WINDS[prevailingWind]} round, hand ${handNumber + 1}`;

/** A warning that the game is about to end, or null */
export const endingSoon = (table: Snapshot['table'], { lastDealer }: PlayerView): string | null =>
  lastDealer === null ? null : `${lastDealer === table.you ? 'You deal' : `${playerName(table, lastDealer)} deals`} last. The game ends when somebody else wins.`;

/** What a screen reader says when people come and go. Everyone else sees it by their names. */
export const peopleNews = ({ facts }: Changes): string => facts.map((f) => {
  if (f.type === 'host') return 'You are the host now.';
  if (f.type !== 'person') return '';
  const { name } = f, bot = BOTS[f.seat];
  switch (f.news) {
    case 'away': return `${name} is away.`;
    case 'bot plays': return `A bot is playing for ${name}.`;
    case 'back': return `${name} is back.`;
    case 'sat': return `${name} sat down.`;
    case 'took over': return `${name} has taken over from ${bot}.`;
    case 'left': return `${name} left. A bot is playing for them.`;
    case 'got up': return `${name} got up.`;
    case 'next': return `${name} takes over from ${bot} next hand.`;
    case 'not next': return `${name} is not waiting for a seat any more.`;
  }
}).filter(Boolean).join(' ');

/** Everyone agreed to show their tiles, so the view holds all four hands. */
export const handsShown = (game: PlayerView) => !!game.result && game.seats.every((s) => !!s.hand);

/** What a screen reader says when the table changes. Leaves out the timer, which would never stop talking. */
export function announcement(table: Snapshot['table'], game: PlayerView): string {
  if (game.result) return handsShown(game) ? 'Everyone\'s hands are shown.' : '';
  const ask = askOf(game);
  const hu = ask?.hu ? ' You can hu.' : '';
  if (ask?.type === 'take') return `${playerName(table, ask.from)} ${ask.gang ? 'wants to gang' : 'discarded'} ${tileName(ask.tile)}.${hu} Take it?`;
  const tile = game.latestDiscard;
  const from = tile === null ? undefined : game.seats.find((s) => s.discards.includes(tile))?.seat;
  const said = tile !== null && from !== undefined && from !== game.you ? `${playerName(table, from)} discarded ${tileName(tile)}.` : '';
  if (ask) return `${said} Your turn.${game.drawn === null ? '' : ` You drew ${tileName(game.drawn)}.`}${hu}`.trim();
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
  'not-host': 'Only the host can do that.',
  'not-now': 'You cannot do that right now.',
  stale: 'Too late, the game has moved on.',
  illegal: 'You cannot play that.',
  'no-table': 'This table has closed.',
  'table-full': 'This table is full.',
  'bad-name': 'Type a name of up to 16 letters.',
};
