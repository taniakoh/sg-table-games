import { afterEach, describe, expect, it, vi } from 'vitest';
import { fillOnTap, fillScreen, giveScreenBack, leftOver } from '../src/phone.js';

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
  // What it remembers would carry over to the next test. This runs before the page is taken away.
  afterEach(giveScreenBack);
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
  it('gives the screen back, even if it filled only after they were turned away', async () => {
    for (const late of [false, true]) {
      const page = { fullscreenEnabled: true, fullscreenElement: null as object | null, exitFullscreen: vi.fn(async () => { page.fullscreenElement = null; }), documentElement: { requestFullscreen: async () => { await opens; page.fullscreenElement = {}; } } };
      let open = () => {};
      const opens = new Promise<void>((done) => { open = done; });
      const { lock } = device({});
      vi.stubGlobal('document', page);
      const filled = fillScreen();
      if (late) giveScreenBack();
      open();
      await filled;
      if (!late) giveScreenBack();
      expect(page.exitFullscreen).toHaveBeenCalledTimes(1);
      expect(page.fullscreenElement).toBeNull();
      expect(lock).toHaveBeenCalledTimes(late ? 0 : 1);
    }
  });
  it('fills the screen again at the first tap after a reload, but not for someone who left it', async () => {
    const { requestFullscreen } = device({});
    const page = Object.assign(new EventTarget(), document);
    vi.stubGlobal('document', page);
    fillOnTap();
    page.dispatchEvent(new Event('click'));
    page.dispatchEvent(new Event('click'));
    expect(requestFullscreen).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(fillOnTap()).toBeUndefined());
  });
  it('tries again at the next tap if the table took too long to make', async () => {
    const { lock } = device({});
    let late = true;
    const requestFullscreen = vi.fn(async () => { if (late) throw new TypeError('no recent tap'); });
    const page = Object.assign(new EventTarget(), document, { documentElement: { requestFullscreen } });
    vi.stubGlobal('document', page);
    const first = fillScreen();
    // The table is on the screen before the browser has answered.
    fillOnTap();
    await first;
    expect(lock).not.toHaveBeenCalled();
    late = false;
    page.dispatchEvent(new Event('click'));
    await vi.waitFor(() => expect(lock).toHaveBeenCalledTimes(1));
    expect(requestFullscreen).toHaveBeenCalledTimes(2);
  });
  it('does not fill it again at a tap if the first try worked and they have left full screen since', async () => {
    const { requestFullscreen } = device({});
    const page = Object.assign(new EventTarget(), document);
    vi.stubGlobal('document', page);
    const first = fillScreen();
    fillOnTap();
    await first;
    page.dispatchEvent(new Event('click'));
    expect(requestFullscreen).toHaveBeenCalledTimes(1);
  });
  it('stops waiting for a tap once they leave the table', () => {
    const { requestFullscreen } = device({});
    const page = Object.assign(new EventTarget(), document);
    vi.stubGlobal('document', page);
    fillOnTap()!();
    page.dispatchEvent(new Event('click'));
    expect(requestFullscreen).not.toHaveBeenCalled();
  });
});
