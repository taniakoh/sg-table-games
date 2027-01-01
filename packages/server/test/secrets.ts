import { DEAD_WALL, TILE_COUNT, type PlayerView } from '@sg-table-games/mahjong';
import type { ServerMessage, Snapshot } from '../src/messages.js';

/** Fields that hold physical tiles. */
const TILES = new Set(['tile', 'tiles', 'hand', 'drawn', 'bonus', 'discards', 'sets']);
/** Every other field a message may contain. A new field fails the test until somebody has checked it is safe. */
const OTHER = new Set([
  'type', 'events', 'table', 'game', 'deadline', 'now', 'code', 'id', 'at',
  'you', 'me', 'seats', 'name', 'avatar', 'bot', 'connected', 'ready', 'agreed', 'choice', 'away', 'next', 'left', 'progress', 'playedForYou', 'host', 'youHost', 'youStart', 'waitingFor', 'playing', 'settings', 'claim', 'bots', 'best',
  'version', 'rules', 'handNumber', 'prevailingWind', 'dealer', 'lastDealer', 'dice', 'phase', 'turn', 'tilesLeft', 'claimable', 'latestDiscard', 'legal',
  'winning', 'result', 'seat', 'wind', 'points', 'handCount', 'melds', 'meld', 'from', 'kind', 'concealed',
  'tai', 'lines', 'kinds', 'winner', 'payments', 'replacement', 'reason', 'each',
  'minTai', 'taiLimit', 'shooterPaysAll', 'instantPayouts', 'concealedHandTai', 'winds', 'startingPoints',
]);

interface Mention { tile: number; path: string }

/** Lists every tile in a message. Throws on an unknown field or anything that looks like a seed. */
function tilesIn(value: unknown, path = '', isTile = false): Mention[] {
  if (typeof value === 'number') return isTile ? [{ tile: value, path }] : [];
  if (typeof value === 'string') {
    if (/[0-9a-f]{32}/i.test(value)) throw new Error(`${path} looks like a seed or player ID`);
    return [];
  }
  if (Array.isArray(value)) return value.flatMap((v, i) => tilesIn(v, `${path}[${i}]`, isTile));
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, v]) => {
    if (!TILES.has(key) && !OTHER.has(key)) throw new Error(`Unexpected field ${path}.${key}`);
    return tilesIn(v, `${path}.${key}`, TILES.has(key));
  });
}

const finished = (view: PlayerView) => view.phase === 'hand-over' || view.phase === 'game-over';

/** Everyone's hands may be shown only after the hand, and only if every person playing has agreed. */
const mayShowAll = ({ table, game }: Snapshot) =>
  finished(game!) && table.seats.some((s) => !s.bot && !s.away) && table.seats.every((s) => s.bot || s.away || s.agreed);

/** Checks one message using only what the message says. Works with bots at the table. */
export function checkAlone(message: ServerMessage) {
  tilesIn(message);
  if (message.type === 'error' || !message.game) return;
  const view = message.game;
  const winner = finished(view) && view.result?.type === 'win' ? view.result.winner : null;
  for (const s of mayShowAll(message) ? [] : view.seats) {
    if (s.seat === view.you || s.seat === winner) continue;
    if (s.hand !== null) throw new Error(`Seat ${view.you} was sent seat ${s.seat}'s hand`);
    for (const m of s.melds) {
      if (m.concealed && (m.kind !== -1 || m.tiles.length)) throw new Error(`Seat ${view.you} was sent a concealed kong`);
    }
  }
  if (message.type !== 'events') return;
  for (const e of message.events) {
    if (e.type === 'drew' && e.seat !== view.you && e.tile !== null) throw new Error(`Seat ${view.you} was sent seat ${e.seat}'s draw`);
    if (e.type === 'kong' && e.meld.concealed && e.seat !== view.you && (e.meld.kind !== -1 || e.meld.tiles.length)) {
      throw new Error(`Seat ${view.you} was sent a concealed kong`);
    }
  }
}

/**
 * Checks everything four people received in one game. Between them they know every hand, so each
 * message can be compared with what the others really held, and with the wall, at that version.
 * Returns how many messages were compared.
 */
export function checkTogether(logs: ServerMessage[][]): number {
  type Seen = { message: ServerMessage; view: PlayerView };
  const bySeat: Seen[][] = [[], [], [], []];
  for (const message of logs.flat()) {
    checkAlone(message);
    if (message.type !== 'error' && message.game) bySeat[message.game.you].push({ message, view: message.game });
  }
  for (const seen of bySeat) seen.sort((a, b) => a.view.version - b.view.version);

  let compared = 0;
  const at = [0, 0, 0, 0];
  const versions = [...new Set(bySeat.flat().map((s) => s.view.version))].sort((a, b) => a - b);
  for (const version of versions) {
    // A seat that was not sent this version has not changed since its last one.
    const own = bySeat.map((seen, seat) => {
      while (at[seat] + 1 < seen.length && seen[at[seat] + 1].view.version <= version) at[seat]++;
      const { view } = seen[at[seat]];
      if (view.version > version) throw new Error(`Seat ${seat} has no view at version ${version}`);
      return view.seats[seat];
    });
    const everywhere = new Set(own.flatMap((p) => [...p.hand!, ...p.bonus, ...p.discards, ...p.melds.flatMap((m) => m.tiles)]));
    const wall = Array.from({ length: TILE_COUNT }, (_, t) => t).filter((t) => !everywhere.has(t));

    for (const { message, view } of bySeat.flatMap((seen) => seen.filter((s) => s.view.version === version))) {
      // Catches a hidden tile slipped in among a player's own, where it would otherwise look genuine.
      const left = view.tilesLeft ? wall.length === view.tilesLeft + DEAD_WALL : wall.length <= DEAD_WALL;
      if (!left) throw new Error(`${wall.length} tiles unaccounted for with ${view.tilesLeft} left at version ${version}`);
      const hidden = new Map<number, string>(wall.map((t) => [t, 'the wall']));
      const winner = finished(view) && view.result?.type === 'win' ? view.result.winner : null;
      for (const p of mayShowAll(message as Snapshot) ? [] : own) {
        if (p.seat === view.you || p.seat === winner) continue;
        for (const t of p.hand!) hidden.set(t, `seat ${p.seat}'s hand`);
        for (const m of p.melds) if (m.concealed) for (const t of m.tiles) hidden.set(t, `seat ${p.seat}'s concealed kong`);
      }
      // A kong that can be, or was, robbed is announced while the tile is still in its owner's hand.
      if (view.claimable) hidden.delete(view.claimable.tile);
      if (view.result?.type === 'win' && view.result.tile !== null) hidden.delete(view.result.tile);

      for (const { tile, path } of tilesIn(message)) {
        const where = hidden.get(tile);
        if (where) throw new Error(`Seat ${view.you} was sent tile ${tile} from ${where} in ${path} at version ${version}`);
      }
      compared++;
    }
  }
  return compared;
}
