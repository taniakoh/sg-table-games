import { describe, expect, it } from 'vitest';
import { reactionTo } from '../src/Reaction.js';

describe('what you say when a hand ends', () => {
  const hand = (payments: number[] | null, points = [1000, 1000, 1000, 1000], phase = 'hand-over') => reactionTo({
    you: 0, phase, seats: points.map((p) => ({ points: p })), result: payments ? { type: 'win', payments } : { type: 'draw' },
  } as never);
  it('goes by how much you won or lost', () => {
    expect(hand([320, -320, 0, 0])).toBe('huat');
    expect(hand([80, -80, 0, 0])).toBe('shiok');
    expect(hand([-80, 80, 0, 0])).toBe('aiyo');
    expect(hand([-320, 320, 0, 0])).toBe('alamak');
  });
  it('is lucky when somebody else shot, and bored when nobody won', () => {
    expect(hand([0, -320, 320, 0])).toBe('heng');
    expect(hand(null)).toBe('sian');
  });
  it('goes by where you came once the game is over', () => {
    const last = [-32, 32, 0, 0];
    expect(hand(last, [1200, 1000, 900, 900], 'game-over')).toBe('huat');
    expect(hand(last, [1000, 1200, 900, 900], 'game-over')).toBe('can');
    expect(hand(last, [800, 1200, 1000, 1000], 'game-over')).toBe('alamak');
  });
});
