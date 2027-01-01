import { describe, expect, it } from 'vitest';
import { createGame, nextHand, viewFor, type PlayerView } from '@sg-table-games/mahjong';
import { found, type Fact } from '../src/changes.js';
import { cuesFor } from '../src/sound.js';
import { between, hand, screen, types } from './watch.js';

const SEEDS = [7, 9, 32, 46];
const start = createGame({}, '7'.padStart(64, '0')).state;
const dealt = viewFor(start, 0);
const bonuses = (v: PlayerView) => v.seats.flatMap((s) => s.bonus);

/** The first step of a real hand that brings this about, for a player with nothing to do after it */
function step(type: Fact['type'], ok: (now: PlayerView) => boolean = (now) => !now.legal.length) {
  for (const seed of SEEDS) {
    for (const s of hand(seed)) if (found(between(s.was, s.now), type) && ok(s.now)) return s;
  }
  throw new Error(`No ${type} in these games`);
}

describe('coming back after a drop', () => {
  /** What someone hears who was there before, dropped, and came back after */
  const back = (was: PlayerView, now: PlayerView) => {
    const s = screen();
    s.see(was);
    expect(s.drop()).toEqual({ before: null, facts: [] });
    return s.see(now);
  };

  it('does not repeat a call, a win, a throw or a bonus tile from while they were gone', () => {
    for (const type of ['called', 'threw', 'drew', 'bonus'] as const) {
      const { was, now } = step(type);
      expect(types(between(was, now))).toContain(type);
      expect(back(was, now)).toEqual({ before: null, facts: [] });
      expect(cuesFor(back(was, now))).toEqual([]);
    }
    const won = step('called', (now) => !!now.result);
    expect(back(won.was, won.now).facts).toEqual([]);
  });

  it('does not turn over hands that were shown while they were gone', () => {
    const over = { ...start, phase: 'hand-over' as const, result: { type: 'draw' as const } };
    expect(types(between(viewFor(over, 0), viewFor(over, 0, true)))).toEqual(['opened']);
    expect(back(viewFor(over, 0), viewFor(over, 0, true)).facts).toEqual([]);
  });

  it('says what they have to do now, even if it was already so before', () => {
    const turn = step('move', (now) => now.phase === 'turn');
    expect(back(turn.was, turn.now).facts).toEqual([{ type: 'move', kind: 'turn' }]);
    expect(back(turn.now, turn.now).facts).toEqual([{ type: 'move', kind: 'turn' }]);
    const claim = step('move', (now) => now.phase === 'claim');
    expect(back(claim.was, claim.now).facts).toEqual([{ type: 'move', kind: 'choice' }]);
  });

  it('is the same for someone who has only just joined', () => {
    const { now } = step('move', (view) => view.phase === 'turn');
    expect(screen().see(now)).toEqual({ before: null, facts: [{ type: 'move', kind: 'turn' }] });
    // Before the first move, every bonus tile is already in its place.
    expect(bonuses(dealt).length).toBeGreaterThan(0);
    expect(types(screen().see(dealt)).filter((t) => t !== 'move')).toEqual([]);
  });

  it('goes on as usual after that', () => {
    const { was, now } = step('called');
    const s = screen();
    s.see(was);
    s.drop();
    s.see(was);
    expect(types(s.see(now))).toContain('called');
  });
});

describe('the start of a hand', () => {
  const over: PlayerView = { ...dealt, handNumber: 2, version: 90, phase: 'hand-over', result: { type: 'draw' } };
  const next: PlayerView = { ...dealt, handNumber: 3, version: 91 };
  const began = (was: PlayerView | null, now: PlayerView | null) => found(between(was, now), 'began');

  it('opens a game with the roll, and a later hand without', () => {
    expect(began(null, dealt)).toEqual({ type: 'began', roll: true });
    expect(began(over, next)).toEqual({ type: 'began', roll: false });
    // Another game at the same table, even if the last one had a single hand
    expect(began({ ...over, handNumber: 0, phase: 'game-over' }, dealt)).toEqual({ type: 'began', roll: true });
    // Saved before there were dice
    expect(began(null, { ...dealt, dice: null })).toEqual({ type: 'began', roll: false });
  });

  it('lays down everyone\'s bonus tiles, and makes no sound of its own', () => {
    expect(found(between(null, dealt), 'bonus')?.tiles).toEqual(bonuses(dealt));
    for (const you of [0, 1, 2, 3] as const) expect(cuesFor(between(null, viewFor(start, you)))).toEqual([]);
  });

  it('is not said to someone who joins, or again in the same hand', () => {
    expect(found(screen().see(dealt), 'began')).toBeUndefined();
    expect(began(dealt, dealt)).toBeUndefined();
    expect(began(null, null)).toBeUndefined();
  });

  it('is not said once somebody has moved, or if the hand ended while it was dealt', () => {
    expect(began(over, { ...next, latestDiscard: 5 })).toBeUndefined();
    expect(began(over, { ...next, seats: next.seats.map((s) => ({ ...s, melds: [{}] })) as never })).toBeUndefined();
    expect(began(over, { ...next, phase: 'hand-over', result: { type: 'win' } as never })).toBeUndefined();
  });

  it('comes after a real hand has ended', () => {
    const last = [...hand(7)].at(-1)!;
    expect(last.after.phase).toBe('hand-over');
    const { before, facts } = between(last.now, viewFor(nextHand(last.after).state, last.now.you));
    expect(before).toBeNull();
    expect(facts[0]).toEqual({ type: 'began', roll: false });
  });
});

