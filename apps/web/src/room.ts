import type { Snapshot } from '@sg-table-games/server/messages';

/** Where someone is while no hand is on their screen. `leaving` is still the lobby, until the server has taken back their seat. */
export type Room = 'games' | 'lobby' | 'leaving';

/**
 * Whoever has a seat, or is here while a game is on, belongs in the lobby. They stay in it afterwards, so nobody is
 * sent back to the games unless they ask.
 */
export function nextRoom(was: Room, { you, playing }: Pick<Snapshot['table'], 'you' | 'playing'>, live: boolean): Room {
  if (playing) return 'lobby';
  if (was === 'games') return you === null ? 'games' : 'lobby';
  if (was === 'leaving') {
    if (you === null) return 'games';
    // The connection dropped, so the server may never have heard that they left.
    return live ? 'leaving' : 'lobby';
  }
  return 'lobby';
}
