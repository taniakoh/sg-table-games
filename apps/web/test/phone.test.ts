import { afterEach, describe, expect, it, vi } from 'vitest';
import { pictureTags } from '../preview.js';
import { fillScreen, leftOver } from '../src/phone.js';

afterEach(() => vi.unstubAllGlobals());

describe('the keyboard', () => {
  it('leaves only what is above it', () => {
    expect(leftOver({ height: 130, offsetTop: 20, scale: 1 }, 340)).toEqual({ height: 130, top: 20 });
  });
  it('is not mistaken for a browser bar or zooming in', () => {
    expect(leftOver({ height: 340, offsetTop: 0, scale: 1 }, 340)).toBeNull();
    expect(leftOver({ height: 290, offsetTop: 0, scale: 1 }, 340)).toBeNull();
    expect(leftOver({ height: 170, offsetTop: 90, scale: 2 }, 340)).toBeNull();
  });
});

describe('filling the screen', () => {
  const device = ({ touch = true, small = 390, allowed = true, refuses = false }) => {
    const requestFullscreen = vi.fn(async () => { if (refuses) throw new TypeError('no'); });
    const lock = vi.fn(async (_: string) => {});
    vi.stubGlobal('matchMedia', () => ({ matches: touch }));
    vi.stubGlobal('screen', { width: small, height: 844, orientation: { lock } });
    vi.stubGlobal('document', { fullscreenEnabled: allowed, fullscreenElement: null, documentElement: { requestFullscreen } });
    return { requestFullscreen, lock };
  };
  it('turns a phone sideways', async () => {
    const { lock } = device({});
    await fillScreen();
    expect(lock).toHaveBeenCalledWith('landscape');
  });
  it('leaves computers, tablets and iPhones alone', async () => {
    for (const other of [{ touch: false }, { small: 800 }, { allowed: false }]) {
      const { requestFullscreen } = device(other);
      await fillScreen();
      expect(requestFullscreen).not.toHaveBeenCalled();
    }
  });
  it('carries on if the phone refuses', async () => {
    device({ refuses: true });
    await expect(fillScreen()).resolves.toBeUndefined();
  });
});

describe('the picture in a link', () => {
  it('has its whole address', () => {
    expect(pictureTags('https://game.test')).toContainEqual(expect.objectContaining({ attrs: { property: 'og:image', content: 'https://game.test/preview.jpg' } }));
  });
  it('is left out without a site, and never given an insecure address', () => {
    expect(pictureTags(undefined)).toEqual([]);
    expect(pictureTags('')).toEqual([]);
    expect(() => pictureTags('http://game.test')).toThrow('https');
  });
});
