import { describe, expect, it } from 'vitest';
import { newStats, playGame, rng } from '../scripts/play.js';
import { BOT_LEVELS, SEATS, apply, botAction, kindOf, viewFor, type GameState, type Tile } from '../src/index.js';
import { kind, kinds, table, testSeed, tileIn } from './helpers.js';

const FILLER = '147d 258b 369c ESWN';

describe.each(BOT_LEVELS)('%s bots', (level) => {
  // playGame throws on an illegal move, a lost tile or a lost point.
  it.each([{}, { minTai: 3, shooterPaysAll: false }, { minTai: 2, taiLimit: 10, concealedHandTai: 1, instantPayouts: false }])(
    'make only legal moves and finish the game with %j', (rules) => {
      const stats = newStats();
      const levels = SEATS.map(() => level);
      for (let i = 1; i <= 3; i++) expect(playGame(testSeed(i), rules, 0, rng(i), stats, levels).phase).toBe('game-over');
      expect(stats.games).toBe(3);
    }, 60_000);

  it('play the same game from the same seed', () => {
    const run = () => playGame(testSeed(7), {}, 0, rng(7), newStats(), SEATS.map(() => level));
    expect(run()).toEqual(run());
  }, 60_000);

  it('call hu whenever they can', () => {
    const s = table(['123d 456d 789d RRR 5b 5b', FILLER, FILLER, FILLER].map((h, i) => (i ? '1b' : h)));
    expect(botAction(viewFor(s, 0), level)).toEqual({ type: 'hu' });
  });

  it('ignore what they cannot see', () => {
    const s = table(['123d 456d 78b 99b 1c 5c E R', '147d 258b 369c ESWN', '258d 369b 147c ESWN', '369d 147b 258c SWN R']);
    // Swap two opponents' hidden hands and shuffle the wall: the view is the same, so the move must be too.
    const other: GameState = {
      ...s, wall: s.wall.slice().reverse(),
      players: s.players.map((p, i) => (i === 1 ? { ...p, hand: s.players[2].hand } : i === 2 ? { ...p, hand: s.players[1].hand } : p)),
    };
    expect(botAction(viewFor(other, 0), level)).toEqual(botAction(viewFor(s, 0), level));
  });
});

/** Seat 0 throws a tile. Returns what seat 1 does about it. */
const answer = (hand: string, thrown: string, level: 'easy' | 'normal') => {
  const s = table([`${thrown} 147d 258b 369c ESWN`, hand, '1b', '1b']);
  return botAction(viewFor(apply(s, 0, { type: 'discard', tile: tileIn(s, 0, thrown) }).state, 1), level);
};

describe('an easy bot', () => {
  it('overlooks a chi that fills a gap, but takes one at the end of a run', () => {
    expect(answer('46d 123b 456b 78c RR E', '5d', 'easy')).toEqual({ type: 'pass' });
    expect(answer('45d 123b 456b 78c RR E', '6d', 'easy')).toMatchObject({ type: 'chi' });
  });

  it('overlooks a pong of a tile it holds neighbours of', () => {
    expect(answer('22b 123d 789c 46c E N 9d', '2b', 'easy')).toEqual({ type: 'pong' });
    expect(answer('223b 123d 789c 46c E N', '2b', 'easy')).toEqual({ type: 'pass' });
  });

  it('pongs towards a hand with no tai, where a normal bot passes', () => {
    expect(answer('22b 123d 789c 46c E N 9d', '2b', 'easy')).toEqual({ type: 'pong' });
    expect(answer('22b 123d 789c 46c E N 9d', '2b', 'normal')).toEqual({ type: 'pass' });
  });
});

describe('a hard bot', () => {
  /** Seat 1 has three open sets of circles and looks ready. Seat 0 is far from winning. */
  const threatened = () => {
    const s = table(['5d 19b 28b 5c 147c ESWN R', '1b', '1b', '1b']);
    const taken = new Set<Tile>(s.players.flatMap((p) => p.hand));
    const take = (text: string) => kinds(text).map((k) => {
      const t = [0, 1, 2, 3].map((n) => k * 4 + n).find((x) => !taken.has(x))!;
      taken.add(t);
      return t;
    });
    const open = (text: string) => ({ type: 'chi' as const, kind: kind(text), tiles: take(text), concealed: false, from: 0 as const });
    s.players[1].melds = [open('123d'), open('234d'), open('678d')];
    s.players[1].discards = take('19b 28b 147c 5c');
    return s;
  };

  it('does not feed somebody who looks ready', () => {
    const s = threatened();
    const move = botAction(viewFor(s, 0), 'hard');
    expect(move).toMatchObject({ type: 'discard' });
    const thrown = move!.type === 'discard' ? kindOf(move!.tile) : -1;
    expect(thrown).not.toBe(kind('5d'));
    expect(s.players[1].discards.map(kindOf)).toContain(thrown);
  });
});
