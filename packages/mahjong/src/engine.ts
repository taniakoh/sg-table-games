import { rollDice, shuffledWall } from './random.js';
import { POINT_UNIT, bonusPayouts, scoreWin, winPayments, type Score } from './score.js';
import { CAT, EAST, countKinds, isBonus, kindOf, type Kind, type Tile } from './tiles.js';
import {
  DEFAULT_RULES, IllegalAction, SEATS,
  type Action, type Dice, type GameEvent, type GameState, type HandResult, type HouseRules, type Meld,
  type PendingClaim, type Seat,
} from './types.js';

/** The hand is a draw once this many tiles are left. */
export const DEAD_WALL = 15;

export const nextSeat = (s: Seat): Seat => ((s + 1) % 4) as Seat;
export const seatWind = (state: Pick<GameState, 'dealer'>, seat: Seat) => (seat - state.dealer + 4) % 4;

/** Counts the total round the table in playing order, with seat 0 as 1. */
export const firstDealer = ([a, b]: Dice): Seat => ((a + b - 1) % 4) as Seat;

export interface Step { state: GameState; events: GameEvent[] }

export function createGame(rules: Partial<HouseRules>, seed: string): Step {
  const full = { ...DEFAULT_RULES, ...rules };
  checkRules(full);
  const dice = rollDice(seed);
  const dealer = firstDealer(dice);
  const state: GameState = {
    rules: full, seed, version: 0, handNumber: 0, prevailingWind: 0, dealer, dice, dealPasses: 0,
    wall: [], phase: 'turn', turn: 0, drawn: null, drawnAsReplacement: false, discardCount: 0,
    interrupted: false, claim: null, result: null, best: null,
    players: SEATS.map(() => ({ points: full.startingPoints, hand: [], melds: [], bonus: [], discards: [], barred: [] })),
  };
  const events: GameEvent[] = [{ type: 'rolled', dice, dealer }];
  deal(state, events);
  return { state, events };
}

function checkRules(r: HouseRules) {
  const int = (n: number, lo: number, hi: number) => Number.isInteger(n) && n >= lo && n <= hi;
  if (!int(r.minTai, 1, 5) || !int(r.taiLimit, r.minTai, 20) || !int(r.winds, 1, 4)
    || !int(r.concealedHandTai, 0, 1) || !Number.isInteger(r.startingPoints)) {
    throw new Error('Invalid house rules');
  }
}

/** The wind that ends the game: the last one in the house rules, or the one that was added by playing on. */
const finalWind = (state: GameState) => state.finalWind ?? state.rules.winds - 1;

const dealPassed = ({ result, dealer }: GameState) => result?.type === 'win' && result.winner !== dealer;

/** Who deals last, once it is their turn to deal or they deal next. The game ends when somebody else wins. Otherwise null. */
export function lastDealer(state: GameState): Seat | null {
  if (state.phase === 'game-over' || state.prevailingWind !== finalWind(state)) return null;
  const passed = state.phase === 'hand-over' && dealPassed(state);
  return state.dealPasses + (passed ? 1 : 0) === 3 ? (passed ? nextSeat(state.dealer) : state.dealer) : null;
}

/** Call after a hand ends, once everyone is ready. */
export function nextHand(prev: GameState): Step {
  if (prev.phase !== 'hand-over') throw new IllegalAction('The hand is not over');
  return dealNext(clone(prev));
}

/** Plays one more wind after the game has ended, with everyone's points as they are. North is followed by East. */
export function playOn(prev: GameState): Step {
  if (prev.phase !== 'game-over') throw new IllegalAction('The game is not over');
  return dealNext({ ...clone(prev), finalWind: (prev.prevailingWind + 1) % 4 });
}

/** Changes the state it is given. */
function dealNext(state: GameState): Step {
  const events: GameEvent[] = [];
  state.version++;
  state.handNumber++;
  if (dealPassed(state)) {
    state.dealer = nextSeat(state.dealer);
    if (++state.dealPasses === 4) {
      state.dealPasses = 0;
      state.prevailingWind = (state.prevailingWind + 1) % 4;
    }
  }
  deal(state, events);
  return { state, events };
}

