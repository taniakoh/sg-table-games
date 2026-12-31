import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { Snapshot } from '@sg-table-games/server/messages';
import { DEFAULT_RULES } from '@sg-table-games/mahjong';
import { CodeTiles, codeIn } from '../src/CodeTiles.js';
import { Door } from '../src/Door.js';
import { Lobby } from '../src/Lobby.js';

// Its switches cannot be drawn outside a browser.
vi.mock('../src/Settings.js', () => ({ Settings: () => null }));
vi.stubGlobal('sessionStorage', { getItem: (key: string) => (key === 'name' ? 'Mei' : null), setItem: () => {} });

describe('the opening screen', () => {
  const door = (linked: string | null, refused: string | null = null) => renderToStaticMarkup(createElement(Door, { linked, refused, enter: () => {} }));
  it('offers a new table or a friend’s, with your name filled in', () => {
    const page = door(null);
    for (const words of ['value="Mei"', 'New table', 'Join table']) expect(page).toContain(words);
  });
  it('offers only the table whose link you opened', () => {
    expect(door('web-x')).toContain('Join table');
    expect(door('web-x')).not.toContain('New table');
  });
  it('says why you were turned away, and offers a new table', () => {
    for (const linked of ['web-x', null]) {
      expect(door(linked, 'This table is full.')).toContain('This table is full.');
      expect(door(linked, 'This table is full.')).toContain('New table');
    }
  });
});

describe('typing a code', () => {
  it('keeps the code, however it is typed or pasted', () => {
    for (const typed of ['k7m4px', 'k7m-4px', ' k7m 4px ', 'k7m4px99', 'Play mahjong with me! Table code: k7m-4px https://x/?table=web-abc-def']) expect(codeIn(typed), typed).toBe('k7m4px');
    expect(codeIn('k7')).toBe('k7');
    expect(codeIn('k7m-')).toBe('k7m');
    expect(codeIn('--')).toBe('');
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
  const free = { name: null, avatar: null, bot: false, connected: false, ready: false, agreed: false, away: false, next: null, left: null, host: false };
  const lobby = (code: string | null) => renderToStaticMarkup(createElement(Lobby, {
    title: 'Kopi O', lobby: () => {}, toGames: () => {},
    table: {
      you: null, me: { name: 'Mei', avatar: null }, seats: [free, free, free, free], host: null, youHost: false, waitingFor: null, playing: false,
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
