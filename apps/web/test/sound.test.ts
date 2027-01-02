import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Call, Fact } from '../src/changes.js';
import { cuesFor, pick, silenceIn, type Dish } from '../src/sound.js';

const cues = (...facts: Fact[]) => cuesFor({ before: null, facts });
const call = (type: Call['type']): Fact => ({ type: 'called', call: { seat: 1, type, tiles: [], last: 0, claimed: true } });
const threw: Fact = { type: 'threw', seat: 1, tile: 5 };
const turn: Fact = { type: 'move', kind: 'turn' }, choice: Fact = { type: 'move', kind: 'choice' };

describe('sounds', () => {
  it('stays quiet when nothing happened, and when a hand is dealt', () => {
    expect(cues()).toEqual([]);
    expect(cues({ type: 'began', roll: true }, { type: 'bonus', tiles: [136] }, turn)).toEqual([]);
  });

  it('plays a discard, and a light chime when it can be claimed', () => {
    expect(cues(threw)).toEqual(['discard']);
    expect(cues(threw, choice)).toEqual(['discard', 'choice']);
  });

  it('rings a bell when your turn starts', () => {
    expect(cues({ type: 'drew', seat: 0, tile: 9 }, turn)).toEqual(['turn']);
  });

  it('has its own sound for each kind of set and for a hu, which covers the rest', () => {
    for (const type of ['chi', 'pong', 'gang', 'hu'] as const) expect(cues(call(type), threw)).toEqual([type]);
    expect(cues(call('gang'), choice)).toEqual(['gang', 'choice']);
    expect(cues(call('hu'), { type: 'opened' })).toEqual(['hu']);
  });

  it('plays the end of a hand nobody won, and the hands turning over', () => {
    expect(cues({ type: 'tied' })).toEqual(['draw']);
    expect(cues({ type: 'opened' })).toEqual(['flip']);
  });

  it('never plays the same recording twice in a row, but can play every other one', () => {
    const next = (last: number) => new Set([0, 0.3, 0.5, 0.7, 0.99].map((r) => pick(4, last, r)));
    expect(next(-1)).toEqual(new Set([0, 1, 2, 3]));
    expect(next(0)).toEqual(new Set([1, 2, 3]));
    expect(next(2)).toEqual(new Set([0, 1, 3]));
    expect(pick(1, 0, 0.9)).toBe(0);
  });
});

describe('recordings', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

  it('skips the silence in front of a recording, but none of its first knock', () => {
    const knock = new Float32Array(2000);
    knock[1000] = 0.5;
    knock[1500] = -1;
    expect(silenceIn(knock, 10000)).toBeCloseTo(0.097);
    expect(silenceIn(new Float32Array([1, 0.5]), 10000)).toBe(0);
    expect(silenceIn(new Float32Array(100), 10000)).toBe(0);
  });

  it('are not fetched until there is something to see, and then once each', async () => {
    vi.resetModules();
    vi.stubGlobal('window', { addEventListener() {} });
    const fetched = vi.fn(async () => ({ ok: false }));
    vi.stubGlobal('fetch', fetched);
    const { fetchSounds, soundsLoaded } = await import('../src/sound.js');
    expect(fetched).not.toHaveBeenCalled();
    fetchSounds();
    fetchSounds();
    expect(fetched).toHaveBeenCalledTimes(13);
    await soundsLoaded();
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
        resume: async () => {}, decodeAudioData: async () => ({ sampleRate: 100, getChannelData: () => new Float32Array(5) }),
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
