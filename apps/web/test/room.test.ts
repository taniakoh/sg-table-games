import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Games } from '../src/Games.js';
import { nextRoom } from '../src/room.js';

// They read their setting from the browser.
vi.mock('../src/Settings.js', () => ({ Settings: () => null }));

const standing = { you: null, playing: false }, seated = { you: 2, playing: false } as const;

describe('who sees every game', () => {
  it('is whoever arrives with no seat and no game on, until they pick one', () => {
    expect(nextRoom('games', standing, true)).toBe('games');
    expect(nextRoom('lobby', standing, true)).toBe('lobby');
  });
  it('is not someone who comes back to their seat', () => {
    expect(nextRoom('games', seated, true)).toBe('lobby');
  });
  it('is not someone who is here while a game is on, nor after it ends', () => {
    const during = nextRoom('games', { you: null, playing: true }, true);
    expect(during).toBe('lobby');
    expect(nextRoom(during, standing, true)).toBe('lobby');
    expect(nextRoom('games', { you: 2, playing: true }, true)).toBe('lobby');
  });
});

describe('going back to every game', () => {
  it('waits in the lobby until the seat is given up', () => {
    expect(nextRoom('leaving', seated, true)).toBe('leaving');
    expect(nextRoom('leaving', standing, true)).toBe('games');
  });
  it('is called off if a game starts or the connection drops first', () => {
    expect(nextRoom('leaving', { you: 2, playing: true }, true)).toBe('lobby');
    expect(nextRoom('leaving', { you: null, playing: true }, true)).toBe('lobby');
    expect(nextRoom('leaving', seated, false)).toBe('lobby');
  });
});

it('opens only mahjong, and says in words that the others are coming soon', () => {
  const html = renderToStaticMarkup(createElement(Games, { openMahjong: () => {} }));
  const buttons = html.match(/<button.*?<\/button>/g)!;
  const read = buttons.map((b) => b.replace(/<svg.*<\/svg>/, '').replace(/<[^>]*>/g, '').trim());
  expect(read).toEqual(['Mahjong 麻将', 'Chui Niu 吹牛 Coming soon', 'Dai Di 大弟 Coming soon']);
  expect(buttons.map((b) => b.includes('aria-disabled="true"'))).toEqual([false, true, true]);
});
