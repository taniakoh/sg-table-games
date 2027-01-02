import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { Snapshot } from '@sg-table-games/server/messages';
import { DEFAULT_RULES } from '@sg-table-games/mahjong';
import { CodeTiles, codeAfter, codeIn } from '../src/CodeTiles.js';
import { Door } from '../src/Door.js';
import { Lobby } from '../src/Lobby.js';

// Its switches cannot be drawn outside a browser.
vi.mock('../src/Settings.js', () => ({ Settings: () => null }));
let touch = false;
vi.stubGlobal('matchMedia', () => ({ matches: touch }));
vi.stubGlobal('sessionStorage', { getItem: (key: string) => (key === 'name' ? 'Mei' : null), setItem: () => {} });

describe('the opening screen', () => {
  const door = (linked: string | null, refused: string | null = null) => renderToStaticMarkup(createElement(Door, { linked, refused, enter: () => {} }));
  it('offers a new table or a friend’s, with your name filled in', () => {
    const page = door(null);
    for (const words of ['value="Mei"', 'New Table', 'Join Table']) expect(page).toContain(words);
  });
  it('starts in the name box, but not on a touch screen, where the keyboard would cover the page', () => {
    for (const linked of ['web-x', null]) {
      touch = false;
      expect(door(linked)).toContain('autofocus');
      touch = true;
      expect(door(linked)).not.toContain('autofocus');
    }
    touch = false;
  });
  it('offers only the table whose link you opened', () => {
    expect(door('web-x')).toContain('Join Table');
    expect(door('web-x')).not.toContain('New Table');
  });
  it('leads to the privacy policy and the terms', () => {
    for (const linked of ['web-x', null]) for (const page of ['/privacy', '/terms']) expect(door(linked)).toContain(`href="${page}"`);
  });
  it('says why you were turned away, and offers a new table', () => {
    for (const linked of ['web-x', null]) {
      expect(door(linked, 'This table is full.')).toContain('This table is full.');
      expect(door(linked, 'This table is full.')).toContain('New Table');
    }
  });
});

describe('typing a code', () => {
  it('keeps the code, however it is typed or pasted', () => {
    for (const typed of ['k7m4px', 'k7m-4px', ' k7m 4px ', 'k7m4px99', 'Come play mahjong lah! 🀄\nTable code: k7m-4px\n https://x/?table=web-abc-def']) expect(codeIn(typed), typed).toBe('k7m4px');
    expect(codeIn('k7')).toBe('k7');
    expect(codeIn('k7m-')).toBe('k7m');
    expect(codeIn('--')).toBe('');
  });
  it('puts a pasted code in place of a wrong one', () => {
    for (const pasted of ['k7m4px', 'K7M-4PX', ' k7m 4px\n', 'Come play mahjong lah! 🀄\nTable code: K7M-4PX\n https://x/?table=web-abc-def']) {
      for (const before of ['', 'b', 'bcdfgh']) expect(codeAfter(before, before + pasted).toUpperCase(), before + pasted).toBe('K7M4PX');
    }
  });
  it('still takes one letter at a time, and half a code', () => {
    expect(codeAfter('k7', 'k7m')).toBe('k7m');
    expect(codeAfter('k7m', 'k7m4px')).toBe('k7m4px');
    expect(codeAfter('k7m', 'k7')).toBe('k7');
    expect(codeAfter('k7m4px', 'k7m4pxb')).toBe('k7m4px');
  });
  it('turns up a tile for each letter and points at the next', () => {
    const tiles = (code: string) => renderToStaticMarkup(createElement(CodeTiles, { ref: null, code, wrong: false, change: () => {} }));
    expect(tiles('k7').match(/class="up"/g)).toHaveLength(2);
    expect(tiles('k7').match(/class="next"/g)).toHaveLength(1);
    expect(tiles('k7m4px').match(/class="up"/g)).toHaveLength(6);
    expect(tiles('k7m4px')).not.toContain('class="next"');
  });
});

describe('the code in the lobby', () => {
  const free = { name: null, avatar: null, bot: false, connected: false, ready: false, agreed: false, choice: null, away: false, next: null, left: null, host: false };
  const lobby = (code: string | null) => renderToStaticMarkup(createElement(Lobby, {
    title: 'Kopi O', lobby: () => {}, toGames: () => {},
    table: {
      you: null, me: { name: 'Mei', avatar: null }, seats: [free, free, free, free], host: null, youHost: false, youStart: false, waitingFor: null, playing: false,
      progress: null, playedForYou: false, settings: { rules: DEFAULT_RULES, turn: 20_000, claim: 15_000, bots: 'normal' }, code,
    } satisfies Snapshot['table'],
  }));
  it('is shown in two halves and read out one character at a time', () => {
    const page = lobby('K7M4PX');
    expect(page).toContain('<span aria-hidden="true">K7M-4PX</span>');
    expect(page).toContain('K 7 M 4 P X');
    expect(page).toContain('aria-label="Leave this table"');
  });
  it('is not there at a Discord table', () => {
    const page = lobby(null);
    expect(page).toContain('<h1>Kopi O</h1>');
    expect(page).not.toContain('Table code');
    expect(page).toContain('aria-label="Go back to all games"');
  });
});
