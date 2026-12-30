import { expect, it } from 'vitest';
import { SEATS, apply, botAction, createGame, viewFor } from '@sg-table-games/mahjong';
import { newDraw } from '../src/Draw.js';

it('brings a tile to whoever drew it, for all four players, and never for a claim', () => {
  let state = createGame({}, '7'.padStart(64, '0')).state;
  const drew = new Set<number>();
  let claims = 0;
  for (let step = 0; step < 400 && state.phase !== 'hand-over' && state.phase !== 'game-over'; step++) {
    const views = SEATS.map((s) => viewFor(state, s));
    const mover = views.find((v) => v.legal.length)!;
    const action = botAction(mover)!;
    const { state: next } = apply(state, mover.you, action);
    const melds = (s: typeof state) => SEATS.map((seat) => viewFor(s, seat)).flatMap((v) => v.seats[v.you].melds).length;
    const claimed = melds(next) > melds(state);
    for (const was of views) {
      const now = viewFor(next, was.you);
      const seat = newDraw(was, now);
      if (seat === null) continue;
      expect(now.turn).toBe(seat);
      expect(now.result).toBeNull();
      if (claimed) expect(now.seats[seat].melds.some((m) => m.type === 'kong')).toBe(true);
      drew.add((seat - was.you + 4) % 4);
    }
    if (claimed) claims++;
    state = next;
  }
  expect([...drew].sort()).toEqual([0, 1, 2, 3]);
  expect(claims).toBeGreaterThan(0);
});

it('shows nothing to someone who just joined or came back, or twice for one tile', () => {
  const state = createGame({}, '7'.padStart(64, '0')).state;
  const view = viewFor(state, SEATS.find((s) => viewFor(state, s).legal.length)!);
  expect(newDraw(null, view)).toBeNull();
  expect(newDraw(view, view)).toBeNull();
});
