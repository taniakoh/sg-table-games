/**
 * Plays against a running server and prints what happens.
 *   npm run play -- [--people 1-4] [--hands N] [--table name] [--url http://localhost:8790]
 * Bots take the other seats. Restart the server while it runs to see the hand resume.
 */
import { parseArgs } from 'node:util';
import { kindName, kindOf, type GameEvent, type Meld } from '@sg-table-games/mahjong';
import { keenOnKongs, Player } from './player.js';

const { values } = parseArgs({
  options: {
    people: { type: 'string', default: '4' },
    hands: { type: 'string', default: '1' },
    table: { type: 'string', default: `demo-${Date.now()}` },
    url: { type: 'string', default: 'http://localhost:8790' },
  },
});
const people = Number(values.people);
const hands = Number(values.hands);
if (![1, 2, 3, 4].includes(people) || !(hands >= 1)) throw new Error('Use --people 1 to 4 and --hands 1 or more');

const tile = (t: number) => kindName(kindOf(t));
const set = (m: Meld) => (m.tiles.length ? m.tiles.map(tile).join(', ') : 'hidden');
const who = (seat: number) => (seat < people ? `Player ${seat}` : `Bot ${seat}`);

function describe(e: GameEvent): string | null {
  switch (e.type) {
    case 'rolled': return `The dice show ${e.dice.join(' and ')}, so ${who(e.dealer)} deals first.`;
    case 'hand-started': return `\nHand ${e.handNumber + 1}. ${who(e.dealer)} deals.`;
    case 'bonus': return `${who(e.seat)} reveals ${tile(e.tile)}`;
    case 'discarded': return `${who(e.seat)} discards ${tile(e.tile)}`;
    case 'claimed': return `${who(e.seat)} claims a ${e.meld.type}: ${set(e.meld)}`;
    case 'kong': return `${who(e.seat)} makes a ${e.meld.concealed ? 'concealed ' : ''}kong: ${set(e.meld)}`;
    case 'instant-payout': return `${who(e.seat)} collects ${e.each} from each player (${e.reason})`;
    case 'hand-ended':
      return e.result.type === 'draw'
        ? 'Nobody wins this hand.'
        : `${who(e.result.winner)} wins with ${e.result.tai} tai (${e.result.lines.map((l) => `${l.name} ${l.tai}`).join(', ')})`;
    case 'game-ended': return `\nGame over. Points: ${e.points.join(', ')}`;
    default: return null;
  }
}

const players = Array.from({ length: people }, () => new Player(values.url, values.table));
// The server may still be starting.
for (let tries = 0; ; tries++) {
  try {
    await players[0].open();
    break;
  } catch (e) {
    if (tries === 30) {
      console.error(`${(e as Error).message}. Is the server running? Start it with: npm run dev`);
      process.exit(1);
    }
    await new Promise((r) => setTimeout(r, 500));
  }
}
players[0].close();
for (const [i, p] of players.entries()) {
  await p.join();
  await p.sit(i as 0 | 1 | 2 | 3);
}
console.log(`Table ${values.table}: ${people} ${people === 1 ? 'person' : 'people'}, ${4 - people} bots`);

const finished = new Promise<void>((resolve) => {
  players[0].onMessage = (m) => {
    if (m.type !== 'events') return;
    for (const e of m.events) {
      const line = describe(e);
      if (line) console.log(line);
    }
    const game = m.game;
    if (game?.phase === 'game-over' || (game?.phase === 'hand-over' && game.handNumber + 1 >= hands)) resolve();
  };
});

let reconnecting = false;
const keepConnected = setInterval(async () => {
  if (reconnecting || !players.some((p) => p.dropped)) return;
  reconnecting = true;
  console.log('Lost the server. Reconnecting...');
  for (const p of players) {
    while (p.dropped) await p.reconnect().catch(() => new Promise((r) => setTimeout(r, 500)));
  }
  const game = players[0].latest?.game;
  console.log(`Back at hand ${(game?.handNumber ?? 0) + 1}, version ${game?.version}, ${game?.tilesLeft} tiles left`);
  reconnecting = false;
}, 300);

for (const p of players) p.brain = keenOnKongs;
players[0].send({ type: 'lobby', op: 'start' });
await finished;
clearInterval(keepConnected);
for (const p of players) p.close();
