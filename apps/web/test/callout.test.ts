import { expect, it } from 'vitest';
import { SEATS, apply, botAction, createGame, kindOf, viewFor, type PlayerView } from '@sg-table-games/mahjong';
import { startOf, type Spots } from '../src/Callout.js';
import { found } from '../src/changes.js';
import { between, screen } from './watch.js';

/** What someone who was there for both views is shown */
const newCall = (was: PlayerView | null, now: PlayerView | null) => found(between(was, now), 'called')?.call ?? null;

const pong = { type: 'pong', tiles: [124, 125, 127] };
const chi = { type: 'chi', tiles: [12, 16, 20] };
const gang = { type: 'kong', tiles: [124, 125, 126, 127] };
const added = { type: 'kong', tiles: [124, 125, 127, 126] };
const concealed = { ...gang, concealed: true };
const hidden = { type: 'kong', tiles: [], concealed: true };
/** A view from seat 0 in which each seat has shown these sets */
const view = (melds: object[][], over: Partial<PlayerView> = {}) => ({
  you: 0, handNumber: 0, phase: 'turn', turn: 1, legal: [], result: null, latestDiscard: null, drawn: null,
  seats: [0, 1, 2, 3].map((seat) => ({ seat, hand: null, handCount: 13, points: 1000, bonus: [], tai: [], discards: [], melds: melds[seat] ?? [] })), ...over,
}) as unknown as PlayerView;

it('calls out a pong for whoever made it, with the taken tile in the middle', () => {
  expect(newCall(view([], { latestDiscard: 125 }), view([[], [], [pong]]))).toEqual({ seat: 2, type: 'pong', tiles: [124, 125, 127], last: 1, claimed: true, meld: 0 });
  expect(newCall(view([[chi]], { latestDiscard: 127 }), view([[chi, pong]]))).toEqual({ seat: 0, type: 'pong', tiles: [124, 127, 125], last: 1, claimed: true, meld: 1 });
});

it('keeps a chi in order, wherever the taken tile goes', () => {
  expect(newCall(view([], { latestDiscard: 12 }), view([[], [chi]]))).toEqual({ seat: 1, type: 'chi', tiles: [12, 16, 20], last: 0, claimed: true, meld: 0 });
  expect(newCall(view([], { latestDiscard: 20 }), view([[], [chi]]))).toMatchObject({ tiles: [12, 16, 20], last: 2 });
});

it('tells a claimed gang from one made out of your own hand', () => {
  expect(newCall(view([], { latestDiscard: 125 }), view([[gang]]))).toEqual({ seat: 0, type: 'gang', tiles: [124, 126, 127, 125], last: 3, claimed: true, meld: 0 });
  expect(newCall(view([[chi, pong]]), view([[chi, added]]))).toEqual({ seat: 0, type: 'gang', tiles: [124, 125, 127, 126], last: 3, claimed: false, meld: 1 });
  expect(newCall(view([], { drawn: 124 }), view([[concealed]]))).toEqual({ seat: 0, type: 'gang', tiles: [125, 126, 127, 124], last: 3, claimed: false, meld: 0 });
});

it('shows only the backs of a gang that someone else keeps concealed', () => {
  expect(newCall(view([]), view([[], [], [], [hidden]]))).toEqual({ seat: 3, type: 'gang', tiles: [null, null, null, null], last: 3, claimed: false, meld: 0 });
});

it('says nothing for sets that were already there', () => {
  for (const set of [chi, pong, gang, hidden]) expect(newCall(view([[set]]), view([[set]]))).toBeNull();
});

it('says nothing to someone who just joined, or once the hand is over', () => {
  expect(screen().see(view([[pong]])).facts).toEqual([]);
  expect(newCall(null, view([[pong]]))).toBeNull();
  expect(newCall(view([]), null)).toBeNull();
  expect(newCall(view([]), view([[pong]], { result: { type: 'draw' } }))).toBeNull();
  expect(newCall(view([]), view([[pong]], { handNumber: 1 }))).toBeNull();
});