export function legalActions(state: GameState, seat: Seat): Action[] {
  if (state.phase === 'claim') {
    const c = state.claim!;
    const options = c.options[seat];
    return options && !c.responses[seat] ? [...options, { type: 'pass' }] : [];
  }
  if (state.phase !== 'turn' || state.turn !== seat) return [];

  const p = state.players[seat];
  const actions: Action[] = [];
  if (state.drawn !== null) {
    if (canHu(state, seat)) actions.push({ type: 'hu' });
    // Whoever takes the last tile may win with it, but does not discard.
    if (state.wall.length <= DEAD_WALL) return [...actions, { type: 'pass' }];
    const counts = countKinds(p.hand);
    for (let k = 0; k < 34; k++) {
      if (counts[k] === 4 || (counts[k] > 0 && p.melds.some((m) => m.type === 'pong' && m.kind === k))) {
        actions.push({ type: 'kong', kind: k });
      }
    }
  }
  for (const tile of p.hand) actions.push({ type: 'discard', tile });
  return actions;
}

/** What the server should play for a player who runs out of time. */
export function timeoutAction(state: GameState, seat: Seat): Action | null {
  const legal = legalActions(state, seat);
  if (!legal.length) return null;
  const pass = legal.find((a) => a.type === 'pass');
  if (pass) return pass;
  const hand = state.players[seat].hand;
  return { type: 'discard', tile: state.drawn ?? hand.reduce((a, b) => (b > a ? b : a)) };
}

const sameAction = (a: Action, b: Action) => {
  if (a.type !== b.type) return false;
  if (a.type === 'discard') return a.tile === (b as typeof a).tile;
  if (a.type === 'kong') return a.kind === (b as typeof a).kind;
  if (a.type === 'chi') return a.tiles?.[0] === (b as typeof a).tiles[0] && a.tiles?.[1] === (b as typeof a).tiles[1];
  return true;
};

/** Applies one action. Never changes the state passed in. Throws IllegalAction if the move is not allowed. */
export function apply(prev: GameState, seat: Seat, action: Action): Step {
  const legal = legalActions(prev, seat).find((a) => sameAction(action, a));
  if (!legal) throw new IllegalAction(`Seat ${seat} cannot ${action?.type} now`);
  const state = clone(prev);
  const events: GameEvent[] = [];
  state.version++;
  if (state.phase === 'claim') {
    state.claim!.responses[seat] = legal;
    resolveClaim(state, events);
  } else {
    takeTurn(state, seat, legal, events);
  }
  return { state, events };
}

// ---------------------------------------------------------------- dealing

function deal(state: GameState, events: GameEvent[]) {
  state.wall = shuffledWall(state.seed, state.handNumber);
  Object.assign(state, {
    phase: 'turn', turn: state.dealer, drawn: null, drawnAsReplacement: false,
    discardCount: 0, interrupted: false, claim: null, result: null, latestDiscard: null,
  });
  events.push({ type: 'hand-started', handNumber: state.handNumber, dealer: state.dealer, prevailingWind: state.prevailingWind });
  for (const p of state.players) {
    Object.assign(p, { hand: state.wall.splice(0, 13), melds: [], bonus: [], discards: [], barred: [] });
  }
  state.players[state.dealer].hand.push(state.wall.shift()!);

  const opening = state.players.map((p) => p.hand.map(kindOf).filter(isBonus));
  let seat = state.dealer;
  for (let i = 0; i < 4; i++, seat = nextSeat(seat)) {
    const p = state.players[seat];
    for (;;) {
      const at = p.hand.findIndex((t) => isBonus(kindOf(t)));
      if (at < 0) break;
      const [tile] = p.hand.splice(at, 1);
      if (reveal(state, seat, tile, opening[seat], events)) return;
      p.hand.push(state.wall.pop()!);
    }
  }
  const dealerHand = state.players[state.dealer].hand;
  state.drawn = dealerHand[dealerHand.length - 1];
}

