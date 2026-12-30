import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Meld } from '@sg-table-games/mahjong';
import { Sets } from '../src/Sets.js';
import { placeZoom, type Box } from '../src/Zoom.js';

const screen = { width: 844, height: 390 };
const size = { width: 60, height: 78 };
const tile = (x: number, y: number): Box => ({ x, y, width: 24, height: 31 });
const apart = (a: Box, b: Box) => a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;

describe('the large version of a tile', () => {
  it('goes above the tile, in line with it', () => {
    expect(placeZoom(tile(400, 200), size, screen, [])).toEqual({ x: 382, y: 114 });
  });

  it('stays on screen and off the tile, wherever the tile lies', () => {
    for (let x = 0; x <= screen.width - 24; x += 20) {
      for (let y = 0; y <= screen.height - 31; y += 13) {
        const box = { ...placeZoom(tile(x, y), size, screen, []), ...size };
        expect(apart(box, tile(x, y))).toBe(true);
        expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= screen.width && box.y + box.height <= screen.height).toBe(true);
      }
    }
  });

  it('keeps off your hand and the plate', () => {
    const hand = { x: 0, y: 320, width: 844, height: 70 };
    const plate = { x: 340, y: 130, width: 160, height: 60 };
    const box = { ...placeZoom(tile(400, 200), size, screen, [hand, plate]), ...size };
    expect(apart(box, hand) && apart(box, plate) && apart(box, tile(400, 200))).toBe(true);
  });
});

describe('which tiles get larger', () => {
  const show = (melds: unknown[], zoom: boolean) => renderToStaticMarkup(createElement(Sets, { melds: melds as Meld[], zoom }));
  const pong = { type: 'pong', concealed: false, tiles: [0, 1, 2] };

  it('is the shown ones on the table, which then have no browser label but keep their name', () => {
    const html = show([pong], true);
    expect(html.match(/data-zoom/g)).toHaveLength(3);
    expect(html).not.toContain('title=');
    expect(html).toContain('aria-label="1 circle"');
  });

  it('is never a hidden tile, or one in the results', () => {
    expect(show([{ type: 'kong', concealed: true, tiles: [] }], true)).not.toContain('data-zoom');
    expect(show([pong], false)).not.toContain('data-zoom');
  });
});
