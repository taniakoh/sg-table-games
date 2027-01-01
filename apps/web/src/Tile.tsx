import { memo } from 'react';
import { CAT, EAST, FLOWER, SEASON, kindOf, type Tile } from '@sg-table-games/mahjong';
import { Figure, Pattern, Picture, Symbol } from './Art.js';
import { tileName } from './names.js';

/** The printed side only. Give the element around it a name. Tiles in your hand are `big`. The art is many small shapes, so it is only drawn again when the tile changes. */
export const TileFace = memo(function TileFace({ tile, big = false }: { tile: Tile; big?: boolean }) {
  const k = kindOf(tile);
  if (big) return <span className="face" aria-hidden="true"><Picture kind={k} /></span>;
  if (k < EAST) return <span className="face" aria-hidden="true"><Pattern kind={k} /></span>;
  const number = k < FLOWER || k >= CAT ? null : k < SEASON ? k - FLOWER + 1 : k - SEASON + 1;
  const look = k < SEASON ? 'flower' : 'season';
  return (
    <span className={`face ${look}`} aria-hidden="true">
      {number !== null && <Figure name={number} />}
      <Symbol kind={k} />
    </span>
  );
});

interface SmallTileProps { tile: Tile; marked?: boolean; latest?: boolean; /** Gets larger under the mouse, instead of the browser's own label */ zoom?: boolean }

/** A small tile on the table. `marked` stands out more than `latest`. */
export const SmallTile = memo(function SmallTile({ tile, marked = false, latest = false, zoom = false }: SmallTileProps) {
  const name = latest ? `${tileName(tile)}, latest discard` : tileName(tile);
  return (
    <span className={marked ? 'tile marked' : latest ? 'tile latest' : 'tile'} role="img" aria-label={name} title={zoom ? undefined : name} data-zoom={zoom ? tile : undefined}>
      <TileFace tile={tile} />
    </span>
  );
});

export const HiddenTile = () => <span className="tile back" />;
