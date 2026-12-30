import type { Meld } from '@sg-table-games/mahjong';
import { HiddenTile, SmallTile } from './Tile.js';

export function Sets({ melds, named }: { melds: Meld[]; named?: boolean }) {
  return melds.map((m, i) => {
    const label = `${m.concealed ? 'Concealed ' : ''}${m.type}`;
    return (
      <span key={i} className={m.concealed ? 'meld concealed' : 'meld'} role="group" aria-label={label} title={label}>
        {m.tiles.length ? m.tiles.map((t) => <SmallTile key={t} tile={t} named={named} />) : [0, 1, 2, 3].map((n) => <HiddenTile key={n} />)}
      </span>
    );
  });
}
