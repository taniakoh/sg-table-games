import {
  CAT, CENTIPEDE, EAST, FLOWER, GREEN, RAT, ROOSTER, SEASON,
  isAnimal, isDragon, isHonour, isTerminal, isWind, kindName, rankOf, suitOf, type Kind,
} from './tiles.js';
import type { HouseRules, Meld, TaiLine } from './types.js';

type SetGroup = { type: 'chi' | 'pong'; kind: Kind };
type Split = { pair: Kind; sets: SetGroup[] };

export interface WinInput {
  /** Counts of the 34 playable kinds in the concealed hand, INCLUDING the winning tile */
  counts: number[];
  melds: Pick<Meld, 'type' | 'kind' | 'concealed'>[];
  bonus: Kind[];
  winning: Kind;
  selfDraw: boolean;
  /** 0 East to 3 North */
  seatWind: number;
  prevailingWind: number;
  replacement?: boolean;
  lastTile?: boolean;
  robbedKong?: boolean;
  heavenly?: boolean;
  earthly?: boolean;
}

export interface Score {
  tai: number;
  lines: TaiLine[];
  /** The concealed hand as it was scored: each set, then the pair. Left out if the hand is not made of sets. */
  sets?: Kind[][];
}

const setsOf = ({ sets, pair }: Split): Kind[][] => [
  ...sets.map(({ type, kind: k }) => (type === 'pong' ? [k, k, k] : [k, k + 1, k + 2])).sort((a, b) => a[0] - b[0]),
  [pair, pair],
];

/** Every way to split concealed tiles into sets and one pair. */
export function splits(counts: number[]): Split[] {
  const c = counts.slice();
  const out: Split[] = [];
  const sets: SetGroup[] = [];
  let pair = 0;
  const walk = (start: number) => {
    let i = start;
    while (i < 34 && c[i] === 0) i++;
    if (i === 34) {
      out.push({ pair, sets: sets.slice() });
      return;
    }
    if (c[i] >= 3) {
      c[i] -= 3; sets.push({ type: 'pong', kind: i });
      walk(i);
      sets.pop(); c[i] += 3;
    }
    if (i < EAST && i % 9 <= 6 && c[i + 1] && c[i + 2]) {
      c[i]--; c[i + 1]--; c[i + 2]--; sets.push({ type: 'chi', kind: i });
      walk(i);
      sets.pop(); c[i]++; c[i + 1]++; c[i + 2]++;
    }
  };
  for (let p = 0; p < 34; p++) {
    if (c[p] < 2) continue;
    c[p] -= 2; pair = p;
    walk(0);
    c[p] += 2;
  }
  return out;
}

export function isThirteenWonders(counts: number[]): boolean {
  let total = 0;
  for (let k = 0; k < 34; k++) {
    const wanted = isHonour(k) || isTerminal(k);
    if (wanted ? counts[k] === 0 : counts[k] > 0) return false;
    total += counts[k];
  }
  return total === 14;
}

function isNineGates(counts: number[]): boolean {
  const first = counts.findIndex((n) => n > 0);
  if (first < 0 || first >= EAST) return false;
  const base = Math.floor(first / 9) * 9;
  let total = 0;
  for (let r = 0; r < 9; r++) {
    if (counts[base + r] < (r === 0 || r === 8 ? 3 : 1)) return false;
    total += counts[base + r];
  }
  return total === 14;
}

const GREEN_KINDS = new Set([10, 11, 12, 14, 16, GREEN]);

export function bonusLines(bonus: Kind[], seatWind: number): TaiLine[] {
  const lines: TaiLine[] = [];
  const held = bonus.filter(isAnimal);
  const animals = held.length;
  if (animals) lines.push({ name: animals === 1 ? 'Animal' : `Animals x${animals}`, tai: animals, kinds: held });
  if (animals === 4) lines.push({ name: 'All four animals', tai: 1 });
  // The seasons are called flowers too, as people do at the table.
  const own = [FLOWER, SEASON].filter((set) => bonus.includes(set + seatWind)).map((set) => set + seatWind);
  if (own.length) lines.push({ name: own.length === 1 ? 'Own flower' : 'Own flowers x2', tai: own.length, kinds: own });
  const flowers = bonus.filter((k) => k >= FLOWER && k < SEASON), seasons = bonus.filter((k) => k >= SEASON && k < CAT);
  if (flowers.length === 4) lines.push({ name: 'All four flowers', tai: 1, kinds: flowers });
  if (seasons.length === 4) lines.push({ name: 'All four seasons', tai: 1, kinds: seasons });
  return lines;
}

