import { afterEach, describe, expect, it, vi } from 'vitest';
import { buzzFor } from '../src/haptics.js';

describe('what buzzes', () => {
  it('buzzes for calls, your turn and a tile you can claim, but not for discards or a drawn hand', () => {
    for (const cue of ['chi', 'pong', 'gang', 'hu', 'turn', 'choice'] as const) expect(buzzFor([cue])).toBe(cue);
    expect(buzzFor([])).toBeNull();
    expect(buzzFor(['discard'])).toBeNull();
    expect(buzzFor(['draw'])).toBeNull();
  });

  it('keeps what you have to act on when two things happen at once', () => {
    expect(buzzFor(['discard', 'choice'])).toBe('choice');
    expect(buzzFor(['gang', 'choice'])).toBe('choice');
    expect(buzzFor(['discard', 'turn'])).toBe('turn');
  });
});

describe('vibrating', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

  /** The real thing on a pretend phone */
  async function phone({ coarse = true, vibrate = vi.fn(() => true) as unknown, saved = {} as Record<string, string> } = {}) {
    vi.resetModules();
    vi.stubGlobal('navigator', { vibrate });
    vi.stubGlobal('matchMedia', () => ({ matches: coarse }));
    vi.stubGlobal('localStorage', { getItem: (k: string) => saved[k] ?? null, setItem: (k: string, v: string) => { saved[k] = v; } });
    return { ...(await import('../src/haptics.js')), vibrate: vibrate as ReturnType<typeof vi.fn>, saved };
  }

  it('is lighter for picking a tile than for discarding it', async () => {
    const { buzz, vibrate } = await phone();
    buzz('pick');
    buzz('discard');
    const [[pick], [discard]] = vibrate.mock.calls;
    expect(pick[0]).toBeLessThan(discard[0]);
  });

  it('stays still when turned off, and remembers that', async () => {
    const { buzz, setHaptics, vibrate, saved } = await phone();
    setHaptics(false);
    // Stops one that is still going
    expect(vibrate.mock.calls).toEqual([[0]]);
    buzz('turn');
    expect(vibrate).toHaveBeenCalledTimes(1);

    const again = await phone({ saved });
    expect(again.hapticsOn()).toBe(false);
    again.buzz('turn');
    expect(again.vibrate).not.toHaveBeenCalled();
    again.setHaptics(true);
    expect(again.vibrate).toHaveBeenCalledTimes(1);
  });

  it('does nothing on iPhones and computers', async () => {
    const iphone = await phone({ vibrate: null });
    expect(iphone.canBuzz).toBe(false);
    expect(() => { iphone.buzz('turn'); iphone.setHaptics(false); }).not.toThrow();
    const computer = await phone({ coarse: false });
    expect(computer.canBuzz).toBe(false);
    computer.buzz('turn');
    expect(computer.vibrate).not.toHaveBeenCalled();
  });
});