/** Shows a bonus tile. Returns true if it completes eight flowers and ends the hand. */
function reveal(state: GameState, seat: Seat, tile: Tile, opening: Kind[], events: GameEvent[]): boolean {
  const p = state.players[seat];
  p.bonus.push(tile);
  events.push({ type: 'bonus', seat, tile });
  const held = p.bonus.map(kindOf);
  for (const pay of bonusPayouts(held, kindOf(tile), seatWind(state, seat), opening)) {
    instantPay(state, seat, pay.reason, pay.each, events);
  }
  if (held.filter((k) => k < CAT).length === 8) {
    const tai = state.rules.taiLimit;
    win(state, seat, null, null, { tai, lines: [{ name: 'Eight flowers', tai }] }, events);
    return true;
  }
  return false;
}

function instantPay(state: GameState, seat: Seat, reason: string, each: number, events: GameEvent[]) {
  if (!state.rules.instantPayouts) return;
  for (const s of SEATS) state.players[s].points += s === seat ? 3 * each : -each;
  events.push({ type: 'instant-payout', seat, reason, each });
}

// ---------------------------------------------------------------- turns

function draw(state: GameState, seat: Seat, fromBack: boolean, events: GameEvent[]) {
  state.phase = 'turn';
  state.turn = seat;
  state.claim = null;
  let replacement = fromBack;
  for (;;) {
    if (state.wall.length <= DEAD_WALL) return endInDraw(state, events);
    const tile = replacement ? state.wall.pop()! : state.wall.shift()!;
    if (isBonus(kindOf(tile))) {
      if (reveal(state, seat, tile, [], events)) return;
      replacement = true;
      continue;
    }
    state.players[seat].hand.push(tile);
    state.drawn = tile;
    state.drawnAsReplacement = replacement;
    events.push({ type: 'drew', seat, tile, replacement });
    if (state.wall.length <= DEAD_WALL && !canHu(state, seat)) endInDraw(state, events);
    return;
  }
}

function takeTurn(state: GameState, seat: Seat, action: Action, events: GameEvent[]) {
  const p = state.players[seat];
  switch (action.type) {
    case 'hu':
      return win(state, seat, state.drawn, null, selfDrawScore(state, seat)!, events);
    case 'pass':
      return endInDraw(state, events);
    case 'discard': {
      p.hand.splice(p.hand.indexOf(action.tile), 1);
      p.discards.push(action.tile);
      state.latestDiscard = action.tile;
      p.barred = [kindOf(action.tile)];
      state.drawn = null;
      state.discardCount++;
      events.push({ type: 'discarded', seat, tile: action.tile });
      return openClaim(state, 'discard', action.tile, seat, events);
    }
    case 'kong': {
      const tile = p.hand.find((t) => kindOf(t) === action.kind)!;
      const added = p.melds.some((m) => m.type === 'pong' && m.kind === action.kind);
      return openClaim(state, added ? 'added-kong' : 'concealed-kong', tile, seat, events);
    }
  }
}

function finishOwnKong(state: GameState, claim: PendingClaim, events: GameEvent[]) {
  const seat = claim.from;
  const p = state.players[seat];
  const kind = kindOf(claim.tile);
  let meld: Meld;
  if (claim.type === 'added-kong') {
    meld = p.melds.find((m) => m.type === 'pong' && m.kind === kind)!;
    p.hand.splice(p.hand.indexOf(claim.tile), 1);
    meld.type = 'kong';
    meld.tiles.push(claim.tile);
  } else {
    meld = { type: 'kong', kind, tiles: p.hand.filter((t) => kindOf(t) === kind), concealed: true, from: null };
    p.hand = p.hand.filter((t) => kindOf(t) !== kind);
    p.melds.push(meld);
  }
  state.interrupted = true;
  events.push({ type: 'kong', seat, meld: copyMeld(meld) });
  instantPay(state, seat, meld.concealed ? 'Concealed gang' : 'Exposed gang', (meld.concealed ? 4 : 2) * POINT_UNIT, events);
  draw(state, seat, true, events);
}

// ---------------------------------------------------------------- claims

