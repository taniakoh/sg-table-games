// npm run compare -- <level> <deals> <first seed>
// One bot of a level against three Normal bots. Each game is played four times from the same seed, with that bot in
// a different seat each time, so luck with the tiles mostly cancels out.
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { BOT_LEVELS, SEATS, type BotSkill } from '../src/index.js';
import { newStats, playGame, rng } from './play.js';

interface Result { points: number[]; wins: number; allWins: number; hands: number; won: number; shot: number }

const level = (process.argv[2] ?? 'hard') as BotSkill;
const deals = Number(process.argv[3] ?? 100);
const first = Number(process.argv[4] ?? 1);
const skills: readonly BotSkill[] = [...BOT_LEVELS, 'steady'];
if (!skills.includes(level)) throw new Error(`Choose one of ${skills.join(', ')}`);

/** Points won per game by the bot being tested, one figure for each deal. */
function play(from: number, step: number): Result {
  const out: Result = { points: [], wins: 0, allWins: 0, hands: 0, won: 0, shot: 0 };
  for (let i = from; i < first + deals; i += step) {
    let points = 0;
    for (const seat of SEATS) {
      const stats = newStats();
      const levels = SEATS.map((s) => (s === seat ? level : 'normal'));
      const end = playGame(i.toString(16).padStart(64, '0'), {}, 0, rng(i), stats, levels);
      points += (end.players[seat].points - end.rules.startingPoints) / 4;
      out.wins += stats.winsBy[seat];
      out.allWins += stats.wins;
      out.hands += stats.hands;
      out.won += stats.won[seat];
      out.shot += stats.shot[seat];
    }
    out.points.push(points);
  }
  return out;
}

if (process.send) {
  const [from, step] = process.argv.slice(5).map(Number);
  process.send(play(from, step));
} else {
  const workers = Math.min(deals, Math.max(1, Math.floor(availableParallelism() / 3)));
  const results = await Promise.all(Array.from({ length: workers }, (_, i) => new Promise<Result>((resolve, reject) => {
    const args = [level, deals, first, first + i, workers].map(String);
    const child = fork(fileURLToPath(import.meta.url), args, { execArgv: process.execArgv });
    child.on('message', (r) => resolve(r as Result));
    child.on('error', reject);
    child.on('exit', (code) => reject(new Error(`A worker stopped with code ${code}`)));
  })));
  const points = results.flatMap((r) => r.points);
  const sum = (f: (r: Result) => number) => results.reduce((n, r) => n + f(r), 0);
  const mean = points.reduce((a, b) => a + b, 0) / points.length;
  const spread = Math.sqrt(points.reduce((a, p) => a + (p - mean) ** 2, 0) / (points.length - 1) / points.length);
  console.log(JSON.stringify({
    level, games: 4 * points.length, pointsPerGame: +mean.toFixed(1), standardError: +spread.toFixed(1),
    standardErrorsFromNormal: +(mean / spread).toFixed(1), shareOfWins: +(sum((r) => r.wins) / sum((r) => r.allWins)).toFixed(3),
    wonPerGame: +(sum((r) => r.won) / points.length / 4).toFixed(1), paidAsShooterPerGame: +(sum((r) => r.shot) / points.length / 4).toFixed(1),
    handsWon: +(sum((r) => r.allWins) / sum((r) => r.hands)).toFixed(3),
  }));
}
