/**
 * A Tile is one physical tile, 0-147. A Kind is what is printed on it, 0-45.
 *   0-8 dots, 9-17 bamboo, 18-26 characters, 27-30 winds (E S W N),
 *   31 red, 32 green, 33 white, 34-37 flowers 1-4, 38-41 seasons 1-4,
 *   42 cat, 43 rat, 44 rooster, 45 centipede
 */
export type Tile = number;
export type Kind = number;

export const TILE_COUNT = 148;
export const PLAYABLE_KINDS = 34;
export const EAST = 27;
export const RED = 31;
export const GREEN = 32;
export const WHITE = 33;
export const FLOWER = 34;
export const SEASON = 38;
export const CAT = 42;
export const RAT = 43;
export const ROOSTER = 44;
export const CENTIPEDE = 45;

export const kindOf = (t: Tile): Kind => (t < 136 ? t >> 2 : t - 136 + FLOWER);
export const isBonus = (k: Kind) => k >= FLOWER;
export const isAnimal = (k: Kind) => k >= CAT;
export const isHonour = (k: Kind) => k >= EAST && k < FLOWER;
export const isWind = (k: Kind) => k >= EAST && k < RED;
export const isDragon = (k: Kind) => k >= RED && k < FLOWER;
/** 0 dots, 1 bamboo, 2 characters, 3 honours */
export const suitOf = (k: Kind) => (k < EAST ? Math.floor(k / 9) : 3);
/** 1-9 for suited tiles */
export const rankOf = (k: Kind) => (k % 9) + 1;
export const isTerminal = (k: Kind) => k < EAST && (k % 9 === 0 || k % 9 === 8);

export function countKinds(tiles: Tile[]): number[] {
  const c = new Array<number>(PLAYABLE_KINDS).fill(0);
  for (const t of tiles) {
    const k = kindOf(t);
    if (k < PLAYABLE_KINDS) c[k]++;
  }
  return c;
}

const HONOURS = ['East', 'South', 'West', 'North', 'Hong Zhong', 'Fa Cai', 'Bai Ban'];
const ANIMALS = ['Cat', 'Rat', 'Rooster', 'Centipede'];
export function kindName(k: Kind): string {
  if (k < EAST) return `${rankOf(k)} ${['circle', 'bamboo', 'character'][suitOf(k)]}${rankOf(k) > 1 && suitOf(k) !== 1 ? 's' : ''}`;
  if (k < FLOWER) return HONOURS[k - EAST];
  if (k < SEASON) return `Flower ${k - FLOWER + 1}`;
  if (k < CAT) return `Season ${k - SEASON + 1}`;
  return ANIMALS[k - CAT];
}
