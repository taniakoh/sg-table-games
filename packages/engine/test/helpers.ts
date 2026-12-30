import { DEFAULT_RULES, TILE_COUNT, createGame, kindOf, scoreWin, type GameState, type HouseRules, type Kind, type Meld, type Seat, type Tile, type WinInput } from '../src/index.js';

const LETTERS: Record<string, Kind> = { E: 27, S: 28, W: 29, N: 30, R: 31, G: 32, H: 33 };
const BASE: Record<string, number> = { d: 0, b: 9, c: 18 };

/** "123d 55b EEE R": d dots, b bamboo, c characters, E S W N winds, R red, G green, H white */
export function kinds(text: string): Kind[] {
  return text.split(/\s+/).filter(Boolean).flatMap((g) => {
    const suit = BASE[g.at(-1)!];
    return suit === undefined ? [...g].map((x) => LETTERS[x]) : [...g.slice(0, -1)].map((n) => suit + Number(n) - 1);
  });
}
export const kind = (t: string) => kinds(t)[0];
export const counts = (text: string) => kinds(text).reduce((c, k) => (c[k]++, c), new Array(34).fill(0));

export const meld = (type: Meld['type'], tile: string, concealed = false) => ({ type, kind: kind(tile), concealed });

/** `hand` includes the winning tile. Seat is South and the prevailing wind East unless changed. */
export const score = (hand: string, winning: string, extra: Partial<WinInput> = {}, rules: Partial<HouseRules> = {}) =>
  scoreWin({ counts: counts(hand), winning: kind(winning), melds: [], bonus: [], selfDraw: false, seatWind: 1, prevailingWind: 0, ...extra },
    { ...DEFAULT_RULES, ...rules });

export const testSeed = (n: number) => n.toString(16).padStart(64, '0');

/** A hand in progress: seat 0 deals and is about to discard. `next` lists tiles drawn next, `back` replacements. */
export function table(hands: string[], opts: { next?: string; back?: (string | number)[]; rules?: Partial<HouseRules>; wallLeft?: number } = {}): GameState {
  const { state } = createGame(opts.rules ?? {}, testSeed(1));
  const free = Array.from({ length: TILE_COUNT }, (_, i) => i);
  const take = (k: Kind): Tile => {
    const i = free.findIndex((t) => kindOf(t) === k);
    if (i < 0) throw new Error(`No tile of kind ${k} left`);
    return free.splice(i, 1)[0];
  };
  const dealt = hands.map((h) => kinds(h).map(take));
  const next = kinds(opts.next ?? '').map(take);
  const back = (opts.back ?? []).map((b) => take(typeof b === 'number' ? b : kind(b)));
  let middle = free.filter((t) => t < 136);
  if (opts.wallLeft !== undefined) middle = middle.slice(0, opts.wallLeft - next.length - back.length);
  return {
    ...state, phase: 'turn', turn: 0, dealer: 0, result: null, claim: null, drawnAsReplacement: false,
    discardCount: 10, interrupted: true, drawn: dealt[0].at(-1)!,
    wall: [...next, ...middle, ...back.reverse()],
    players: dealt.map((hand) => ({ points: 1000, hand, melds: [], bonus: [], discards: [], barred: [] })),
  };
}
export const tileIn = (s: GameState, seat: Seat, t: string) => s.players[seat].hand.find((x) => kindOf(x) === kind(t))!;
