import type { Snapshot } from '@sg-table-games/server/messages';
import { WINDS } from './names.js';

/** What a player's Discord profile shows. `picture` is the key of an image uploaded in the Developer Portal. */
export interface Presence {
  details: string;
  state: string;
  picture: 'lobby' | 'mahjong' | 'hu';
  /** People in seats, out of all the seats. Discord adds it after `state`, as in "(2 of 4)". Null while nobody is seated. */
  party: [number, number] | null;
}

/** Anyone who can see the profile can read this, so it never names other players or gives away tiles. */
export function presenceFor({ table, game }: Pick<Snapshot, 'table' | 'game'>): Presence {
  const people = table.seats.filter((s) => s.name !== null && !s.bot).length;
  const party: Presence['party'] = people ? [people, table.seats.length] : null;
  if (!game) {
    return { details: table.playing ? 'Waiting for the next hand' : 'Waiting to start', state: 'In the lobby', picture: 'lobby', party };
  }
  const state = `${WINDS[game.prevailingWind]} round, hand ${game.handNumber + 1}`;
  if (game.result?.type === 'win' && game.result.winner === game.you) {
    return { details: `Hu! ${game.result.tai} tai`, state, picture: 'hu', party };
  }
  return { details: game.phase === 'game-over' ? 'Finished a game' : 'Playing mahjong', state, picture: 'mahjong', party };
}
