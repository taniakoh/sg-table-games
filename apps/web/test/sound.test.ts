import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PlayerView } from '@sg-table-games/mahjong';
import { cuesFor, pick, type Dish } from '../src/sound.js';

const view = (over: Partial<PlayerView>): PlayerView => ({
  version: 1, result: null, latestDiscard: null, legal: [], seats: [{ melds: [] }], ...over,
} as unknown as PlayerView);
const meld = (type: string) => [{ melds: [{ type, tiles: [] }] }] as unknown as PlayerView['seats'];

describe('sounds', () => {
  it('stays quiet on joining, on a repeat of the same view and when a new hand is dealt', () => {
    expect(cuesFor(null, view({}))).toEqual([]);
    expect(cuesFor(view({ latestDiscard: 4 }), view({ latestDiscard: 5 }))).toEqual([]);
    expect(cuesFor(view({ result: { type: 'draw' } as never }), view({ version: 2, legal: [{ type: 'pass' }] }))).toEqual([]);
  });

  it('plays a discard, and a light chime when it can be claimed', () => {
    expect(cuesFor(view({}), view({ version: 2, latestDiscard: 5 }))).toEqual(['discard']);
    expect(cuesFor(view({}), view({ version: 2, latestDiscard: 5, legal: [{ type: 'pass' }] }))).toEqual(['discard', 'choice']);
  });

  it('rings a bell when your turn starts, also straight after you pass', () => {
    const mine = { phase: 'turn', turn: 0, you: 0, legal: [{ type: 'discard', tile: 1 }] } as unknown as Partial<PlayerView>;
    expect(cuesFor(view({}), view({ version: 2, ...mine }))).toEqual(['turn']);
    expect(cuesFor(view({ phase: 'claim', legal: [{ type: 'pass' }] }), view({ version: 2, ...mine }))).toEqual(['turn']);
  });

  it('stays quiet when you take a tile, or gang on your own turn', () => {
    const mine = { phase: 'turn', turn: 0, you: 0, legal: [{ type: 'discard', tile: 1 }] } as unknown as Partial<PlayerView>;
    expect(cuesFor(view({ phase: 'claim', legal: [{ type: 'pass' }] }), view({ version: 2, ...mine, seats: meld('pong') }))).toEqual(['pong']);
    expect(cuesFor(view(mine), view({ version: 2, ...mine, seats: meld('kong') }))).toEqual(['gang']);
  });

  it('has its own sound for each kind of set, also a pong that grows into a gang', () => {
    for (const [type, cue] of [['chi', 'chi'], ['pong', 'pong'], ['kong', 'gang']]) {
      expect(cuesFor(view({ latestDiscard: 5 }), view({ version: 2, seats: meld(type) }))).toEqual([cue]);
    }
    expect(cuesFor(view({ seats: meld('pong') }), view({ version: 2, seats: meld('kong') }))).toEqual(['gang']);
    expect(cuesFor(view({ seats: meld('pong') }), view({ version: 2, seats: meld('pong'), latestDiscard: 5 }))).toEqual(['discard']);
  });

  it('plays the end of a hand once', () => {
    const won = view({ version: 2, latestDiscard: 5, result: { type: 'win' } as never });
    expect(cuesFor(view({}), won)).toEqual(['hu']);
    expect(cuesFor(won, { ...won, version: 3 })).toEqual([]);
  });

  it('never plays the same recording twice in a row, but can play every other one', () => {
    const next = (last: number) => new Set([0, 0.3, 0.5, 0.7, 0.99].map((r) => pick(4, last, r)));
    expect(next(-1)).toEqual(new Set([0, 1, 2, 3]));
    expect(next(0)).toEqual(new Set([1, 2, 3]));
    expect(next(2)).toEqual(new Set([0, 1, 3]));
    expect(pick(1, 0, 0.9)).toBe(0);
  });
});

describe('the mouse over your hand', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

  /** The real player on a pretend audio device. With no recordings, each tile sound is one burst of noise. */
  async function device(recordings = false) {
    const audio = { state: 'running', currentTime: 1, sampleRate: 100, bursts: 0 };
    const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
    const node = () => ({ connect: (to: unknown) => to, start() {}, stop() {}, gain: param(), frequency: param(), Q: param(), playbackRate: param() });
    vi.stubGlobal('fetch', async () => { if (!recordings) throw new Error('offline'); return { ok: true, arrayBuffer: async () => new ArrayBuffer(1) }; });
    vi.stubGlobal('AudioContext', function () {
      return Object.assign(audio, {
        resume: async () => {}, decodeAudioData: async () => ({}),
        createBuffer: () => ({ getChannelData: () => new Float32Array(5) }),
        createBufferSource: () => { audio.bursts++; return node(); },
        createBiquadFilter: node, createOscillator: node, createGain: node,
      });
    });
    vi.resetModules();
    const { play, serve, setSound } = await import('../src/sound.js');
    setSound(true);
    audio.currentTime = 2;
    audio.bursts = 0;
    return { audio, play, serve, setSound };
  }

  it('ripples when the mouse sweeps along, instead of sounding every tile at once', async () => {
    const { audio, play } = await device();
    for (let i = 0; i < 10; i++) { play('touch'); audio.currentTime += 0.02; }
    expect(audio.bursts).toBeGreaterThan(1);
    expect(audio.bursts).toBeLessThan(6);
  });

  it('waits after a discard, but never holds one up', async () => {
    const { audio, play } = await device();
    play('touch');
    play('discard');
    expect(audio.bursts).toBe(2);
    audio.currentTime += 0.1;
    play('touch');
    expect(audio.bursts).toBe(2);
    audio.currentTime += 0.3;
    play('touch');
    expect(audio.bursts).toBe(3);
  });

  it('rattles for the shuffle, unless sound is off', async () => {
    const { audio, play, setSound } = await device();
    play('shuffle');
    expect(audio.bursts).toBe(3);
    setSound(false);
    play('shuffle');
    play('deal');
    expect(audio.bursts).toBe(3);
  });

  it('rings twice for an order, but not again and again while people try out seats', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const { audio, serve, setSound } = await device(true);
    const heard = async (...dishes: Dish[]) => { audio.bursts = 0; await serve(dishes); return audio.bursts; };
    expect(await heard('kopi', 'toast')).toBe(4);
    audio.currentTime += 1;
    expect(await heard('tehPeng', 'eggs')).toBe(2);
    audio.currentTime += 3;
    expect(await heard()).toBe(2);
    setSound(false);
    audio.currentTime += 3;
    expect(await heard('kopi', 'toast')).toBe(0);
  });

  it('only rings when the food appears without moving, and is quiet without recordings', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const still = await device(true);
    await still.serve(['kopi', 'toast']);
    expect(still.audio.bursts).toBe(2);
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const offline = await device();
    await offline.serve(['kopi', 'toast']);
    expect(offline.audio.bursts).toBe(0);
  });

  it('is silent when sound is off', async () => {
    const { audio, play, setSound } = await device();
    setSound(false);
    play('touch');
    expect(audio.bursts).toBe(0);
  });
});