it('calls out a hu once, with the tile that won', () => {
  const won = (over: object) => view([], { result: { type: 'win', winner: 2, tile: 40, from: null, tai: 1, lines: [], payments: [], ...over } as never });
  const hu = { seat: 2, type: 'hu', tiles: [40], last: 0 };
  expect(newCall(view([]), won({}))).toEqual({ ...hu, claimed: false });
  expect(newCall(view([], { latestDiscard: 40 }), won({ from: 1 }))).toEqual({ ...hu, claimed: true });
  expect(newCall(view([], { latestDiscard: 8 }), won({ from: 1 }))).toEqual({ ...hu, claimed: true, robbed: 1 });
  // Someone tapping Ready sends the same result again.
  expect(newCall(won({}), won({}))).toBeNull();
  expect(newCall(null, won({}))).toBeNull();
  const flowers = won({ tile: null });
  flowers.seats[2].bonus = [136, 137, 143];
  expect(newCall(view([]), flowers)).toEqual({ ...hu, tiles: [143], claimed: false });
});

it('starts from the discard, or from the hand that held the tile', () => {
  const spot = (name: string) => name as unknown as DOMRect;
  const spots: Spots = { discard: spot('discard'), hand: ['a', 'b', 'c', 'd'].map(spot), right: spot('right'), far: spot('far'), left: spot('left') };
  const was = view([], { drawn: 8 });
  was.seats[0].hand = [30, 8, 126, 9];
  const call = { type: 'gang', tiles: [124, 125, 127, 126], last: 3, claimed: false } as const;
  expect(startOf({ ...call, tiles: [...call.tiles], seat: 1, claimed: true }, was, spots)).toBe('discard');
  expect([1, 2, 3].map((seat) => startOf({ ...call, tiles: [null, null, null, null], seat: seat as 1 }, was, spots))).toEqual(['right', 'far', 'left']);
  expect(startOf({ seat: 0, type: 'hu', tiles: [40], last: 0, claimed: true, robbed: 2 }, was, spots)).toBe('far');
  // Your hand shows 9, 30, 126 and then 8, which you just drew.
  expect(startOf({ ...call, tiles: [...call.tiles], seat: 0 }, was, spots)).toBe('c');
  expect(startOf({ ...call, tiles: [9, 10, 11, 8], seat: 0 }, was, spots)).toBe('d');
});

it('fits every set made in real games, from all four seats', () => {
  const seen = new Set<string>();
  // Gangs are rare, so these are games known to have them.
  for (const game of [7, 9, 32, 46]) {
    let state = createGame({}, game.toString(16).padStart(64, '0')).state;
    for (let step = 0; step < 400 && state.phase !== 'hand-over' && state.phase !== 'game-over'; step++) {
      const views = SEATS.map((s) => viewFor(state, s));
      const mover = views.find((v) => v.legal.length)!;
      const action = mover.legal.find((a) => a.type === 'kong') ?? botAction(mover)!;
      const { state: next } = apply(state, mover.you, action);
      for (const was of views) {
        const now = viewFor(next, was.you);
        const call = newCall(was, now);
        const melds = (v: PlayerView) => v.seats.reduce((n, s) => n + s.melds.reduce((m, set) => m + (set.tiles.length || 4), 0), 0);
        if (now.result) {
          expect(call?.seat).toBe(now.result.type === 'win' ? now.result.winner : undefined);
          if (call) expect(call).toMatchObject({ type: 'hu', tiles: [now.result.type === 'win' && now.result.tile] });
          continue;
        }
        expect(!!call).toBe(melds(now) > melds(was));
        if (!call) continue;
        // The set flies to its place tile by tile, so both must hold the same ones.
        const set = now.seats[call.seat].melds[call.meld!];
        if (set.tiles.length) expect([...set.tiles].sort()).toEqual([...call.tiles].sort());
        else expect(call.tiles).toHaveLength(4);
        const kinds = call.tiles.map((t) => (t === null ? null : kindOf(t)));
        if (call.type === 'chi') expect(kinds).toEqual([kinds[0], kinds[0]! + 1, kinds[0]! + 2]);
        else expect(new Set(kinds).size).toBe(1);
        if (call.claimed) expect(call.tiles[call.last]).toBe(was.latestDiscard);
        else if (call.seat === was.you) expect(was.seats[was.you].hand).toContain(call.tiles[call.last]);
        seen.add(`${call.type} ${call.claimed ? 'claimed' : kinds[0] === null ? 'hidden' : 'own'}`);
      }
      state = next;
    }
  }
  expect([...seen].sort()).toEqual(['chi claimed', 'gang claimed', 'gang hidden', 'gang own', 'pong claimed']);
});
