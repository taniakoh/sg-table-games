import { describe, expect, it } from 'vitest';
import { kindOf, viewFor, type GameState, type Meld, type Seat } from '../src/index.js';
import { kind, table } from './helpers.js';

const JUNK = ['147d 258b 369c ESWN R', '147d 258b 369c ESWN', '258d 369b 147c ESWN', '369d 147b 258c ESWN'];
const CAT = 144, CENTIPEDE = 147;

/** Seat 0 is East in an East round. */
function on(seat: Seat, melds: [Meld['type'], string, boolean?][], bonus: number[] = []): GameState {
  const s = table(JUNK);
  s.players[seat].melds = melds.map(([type, tile, concealed = false]) => ({ type, kind: kind(tile), tiles: [], concealed, from: null }));
  s.players[seat].bonus = bonus;
  return s;
}
const tai = (s: GameState, seat: Seat, seen: Seat = seat) => viewFor(s, seen).seats[seat].tai.map((l) => [l.name, l.tai]);

describe('tai a player has on the table already', () => {
  it('counts dragons, your own wind and the round wind, and nothing for other sets', () => {
    expect(tai(on(1, [['pong', 'R'], ['pong', 'S'], ['pong', 'W'], ['chi', '1d'], ['pong', '5b']]), 1)).toEqual([['Hong Zhong', 1], ['Own wind (South)', 1]]);
    expect(tai(on(1, [['pong', 'E']]), 1)).toEqual([['Round wind (East)', 1]]);
    expect(tai(on(0, [['kong', 'E']]), 0)).toEqual([['Own wind (East)', 1], ['Round wind (East)', 1]]);
  });

  it('counts animals and your own flowers', () => {
    expect(tai(on(0, [], [CAT, 136, 137]), 0)).toEqual([['Animal', 1], ['Own flower', 1]]);
    expect(tai(on(2, [], [136, 137]), 2)).toEqual([]);
    expect(tai(on(2, [], [CAT, 145, 146, CENTIPEDE]), 2)).toEqual([['Animals x4', 4], ['All four animals', 1]]);
  });

  it('never tells the others about a concealed gang', () => {
    const s = on(0, [['kong', 'R', true]], [CAT]);
    expect(tai(s, 0)).toEqual([['Hong Zhong', 1], ['Animal', 1]]);
    for (const other of [1, 2, 3] as const) expect(tai(s, 0, other)).toEqual([['Animal', 1]]);
    // Everyone sees the winner's hand once it is over.
    expect(tai({ ...s, phase: 'hand-over', result: { type: 'win', winner: 0 } as never }, 0, 1)).toHaveLength(2);
  });

  it('starts empty', () => {
    const s = on(0, []);
    expect(s.players[0].hand.some((t) => kindOf(t) === kind('R'))).toBe(true);
    expect(tai(s, 0)).toEqual([]);
  });
});