function claimOptions(state: GameState, type: PendingClaim['type'], tile: Tile, from: Seat, seat: Seat): Action[] {
  const p = state.players[seat];
  const kind = kindOf(tile);
  const out: Action[] = [];
  const barred = p.barred.includes(kind);
  if (!barred) {
    const score = claimScore(state, type, tile, from, seat);
    if (score && score.tai >= state.rules.minTai) out.push({ type: 'hu' });
  }
  if (type !== 'discard') return out;

  const same = p.hand.filter((t) => kindOf(t) === kind).length;
  if (!barred && same >= 2) out.push({ type: 'pong' });
  if (!barred && same >= 3) out.push({ type: 'kong', kind });
  if (seat === nextSeat(from) && kind < EAST) {
    const find = (k: Kind) => p.hand.find((t) => kindOf(t) === k);
    const r = kind % 9;
    for (const [a, b] of [[-2, -1], [-1, 1], [1, 2]]) {
      if (r + a < 0 || r + b > 8) continue;
      const x = find(kind + a);
      const y = find(kind + b);
      if (x !== undefined && y !== undefined) out.push({ type: 'chi', tiles: [x, y] });
    }
  }
  return out;
}

function openClaim(state: GameState, type: PendingClaim['type'], tile: Tile, from: Seat, events: GameEvent[]) {
  const options: PendingClaim['options'] = {};
  let any = false;
  for (const seat of SEATS) {
    if (seat === from) continue;
    const o = claimOptions(state, type, tile, from, seat);
    if (o.length) { options[seat] = o; any = true; }
  }
  const claim: PendingClaim = { type, tile, from, options, responses: {} };
  if (!any) return noClaim(state, claim, events);
  state.phase = 'claim';
  state.claim = claim;
}

function noClaim(state: GameState, claim: PendingClaim, events: GameEvent[]) {
  state.claim = null;
  if (claim.type === 'discard') draw(state, nextSeat(claim.from), false, events);
  else finishOwnKong(state, claim, events);
}

/** Hu beats pong and kong, which beat chi. Between two hu, the next in turn order wins. */
function rank(a: Action, seat: Seat, from: Seat): number {
  if (a.type === 'hu') return 10 - ((seat - from + 4) % 4);
  if (a.type === 'pong' || a.type === 'kong') return 2;
  if (a.type === 'chi') return 1;
  return 0;
}

function resolveClaim(state: GameState, events: GameEvent[]) {
  const claim = state.claim!;
  let best = 0;
  let winner: Seat | null = null;
  let waitingBest = 0;
  for (const seat of SEATS) {
    const options = claim.options[seat];
    if (!options) continue;
    const response = claim.responses[seat];
    if (!response) {
      for (const o of options) waitingBest = Math.max(waitingBest, rank(o, seat, claim.from));
    } else if (rank(response, seat, claim.from) > best) {
      best = rank(response, seat, claim.from);
      winner = seat;
    }
  }
  if (waitingBest > best) return;

  const kind = kindOf(claim.tile);
  for (const seat of SEATS) {
    const passed = claim.responses[seat]?.type === 'pass';
    if (passed && claim.options[seat]!.some((o) => o.type !== 'chi')) state.players[seat].barred.push(kind);
  }
  if (winner === null) return noClaim(state, claim, events);

  const action = claim.responses[winner]!;
  if (action.type === 'hu') {
    const score = claimScore(state, claim.type, claim.tile, claim.from, winner)!;
    return win(state, winner, claim.tile, claim.from, score, events);
  }

  const p = state.players[winner];
  const used = action.type === 'chi'
    ? action.tiles
    : p.hand.filter((t) => kindOf(t) === kind).slice(0, action.type === 'pong' ? 2 : 3);
  p.hand = p.hand.filter((t) => !used.includes(t));
  state.players[claim.from].discards.pop();
  state.latestDiscard = null;
  const tiles = [...used, claim.tile].sort((a, b) => a - b);
  const meld: Meld = {
    type: action.type as Meld['type'], kind: kindOf(tiles[0]), tiles, concealed: false, from: claim.from,
  };
  p.melds.push(meld);
  state.interrupted = true;
  events.push({ type: 'claimed', seat: winner, meld: copyMeld(meld) });
  state.claim = null;
  if (action.type === 'kong') {
    instantPay(state, winner, 'Exposed gang', 2 * POINT_UNIT, events);
    draw(state, winner, true, events);
  } else {
    state.phase = 'turn';
    state.turn = winner;
    state.drawn = null;
    state.drawnAsReplacement = false;
  }
}

// ---------------------------------------------------------------- winning

