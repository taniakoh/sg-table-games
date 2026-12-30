import { useState } from 'react';
import type { Seat } from '@sg-table-games/mahjong';
import type { SeatInfo } from '@sg-table-games/server/messages';

/** A player's Discord picture, or a coloured initial for guests, bots and pictures that fail to load. */
export function Avatar({ seat, info }: { seat: Seat; info: SeatInfo }) {
  const [broken, setBroken] = useState<string | null>(null);
  // The name is always written beside it, so screen readers skip the picture.
  if (info.avatar && info.avatar !== broken) {
    return <img className="avatar" src={info.avatar} alt="" draggable={false} onError={() => setBroken(info.avatar)} />;
  }
  if (!info.bot && !info.name) return <span className="avatar empty" aria-hidden="true" />;
  return (
    <span className={`avatar seat-${seat}`} aria-hidden="true">
      {info.bot ? `B${seat + 1}` : [...info.name!][0].toUpperCase()}
    </span>
  );
}
