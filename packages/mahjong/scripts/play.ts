import {
  SEATS, TILE_COUNT, apply, botAction, createGame, legalActions, nextHand, viewFor,
  type BotLevel, type GameState, type HouseRules, type Seat,
} from '../src/index.js';

export interface Stats { games: number; hands: number; wins: number; winsBy: number[]; draws: number; selfDraws: number; won: number[]; shot: number[]; actions: number; tai: Record<number, number>; patterns: Record<string, number> }
export const newStats = (): Stats => ({ games: 0, hands: 0, wins: 0, winsBy: [0, 0, 0, 0], draws: 0, selfDraws: 0, won: [0, 0, 0, 0], shot: [0, 0, 0, 0], actions: 0, tai: {}, patterns: {} });

/** Throws if any tile is missing or duplicated, a hand has the wrong size, or points were created or lost. */
export function check(s: GameState) {
  const seen = new Uint8Array(TILE_COUNT);
  let n = 0;
  const mark = (tiles: number[]) => { for (const t of tiles) { if (seen[t]) throw new Error(`Tile ${t} appears twice`); seen[t] = 1; n++; } };
  mark(s.wall);
  let points = 0;
  for (const p of s.players) {
    mark(p.hand); mark(p.bonus); mark(p.discards);
    for (const m of p.melds) mark(m.tiles);
    points += p.points;
  }
  if (n !== TILE_COUNT) throw new Error(`${n} tiles in play`);
  if (points !== 4 * s.rules.startingPoints) throw new Error(`Points add up to ${points}`);
  if (s.phase === 'turn' || s.phase === 'claim') {
    for (const seat of SEATS) {
      const p = s.players[seat];
      const size = p.hand.length + 3 * p.melds.length;
      const holding = s.phase === 'turn' ? s.turn === seat : s.claim!.type !== 'discard' && s.claim!.from === seat;
      if (size !== (holding ? 14 : 13)) throw new Error(`Seat ${seat} holds ${size}`);
    }
    if (!SEATS.some((x) => legalActions(s, x).length)) throw new Error('Nobody can move');
  }
}

/** Plays a whole game. `chaos` is the share of moves picked at random from the legal ones, and `levels` how well each seat plays. */
export function playGame(seed: string, rules: Partial<HouseRules>, chaos: number, rnd: () => number, stats: Stats, levels: readonly BotLevel[] = []) {
  let s = createGame(rules, seed).state;
  check(s);
  for (;;) {
    while (s.phase === 'turn' || s.phase === 'claim') {
      const waiting = SEATS.filter((x) => legalActions(s, x).length);
      const seat: Seat = waiting[Math.floor(rnd() * waiting.length)];
      let action;
      if (rnd() < chaos) {
        const legal = legalActions(s, seat);
        action = legal[Math.floor(rnd() * legal.length)];
      } else action = botAction(viewFor(s, seat), levels[seat])!;
      s = apply(s, seat, action).state;
      check(s);
      stats.actions++;
    }
    stats.hands++;
    const r = s.result!;
    if (r.type === 'draw') stats.draws++;
    else {
      if (r.tai < s.rules.minTai || r.tai > s.rules.taiLimit) throw new Error(`Win with ${r.tai} tai`);
      stats.wins++;
      stats.winsBy[r.winner]++;
      stats.won[r.winner] += r.payments[r.winner];
      if (r.from !== null) stats.shot[r.from] -= r.payments[r.from];
      if (r.from === null) stats.selfDraws++;
      stats.tai[r.tai] = (stats.tai[r.tai] ?? 0) + 1;
      for (const l of r.lines) stats.patterns[l.name] = (stats.patterns[l.name] ?? 0) + 1;
    }
    if (s.phase === 'game-over') break;
    s = nextHand(s).state;
    check(s);
  }
  stats.games++;
  return s;
}

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
