import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ID = 'web-AAAAAAAAAAAAAAAAAAAAAA';
let link: typeof import('../src/link.js');
/** Like a new tab, which remembers nothing itself */
const open = async () => { vi.resetModules(); link = await import('../src/link.js'); };
function storage(blocked = false) {
  const kept = new Map<string, string>();
  const no = () => { throw new Error('blocked'); };
  return blocked ? { getItem: no, setItem: no } : { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
}
const at = (search: string) => vi.stubGlobal('location', { origin: 'https://game.test', search });

beforeEach(async () => {
  vi.stubGlobal('sessionStorage', storage());
  vi.stubGlobal('localStorage', storage());
  at(`?table=${ID}`);
  await open();
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it('is off in a published build unless it is switched on', async () => {
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_LINKS', '');
  await open();
  expect(link.linksOn).toBe(false);
  vi.stubEnv('VITE_LINKS', 'on');
  await open();
  expect(link.linksOn).toBe(true);
});

it('knows a link to a table from any other address', () => {
  expect(link.linkedTable()).toBe(ID);
  for (const search of ['', '?table=', '?table=main', '?web-x']) {
    at(search);
    expect(link.linkedTable()).toBeNull();
  }
});

it('opens a link that a chat app added something to, and knows when part of one is missing', () => {
  for (const extra of ['', '.', ')', ').', '%0A', '%20see%20you', '*', '_']) {
    at(`?table=${ID}${extra}`);
    expect(link.linkedTable(), extra).toBe(ID);
    expect(link.linkDamaged(), extra).toBe(false);
  }
  for (const id of ['w', 'we', 'web-', ID.slice(0, -1), `${ID.slice(0, 9)}.${ID.slice(10)}`, 'x' + ID]) {
    at(`?table=${id}`);
    expect(link.linkedTable(), id).toBeNull();
    expect(link.linkDamaged(), id).toBe(true);
  }
  for (const search of ['', '?table=', '?fbclid=x']) {
    at(search);
    expect(link.linkDamaged(), search).toBe(false);
  }
});

describe('who you are', () => {
  it('is the same person in a new tab, but not in development', async () => {
    vi.stubEnv('DEV', false);
    await open();
    const token = link.myToken();
    link.keepName('Mei');
    link.keepJoined(ID);
    vi.stubGlobal('sessionStorage', storage());
    await open();
    expect(link.myToken()).toBe(token);
    expect(link.myName()).toBe('Mei');
    // Only the tab that joined goes straight back in.
    expect(link.joinedTable()).toBeNull();

    vi.stubEnv('DEV', true);
    await open();
    expect(link.myToken()).not.toBe(token);
  });

  it('lasts as long as the tab if the browser keeps nothing', async () => {
    vi.stubGlobal('sessionStorage', storage(true));
    await open();
    const token = link.myToken();
    link.keepName('Mei');
    link.keepJoined(ID);
    expect([link.myToken(), link.myName(), link.joinedTable()]).toEqual([token, 'Mei', ID]);
    link.keepJoined(null);
    expect(link.joinedTable()).toBeNull();
  });
});

describe('asking the server for a table', () => {
  const answers = (status: number, body: unknown = {}) => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })));
  it('says what went wrong in plain words', async () => {
    answers(200, { id: ID, code: 'K7M4PX' });
    expect(await link.newTable()).toEqual({ id: ID });
    answers(404);
    expect(await link.findTable('K7M4PX')).toEqual({ problem: link.NO_CODE });
    answers(429);
    expect(await link.findTable('K7M4PX')).toEqual({ problem: 'Too many tries. Wait a minute.' });
    answers(503);
    expect(await link.newTable()).toEqual({ problem: 'Could not reach the game. Try again.' });
    vi.stubGlobal('fetch', async () => { throw new TypeError('offline'); });
    expect(await link.newTable()).toEqual({ problem: 'Could not reach the game. Try again.' });
  });
});

describe('sending the link', () => {
  const words = 'Come play mahjong lah! 🀄\nTable code: K7M-4PX\n', url = `https://game.test/?table=${ID}`;
  const fails = (name: string) => async () => { throw new DOMException('', name); };
  const device = (touch: boolean, navigator: object) => {
    vi.stubGlobal('matchMedia', () => ({ matches: touch }));
    vi.stubGlobal('navigator', navigator);
  };
  it('copies the link alone', async () => {
    const writeText = vi.fn(async (_: string) => {});
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    expect(await link.copyLink()).toBe('Link copied!');
    expect(writeText.mock.calls).toEqual([[url]]);
    vi.stubGlobal('navigator', {});
    expect(await link.copyLink()).toBe('Could not copy');
  });
  it('shares the link and code but never the token', async () => {
    const token = link.myToken();
    const share = vi.fn(async (_: object) => {}), writeText = vi.fn(async (_: string) => {});
    device(true, { share, clipboard: { writeText } });
    expect(await link.shareLink('K7M4PX')).toBeNull();
    expect(share).toHaveBeenCalledWith({ text: words, url });
    expect(writeText).not.toHaveBeenCalled();
    expect(JSON.stringify(share.mock.calls)).not.toContain(token);
  });
  it('says nothing if they close the share menu, and says so if it will not open, without trying to copy', async () => {
    // The failed share has used up the press, so a browser may never answer this.
    const writeText = vi.fn(() => new Promise<void>(() => {})), clipboard = { writeText };
    device(true, { share: fails('AbortError'), clipboard });
    expect(await link.shareLink('K7M4PX')).toBeNull();
    device(true, { share: fails('NotAllowedError'), clipboard });
    expect(await link.shareLink('K7M4PX')).toBe('Could not share');
    expect(writeText).not.toHaveBeenCalled();
  });
  it('opens the share menu on a computer too, and has copied the invite first in case the menu is refused', async () => {
    const done: string[] = [];
    const clipboard = { writeText: async (text: string) => { done.push(text); } };
    device(false, { share: async () => { done.push('menu'); }, clipboard });
    expect(await link.shareLink('K7M4PX')).toBeNull();
    expect(done).toEqual([words + url, 'menu']);
    device(false, { share: fails('AbortError'), clipboard });
    expect(await link.shareLink('K7M4PX')).toBeNull();
    device(false, { share: fails('NotAllowedError'), clipboard });
    expect(await link.shareLink('K7M4PX')).toBe('Invite copied!');
  });
  it('copies the whole invite where the browser has no share menu', async () => {
    const token = link.myToken();
    const writeText = vi.fn(async (_: string) => {});
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    expect(await link.shareLink('K7M4PX')).toBe('Invite copied!');
    expect(writeText.mock.calls).toEqual([[words + url]]);
    expect(words + url).not.toContain(token);
    vi.stubGlobal('navigator', {});
    expect(await link.shareLink('K7M4PX')).toBe('Could not copy');
  });
});
