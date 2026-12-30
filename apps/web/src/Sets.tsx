import type { Meld } from '@sg-table-games/mahjong';
import { HiddenTile, SmallTile } from './Tile.js';

/** `zoom` is for sets on the table, whose tiles get larger under the mouse. */
export function Sets({ melds, zoom = false }: { melds: Meld[]; zoom?: boolean }) {
  return melds.map((m, i) => {
    const label = `${m.concealed ? 'Concealed ' : ''}${m.type}`;
    return (
      <span key={i} className={m.concealed ? 'meld concealed' : 'meld'} role="group" aria-label={label} title={zoom && m.tiles.length ? undefined : label}>
        {m.tiles.length ? m.tiles.map((t) => <SmallTile key={t} tile={t} zoom={zoom} />) : [0, 1, 2, 3].map((n) => <HiddenTile key={n} />)}
      </span>
    );
  });
}