describe('a real hand, from all four seats', () => {
  it('names every new bonus tile once', () => {
    let laid = 0;
    for (const { was, now } of hand(9)) {
      const tiles = found(between(was, now), 'bonus')?.tiles ?? [];
      expect([...bonuses(was), ...tiles].sort()).toEqual(bonuses(now).sort());
      laid += tiles.length;
    }
    expect(laid).toBeGreaterThan(0);
  });

  it('says a move is yours when it starts, also straight after you pass, but not after you take a tile or gang', () => {
    const seen = { turn: 0, choice: 0, taken: 0, passed: 0, gang: 0 };
    for (const { was, now, mover, action } of SEEDS.flatMap((seed) => [...hand(seed)])) {
      const kind = found(between(was, now), 'move')?.kind;
      if (kind) {
        expect(now.legal.length).toBeGreaterThan(0);
        expect(kind).toBe(now.phase === 'turn' ? 'turn' : 'choice');
        seen[kind]++;
      }
      if (mover !== now.you || now.phase !== 'turn' || now.turn !== now.you) continue;
      if (action.type === 'pass') {
        expect(kind).toBe('turn');
        seen.passed++;
      } else if (action.type === 'pong' || action.type === 'chi') {
        expect(kind).toBeUndefined();
        seen.taken++;
      } else if (was.phase === 'turn') {
        expect(types(between(was, now))).toContain('called');
        expect(kind).toBeUndefined();
        seen.gang++;
      }
    }
    for (const count of Object.values(seen)) expect(count).toBeGreaterThan(0);
  });

  it('says nothing twice when the same view comes again', () => {
    for (const { now } of hand(7)) expect(between(now, { ...now }).facts).toEqual([]);
  });
});

it('says once that a hand ended with no winner', () => {
  const over: PlayerView = { ...dealt, phase: 'hand-over', result: { type: 'draw' }, legal: [] };
  expect(between({ ...dealt, legal: [] }, over).facts).toEqual([{ type: 'tied' }]);
  expect(between(over, { ...over }).facts).toEqual([]);
  expect(types(between({ ...dealt, legal: [] }, step('called', (now) => !!now.result).now))).not.toContain('tied');
});

describe('a thrown tile', () => {
  /** A view from seat 0 in which each seat has thrown these tiles */
  const view = (discards: number[][], latestDiscard: number | null, over: object = {}) => ({
    you: 0, handNumber: 0, phase: 'turn', turn: 1, legal: [], result: null, latestDiscard, drawn: null,
    seats: [0, 1, 2, 3].map((seat) => ({ seat, hand: null, handCount: 13, points: 1000, melds: [], bonus: [], tai: [], discards: discards[seat] ?? [] })), ...over,
  }) as unknown as PlayerView;
  const threw = (was: PlayerView, now: PlayerView) => found(between(was, now), 'threw');

  it('comes from whoever threw it, once', () => {
    expect(threw(view([], null), view([[8]], 8))).toEqual({ type: 'threw', seat: 0, tile: 8 });
    expect(threw(view([[8]], 8), view([[8], [], [40]], 40))).toEqual({ type: 'threw', seat: 2, tile: 40 });
    expect(threw(view([[8]], 8), view([[8]], 8, { turn: 1 }))).toBeUndefined();
    expect(threw(view([[8]], 8), view([[]], null))).toBeUndefined();
  });

  it('is not said across hands, or once the hand is over', () => {
    expect(threw(view([[8]], 8), view([[40]], 40, { handNumber: 1 }))).toBeUndefined();
    expect(threw(view([[8]], 8), view([[8], [40]], 40, { result: { type: 'draw' } }))).toBeUndefined();
  });

  it('is said for every discard in a real hand, and for nothing else', () => {
    let throws = 0;
    for (const { was, now, mover, action } of hand(7)) {
      const changes = between(was, now);
      expect(found(changes, 'threw')).toEqual(action.type === 'discard' && !now.result ? { type: 'threw', seat: mover, tile: action.tile } : undefined);
      if (!found(changes, 'threw')) continue;
      expect(found(changes, 'called')).toBeUndefined();
      throws++;
    }
    expect(throws).toBeGreaterThan(40);
  });
});

it('says who drew a tile, for all four players, and never for a claim', () => {
  const drew = new Set<number>();
  let claims = 0;
  for (const { was, now, before, after } of hand(7)) {
    const sets = (s: typeof before) => s.players.reduce((n, p) => n + p.melds.length, 0);
    const claimed = sets(after) > sets(before);
    if (claimed) claims++;
    const fact = found(between(was, now), 'drew');
    if (!fact) continue;
    expect(now.turn).toBe(fact.seat);
    expect(now.result).toBeNull();
    expect(fact.tile).toBe(fact.seat === now.you ? now.drawn : null);
    if (claimed) expect(now.seats[fact.seat].melds.some((m) => m.type === 'kong')).toBe(true);
    drew.add((fact.seat - was.you + 4) % 4);
  }
  expect([...drew].sort()).toEqual([0, 1, 2, 3]);
  expect(claims).toBeGreaterThan(0);
});

it('gives the view before only within a hand, so nothing slides across two', () => {
  const [{ was, now }] = hand(7);
  expect(between(was, now).before).toBe(was);
  expect(between({ ...was, handNumber: 1 }, now).before).toBeNull();
  expect(screen().see(now).before).toBeNull();
});

it('keeps the same answer until the screen changes', () => {
  const s = screen();
  s.see(null);
  const first = s.see(dealt);
  expect(s.again()).toBe(first);
  expect(s.see({ ...dealt })).not.toBe(first);
});
