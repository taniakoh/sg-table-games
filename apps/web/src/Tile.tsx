import { EAST, FLOWER, CAT, SEASON, isDragon, kindOf, rankOf, suitOf, type Tile } from '@sg-table-games/mahjong';
import { tileName } from './names.js';

const SUITS = [['筒', 'dots'], ['索', 'bamboo'], ['萬', 'characters']] as const;
const HONOURS = ['東', '南', '西', '北', '中', '發', '白'];
const DRAGONS = ['red', 'green', 'white'];
const ANIMALS = ['貓', '鼠', '雞', '蜈'];

/** Tiles without a number also get their English name. */
function face(tile: Tile): { number?: number; sign: string; look: string; label?: string } {
  const k = kindOf(tile);
  if (k < EAST) {
    const [sign, look] = SUITS[suitOf(k)];
    return { number: rankOf(k), sign, look };
  }
  const label = tileName(tile);
  if (k < FLOWER) return { sign: HONOURS[k - EAST], look: isDragon(k) ? DRAGONS[k - EAST - 4] : 'ink', label };
  if (k < SEASON) return { number: k - FLOWER + 1, sign: '花', look: 'bonus' };
  if (k < CAT) return { number: k - SEASON + 1, sign: '季', look: 'bonus' };
  return { sign: ANIMALS[k - CAT], look: 'bonus', label };
}

/** The printed side only. Give the element around it a name. */
export function TileFace({ tile }: { tile: Tile }) {
  const { number, sign, look, label } = face(tile);
  return (
    <span className={`face ${look}`} lang="zh-Hant" aria-hidden="true">
      {number !== undefined && <b>{number}</b>}
      <span>{sign}</span>
      {label && <small lang="en">{label}</small>}
    </span>
  );
}

/** A small tile on the table. `marked` stands out more than `latest`. */
export function SmallTile({ tile, marked = false, latest = false }: { tile: Tile; marked?: boolean; latest?: boolean }) {
  const name = latest ? `${tileName(tile)}, latest discard` : tileName(tile);
  return (
    <span className={marked ? 'tile marked' : latest ? 'tile latest' : 'tile'} role="img" aria-label={name} title={name}>
      <TileFace tile={tile} />
    </span>
  );
}

export const HiddenTile = () => <span className="tile back" />;
