// npm run demo: prints one hand played by four bots
import { SEATS, apply, botAction, createGame, eventFor, kindName, kindOf, legalActions, newSeed, viewFor } from '../src/index.js';

const name = (t: number) => kindName(kindOf(t));
let { state } = createGame({}, newSeed());
while (state.phase === 'turn' || state.phase === 'claim') {
  const seat = SEATS.find((s) => legalActions(state, s).length)!;
  const step = apply(state, seat, botAction(viewFor(state, seat))!);
  state = step.state;
  for (const raw of step.events) {
    const e = eventFor(raw, 0);
    if (e.type === 'discarded') console.log(`Seat ${e.seat} discards ${name(e.tile)}`);
    if (e.type === 'bonus') console.log(`Seat ${e.seat} reveals ${name(e.tile)}`);
    if (e.type === 'claimed') console.log(`Seat ${e.seat} claims a ${e.meld.type}: ${e.meld.tiles.map(name).join(', ')}`);
    if (e.type === 'instant-payout') console.log(`Seat ${e.seat} collects ${e.each} from each player: ${e.reason}`);
  }
}
const r = state.result!;
if (r.type === 'draw') console.log('\nDrawn hand');
else {
  console.log(`\nSeat ${r.winner} wins with ${r.tai} tai ${r.from === null ? 'by self-draw' : `off seat ${r.from}`}`);
  for (const l of r.lines) console.log(`  ${l.name}: ${l.tai}`);
}
console.log('Points:', state.players.map((p) => p.points).join(', '));
