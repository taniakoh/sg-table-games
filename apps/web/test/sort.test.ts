import { expect, it } from 'vitest';
import { SEATS, apply, botAction, createGame, viewFor, type PlayerView } from '@sg-table-games/mahjong';
import { inOrder, newSort } from '../src/Sort.js';

const handOf = (view: PlayerView) => inOrder(view.seats[view.you].hand ?? [], view.drawn);

it('puts the tile you just drew at the end, and the rest in order', () => {
  expect(inOrder([9, 3, 5], 5)).toEqual([3, 9, 5]);
  expect(inOrder([9, 3, 5], null)).toEqual([3, 5, 9]);
});

it('slides your hand when it changes, and only then', () => {
  let state = createGame({}, '7'.padStart(64, '0')).state;
  const seen = { draw: 0, discard: 0, claim: 0, crossed: 0 };
  for (let step = 0; step < 400 && state.phase !== 'hand-over' && state.phase !== 'game-over'; step++) {
    const views = SEATS.map((s) => viewFor(state, s));
    const mover = views.find((v) => v.legal.length)!;
    const { state: next } = apply(state, mover.you, botAction(mover)!);
    for (const was of views) {
      const now = viewFor(next, was.you);
      if (now.result) { expect(newSort(was, now)).toBeNull(); continue; }
      const before = handOf(was), after = handOf(now);
      const sort = newSort(was, now);
      if (String(before) === String(after)) { expect(sort).toBeNull(); continue; }
      expect(sort!.stay).toEqual(after.filter((t) => before.includes(t)));
      if (now.seats[now.you].melds.length > was.seats[was.you].melds.length) seen.claim++;
      else if (after.length > before.length) seen.draw++;
      else seen.discard++;
      if (sort!.crosses === null) continue;
      seen.crossed++;
      expect(sort!.crosses).toBe(was.drawn);
      expect(after.indexOf(sort!.crosses)).toBeLessThan(after.length - 1);
    }
    state = next;
  }
  for (const count of Object.values(seen)) expect(count).toBeGreaterThan(0);
});

it('does not slide for someone who just joined or came back, or for a new hand', () => {
  const state = createGame({}, '7'.padStart(64, '0')).state;
  const was = viewFor(state, SEATS.find((s) => viewFor(state, s).legal.length)!);
  const now = viewFor(apply(state, was.you, botAction(was)!).state, was.you);
  expect(newSort(was, now)).not.toBeNull();
  expect(newSort(null, now)).toBeNull();
  expect(newSort({ ...was, handNumber: was.handNumber - 1 }, now)).toBeNull();
});