function selfDrawScore(state: GameState, seat: Seat): Score | null {
  const p = state.players[seat];
  if (state.drawn === null) return null;
  return scoreWin({
    counts: countKinds(p.hand), melds: p.melds, bonus: p.bonus.map(kindOf),
    winning: kindOf(state.drawn), selfDraw: true,
    seatWind: seatWind(state, seat), prevailingWind: state.prevailingWind,
    replacement: state.drawnAsReplacement,
    lastTile: state.wall.length <= DEAD_WALL,
    heavenly: seat === state.dealer && state.discardCount === 0 && !state.interrupted,
  }, state.rules);
}

function claimScore(state: GameState, type: PendingClaim['type'], tile: Tile, from: Seat, seat: Seat): Score | null {
  const p = state.players[seat];
  const counts = countKinds(p.hand);
  counts[kindOf(tile)]++;
  const score = scoreWin({
    counts, melds: p.melds, bonus: p.bonus.map(kindOf),
    winning: kindOf(tile), selfDraw: false,
    seatWind: seatWind(state, seat), prevailingWind: state.prevailingWind,
    robbedKong: type !== 'discard',
    earthly: type === 'discard' && from === state.dealer && state.discardCount === 1 && !state.interrupted,
  }, state.rules);
  // A concealed kong can be robbed only by Thirteen Wonders.
  if (type === 'concealed-kong' && score?.lines[0].name !== 'Thirteen wonders') return null;
  return score;
}

function canHu(state: GameState, seat: Seat): boolean {
  const score = selfDrawScore(state, seat);
  return !!score && score.tai >= state.rules.minTai;
}

/** Tai for a seat that is able to win right now, for showing beside the hu button. */
export function availableWin(state: GameState, seat: Seat): Score | null {
  if (!legalActions(state, seat).some((a) => a.type === 'hu')) return null;
  const c = state.claim;
  return c ? claimScore(state, c.type, c.tile, c.from, seat) : selfDrawScore(state, seat);
}

function win(state: GameState, winner: Seat, tile: Tile | null, from: Seat | null, score: Score, events: GameEvent[]) {
  const payments = winPayments(winner, from, score.tai, state.rules.shooterPaysAll);
  for (const s of SEATS) state.players[s].points += payments[s];
  const sets = score.sets && { sets: withTiles(score.sets, state.players[winner].hand, tile) };
  endHand(state, { type: 'win', winner, tile, from, tai: score.tai, lines: score.lines, ...sets, payments }, events);
}

/** Swaps the kinds in each set for the winner's own tiles. */
function withTiles(sets: Kind[][], hand: Tile[], winning: Tile | null): Tile[][] {
  const left = [...hand, ...(winning === null || hand.includes(winning) ? [] : [winning])];
  return sets.map((set) => set.map((k) => left.splice(left.findIndex((t) => kindOf(t) === k), 1)[0]));
}

const endInDraw = (state: GameState, events: GameEvent[]) => endHand(state, { type: 'draw' }, events);

function endHand(state: GameState, result: HandResult, events: GameEvent[]) {
  state.result = result;
  state.claim = null;
  events.push({ type: 'hand-ended', result });
  if (result.type === 'win' && result.tai > (state.best?.tai ?? -1)) {
    state.best = { seat: result.winner, handNumber: state.handNumber, tai: result.tai, lines: result.lines };
  }
  const last = dealPassed(state) && state.dealPasses === 3 && state.prevailingWind === finalWind(state);
  state.phase = last ? 'game-over' : 'hand-over';
  if (last) events.push({ type: 'game-ended', points: state.players.map((p) => p.points) });
}

// ---------------------------------------------------------------- copying

const copyMeld = (m: Meld): Meld => ({ ...m, tiles: m.tiles.slice() });

function clone(s: GameState): GameState {
  return {
    ...s,
    wall: s.wall.slice(),
    claim: s.claim && { ...s.claim, options: { ...s.claim.options }, responses: { ...s.claim.responses } },
    players: s.players.map((p) => ({
      points: p.points, hand: p.hand.slice(), melds: p.melds.map(copyMeld),
      bonus: p.bonus.slice(), discards: p.discards.slice(), barred: p.barred.slice(),
    })),
  };
}
