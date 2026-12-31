import { describe, expect, it } from 'vitest';
import { createGame, viewFor } from '@sg-table-games/mahjong';
import { stillWaiting } from '../src/Bonus.js';
import { QUIET, found } from '../src/changes.js';
import { hand, screen } from './watch.js';

const dealt = viewFor(createGame({}, '7'.padStart(64, '0')).state, 0);
const played = [...hand(7)].find(({ now }) => now.you === 0 && now.latestDiscard !== null)!.now;
const none = { hand: 0, tiles: [] };

describe('bonus tiles that wait for the deal', () => {
  /** Someone who watches the deal, and what is waiting for them */
  const watching = () => {
    const s = screen();
    s.see(null);
    const began = s.see(dealt);
    const waiting = stillWaiting(none, 0, began, true);
    expect(waiting.tiles).toEqual(found(began, 'bonus')!.tiles);
    expect(waiting.tiles.length).toBeGreaterThan(0);
    return { s, waiting };
  };

  it('are still laid down if somebody moves and cuts the deal short', () => {
    const { s, waiting } = watching();
    expect(stillWaiting(waiting, 0, s.see(played), false).tiles).toEqual(expect.arrayContaining(waiting.tiles));
  });

  it('are old news to someone who dropped and comes back after a move', () => {
    const { s, waiting } = watching();
    const away = stillWaiting(waiting, 0, s.drop(), true);
    expect(stillWaiting(away, 0, s.see(played), false).tiles).toEqual([]);
  });

  it('keep waiting through a drop while the deal goes on', () => {
    const { s, waiting } = watching();
    const away = stillWaiting(waiting, 0, s.drop(), true);
    expect(stillWaiting(away, 0, s.see(dealt), true)).toEqual(waiting);
  });

  it('never carry over into another hand', () => {
    const { waiting } = watching();
    expect(stillWaiting(waiting, 1, QUIET, true)).toEqual({ hand: 1, tiles: [] });
    const again = { before: null, facts: [{ type: 'began' as const, roll: true }, { type: 'bonus' as const, tiles: [136] }] };
    expect(stillWaiting(waiting, 0, again, true).tiles).toEqual([136]);
  });
});
