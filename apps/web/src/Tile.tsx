import { CAT, EAST, FLOWER, SEASON, kindOf, rankOf, type Tile } from '@sg-table-games/mahjong';
import { SuitPicture, Symbol } from './Art.js';
import { shortName, tileName } from './names.js';

/** The printed side only. Give the element around it a name. Big tiles show the whole picture. `named` adds the English name to tiles without a number. */
export function TileFace({ tile, big = false, named = big }: { tile: Tile; big?: boolean; named?: boolean }) {
  const k = kindOf(tile);
  if (big && k < EAST) return <span className="face" aria-hidden="true"><SuitPicture kind={k} /></span>;
  const number = k < EAST ? rankOf(k) : k < FLOWER || k >= CAT ? null : k < SEASON ? k - FLOWER + 1 : k - SEASON + 1;
  const look = k < EAST ? ['dots', 'bamboo', 'characters'][Math.floor(k / 9)] : k < SEASON ? 'flower' : 'season';
  return (
    <span className={`face ${look}`} aria-hidden="true">
      {number !== null && <b>{number}</b>}
      <Symbol kind={k} />
      {number === null && named && <small>{shortName(tile)}</small>}
    </span>
  );
}

interface SmallTileProps { tile: Tile; marked?: boolean; latest?: boolean; named?: boolean }

/** A small tile on the table. `marked` stands out more than `latest`. */
export function SmallTile({ tile, marked = false, latest = false, named = false }: SmallTileProps) {
  const name = latest ? `${tileName(tile)}, latest discard` : tileName(tile);
  return (
    <span className={marked ? 'tile marked' : latest ? 'tile latest' : 'tile'} role="img" aria-label={name} title={name}>
      <TileFace tile={tile} named={named} />
    </span>
  );
}

export const HiddenTile = () => <span className="tile back" />;
