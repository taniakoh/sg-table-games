import { EAST, FLOWER, CAT, SEASON, isDragon, kindOf, rankOf, suitOf, type Tile } from '@sg-table-games/mahjong';
import { tileName } from './names.js';

const SUITS = [['筒', 'dots'], ['索', 'bamboo'], ['萬', 'characters']] as const;
const HONOURS = ['東', '南', '西', '北', '中', '發', '白'];
const DRAGONS = ['red', 'green', 'white'];
const ANIMALS = ['貓', '鼠', '雞', '蜈'];

function face(tile: Tile): { number?: number; sign: string; look: string } {
  const k = kindOf(tile);
  if (k < EAST) {
    const [sign, look] = SUITS[suitOf(k)];
    return { number: rankOf(k), sign, look };
  }
  if (k < FLOWER) return { sign: HONOURS[k - EAST], look: isDragon(k) ? DRAGONS[k - EAST - 4] : 'ink' };
  if (k < SEASON) return { number: k - FLOWER + 1, sign: '花', look: 'bonus' };
  if (k < CAT) return { number: k - SEASON + 1, sign: '季', look: 'bonus' };
  return { sign: ANIMALS[k - CAT], look: 'bonus' };
}

/** The printed side only. Give the element around it a name. */
export function TileFace({ tile }: { tile: Tile }) {
  const { number, sign, look } = face(tile);
  return (
    <span className={`face ${look}`} lang="zh-Hant" aria-hidden="true">
      {number !== undefined && <b>{number}</b>}
      <span>{sign}</span>
    </span>
  );
}

/** A small tile on the table. */
export function SmallTile({ tile, marked = false }: { tile: Tile; marked?: boolean }) {
  return (
    <span className={marked ? 'tile marked' : 'tile'} role="img" aria-label={tileName(tile)} title={tileName(tile)}>
      <TileFace tile={tile} />
    </span>
  );
}

export const HiddenTile = () => <span className="tile back" />;