const dragonLines = (pongs: Kind[]): TaiLine[] => pongs.filter(isDragon).map((k) => ({ name: kindName(k), tai: 1, kinds: [k] }));

function windLines(pongs: Kind[], seatWind: number, prevailingWind: number): TaiLine[] {
  const own = EAST + seatWind, round = EAST + prevailingWind;
  const lines: TaiLine[] = [];
  if (pongs.includes(own)) lines.push({ name: `Own wind (${kindName(own)})`, tai: 1, kinds: [own] });
  if (pongs.includes(round)) lines.push({ name: `Round wind (${kindName(round)})`, tai: 1, kinds: [round] });
  return lines;
}

/** The tai that a player's sets and bonus tiles on the table earn by themselves, whatever the rest of the hand becomes. */
export function shownLines(melds: Pick<Meld, 'type' | 'kind'>[], bonus: Kind[], seatWind: number, prevailingWind: number): TaiLine[] {
  const pongs = melds.filter((m) => m.type !== 'chi').map((m) => m.kind);
  return [...dragonLines(pongs), ...windLines(pongs, seatWind, prevailingWind), ...bonusLines(bonus, seatWind)];
}

/**
 * Best score for a winning hand, or null if the tiles do not form one.
 * The result can be 0 tai: checking the table's minimum is the caller's job.
 */
export function scoreWin(input: WinInput, rules: Pick<HouseRules, 'taiLimit' | 'concealedHandTai'>): Score | null {
  const { counts, melds } = input;
  const limit = (name: string): Score => ({ tai: rules.taiLimit, lines: [{ name, tai: rules.taiLimit }] });

  if (melds.length === 0 && isThirteenWonders(counts)) return limit('Thirteen wonders');
  const all = splits(counts);
  if (!all.length) return null;
  if (input.heavenly) return { ...limit('Heavenly hand'), sets: setsOf(all[0]) };
  if (input.earthly) return { ...limit('Earthly hand'), sets: setsOf(all[0]) };
  if (melds.length === 0 && isNineGates(counts)) return { ...limit('Nine gates'), sets: setsOf(all[0]) };

  let best: Score | null = null;
  for (const split of all) {
    const s = scoreSplit(input, split, rules, limit);
    if (!best || s.tai > best.tai) best = { ...s, sets: setsOf(split) };
  }
  return best;
}

