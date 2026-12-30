import { kindName, kindOf, type Action, type PlayerView, type Seat, type Tile } from '@sg-table-games/mahjong';
import type { ErrorCode, Progress, SeatInfo, Snapshot } from '@sg-table-games/server/messages';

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

/** What a screen reader says when people come and go. Everyone else sees it by their names. */
export function peopleNews(was: Snapshot['table'], now: Snapshot['table']): string {
  const news: string[] = [];
  // Starting or ending a game fills or empties the seats, which is not people coming and going.
  if (was.playing === now.playing) {
    now.seats.forEach((s, i) => {
      const old = was.seats[i];
      if (i === now.you || i === was.you) return;
      const bot = `Bot ${i + 1}`;
      if (s.name !== null && s.name === old.name) {
        if (s.away && !old.away) news.push(`A bot is playing for ${s.name}.`);
        else if (!s.connected && old.connected) news.push(`${s.name} is away.`);
        else if (s.connected && !old.connected) news.push(`${s.name} is back.`);
      } else if (s.name !== null) {
        news.push(old.bot ? `${s.name} has taken over from ${bot}.` : `${s.name} sat down.`);
      } else if (s.left !== null && s.left !== old.left) {
        news.push(`${s.left} left. A bot is playing for them.`);
      } else if (old.name !== null && !s.bot) {
        news.push(`${old.name} got up.`);
      }
      if (s.bot && s.next !== old.next && i !== now.waitingFor && i !== was.waitingFor) {
        news.push(s.next ? `${s.next} takes over from ${bot} next hand.` : `${old.next} is not waiting for a seat any more.`);
      }
    });
  }
  if (now.youHost && !was.youHost) news.push('You are the host now.');
  return news.join(' ');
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
