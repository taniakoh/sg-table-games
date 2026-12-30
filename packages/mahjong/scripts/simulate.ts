// npm run simulate -- <games> <share of random moves> <first seed>
import { newStats, playGame, rng } from './play.js';

const games = Number(process.argv[2] ?? 200);
const chaos = Number(process.argv[3] ?? 0);
const first = Number(process.argv[4] ?? 1);
const variants = [{}, { shooterPaysAll: false }, { minTai: 2, taiLimit: 10, concealedHandTai: 1 }, { instantPayouts: false, winds: 1 }];
const stats = newStats();
const start = Date.now();
for (let i = first; i < first + games; i++) {
  playGame(i.toString(16).padStart(64, '0'), variants[i % variants.length], chaos, rng(i), stats);
}
console.log(JSON.stringify({ ...stats, seconds: (Date.now() - start) / 1000 }));