function scoreSplit(
  input: WinInput,
  split: Split,
  rules: Pick<HouseRules, 'taiLimit' | 'concealedHandTai'>,
  limit: (name: string) => Score,
): Score {
  const { melds, winning, seatWind, prevailingWind } = input;
  const { pair, sets } = split;
  const pongKinds = [
    ...melds.filter((m) => m.type !== 'chi').map((m) => m.kind),
    ...sets.filter((s) => s.type === 'pong').map((s) => s.kind),
  ];
  const chiKinds = [
    ...melds.filter((m) => m.type === 'chi').map((m) => m.kind),
    ...sets.filter((s) => s.type === 'chi').map((s) => s.kind),
  ];
  const kinds = [pair, ...pongKinds, ...chiKinds.flatMap((k) => [k, k + 1, k + 2])];
  const allPongs = chiKinds.length === 0;
  const honours = kinds.some(isHonour);
  const suits = new Set(kinds.filter((k) => !isHonour(k)).map(suitOf));
  const dragonPongs = pongKinds.filter(isDragon);
  const windPongs = pongKinds.filter(isWind);

  if (dragonPongs.length === 3) return limit('Big three dragons');
  if (windPongs.length === 4) return limit('Big four winds');
  if (suits.size === 0) return limit('All honours');
  if (allPongs && kinds.every(isTerminal)) return limit('Pure terminals');
  if (kinds.every((k) => GREEN_KINDS.has(k))) return limit('Pure green');
  if (allPongs && melds.every((m) => m.concealed)) {
    // A triplet finished by someone else's discard is not concealed.
    if (input.selfDraw || pair === winning) return limit('Four concealed triplets');
  }

  const lines: TaiLine[] = [];
  const add = (name: string, tai: number) => { if (tai) lines.push({ name, tai }); };

  lines.push(...dragonLines(pongKinds));
  if (dragonPongs.length === 2 && isDragon(pair)) add('Small three dragons', 1);
  if (windPongs.length === 3 && isWind(pair)) {
    add('Small four winds', 4);
  } else {
    lines.push(...windLines(pongKinds, seatWind, prevailingWind));
  }

  if (allPongs) {
    if (kinds.every((k) => isHonour(k) || isTerminal(k))) add('Mixed terminals', 4);
    else add('Pong pong hu (碰碰胡)', 2);
  }
  if (suits.size === 1) add(honours ? 'Mixed suit (混一色)' : 'Pure suit (清一色)', honours ? 2 : 4);

  if (pongKinds.length === 0) {
    const plainPair = !isDragon(pair) && pair !== EAST + seatWind && pair !== EAST + prevailingWind;
    const twoSided = sets.some((s) =>
      (winning === s.kind && rankOf(s.kind) <= 6) || (winning === s.kind + 2 && rankOf(s.kind) >= 2));
    if (plainPair && twoSided) {
      if (input.bonus.length) add('Chou ping hu (臭平胡)', 1);
      else add('Ping hu (平胡)', 4);
    }
  }

  lines.push(...bonusLines(input.bonus, seatWind));
  if (melds.every((m) => m.concealed)) add('Men qing (门清)', rules.concealedHandTai);
  if (input.replacement) add('Hu after a flower or gang', 1);
  if (input.lastTile) add('Hu on the last tile (海底捞月)', 1);
  if (input.robbedKong) add('Qiang gang (抢杠)', 1);

  const total = lines.reduce((sum, l) => sum + l.tai, 0);
  return { tai: Math.min(total, rules.taiLimit), lines };
}

/** What a 1 tai win is counted in. Every payout is a multiple of it, so that a win shows against the starting points. */
export const POINT_UNIT = 10;

/** Points change for each seat when a hand is won. */
export function winPayments(winner: number, from: number | null, tai: number, shooterPaysAll: boolean): number[] {
  const unit = POINT_UNIT * 2 ** (tai - 1);
  const pay = [0, 0, 0, 0];
  for (let s = 0; s < 4; s++) {
    if (s === winner) continue;
    let owed: number;
    if (from === null) owed = 2 * unit;
    else if (shooterPaysAll) owed = s === from ? 4 * unit : 0;
    else owed = s === from ? 2 * unit : unit;
    pay[s] -= owed;
    pay[winner] += owed;
  }
  return pay;
}

/** Instant payouts triggered by revealing `added`, given every bonus tile now held. */
export function bonusPayouts(held: Kind[], added: Kind, seatWind: number, opening: Kind[]): { reason: string; each: number }[] {
  const out: { reason: string; each: number }[] = [];
  const pair = (a: Kind, b: Kind, reason: string) => {
    if ((added === a || added === b) && held.includes(a) && held.includes(b)) {
      out.push({ reason, each: opening.includes(a) && opening.includes(b) ? 4 * POINT_UNIT : 2 * POINT_UNIT });
    }
  };
  pair(CAT, RAT, 'Cat and rat');
  pair(ROOSTER, CENTIPEDE, 'Rooster and centipede');
  pair(FLOWER + seatWind, SEASON + seatWind, 'Both own flowers');
  const full = (start: Kind, reason: string) => {
    if (added >= start && added < start + 4 && held.filter((k) => k >= start && k < start + 4).length === 4) {
      out.push({ reason, each: 4 * POINT_UNIT });
    }
  };
  full(FLOWER, 'All four flowers');
  full(SEASON, 'All four seasons');
  full(CAT, 'All four animals');
  return out;
}
