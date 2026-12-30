/*
 * Draws the floor, the marble and wood of the table and the paint on the signs, and writes them to apps/web/src. Run it from the repo root:
 *
 *   node docs/textures/textures.mjs
 *
 * Everything is flat shapes, with no filters or photos, so a phone draws each picture once and keeps it. The same seeds
 * always give the same pictures.
 */
import { writeFileSync } from 'node:fs';

/** Repeatable random numbers from 0 to 1. */
function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const n = (x) => String(Math.round(x * 10) / 10);
const between = (r, a, b) => a + r() * (b - a);
const write = (name, svg) => {
  writeFileSync(new URL(`../../apps/web/src/${name}.svg`, import.meta.url), svg);
  console.log(name, svg.length);
};

/** An uneven stone chip with 3 to 5 corners. */
function chip(r, x, y, size) {
  const corners = 3 + Math.floor(r() * 3), turn = r() * 7;
  const at = Array.from({ length: corners }, (_, i) => {
    const a = turn + ((i + r() * 0.5) / corners) * Math.PI * 2, d = size * between(r, 0.6, 1);
    return [x + Math.cos(a) * d, y + Math.sin(a) * d];
  });
  return `M${at.map(([a, b]) => `${n(a)} ${n(b)}`).join('L')}z`;
}

/** A soft-cornered patch, for wear and clouding. */
function patch(r, x, y, w, h, lean = 0) {
  const at = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * Math.PI * 2, d = between(r, 0.6, 1.1), px = Math.cos(a) * w * d, py = Math.sin(a) * h * d;
    return [x + px * Math.cos(lean) - py * Math.sin(lean), y + px * Math.sin(lean) + py * Math.cos(lean)];
  });
  const mid = (a, b) => `${n((a[0] + b[0]) / 2)} ${n((a[1] + b[1]) / 2)}`;
  return `M${mid(at[8], at[0])}${at.map((p, i) => `Q${n(p[0])} ${n(p[1])} ${mid(p, at[(i + 1) % 9])}`).join('')}z`;
}

/* Cement tiles, five each way, with chips of stone in them. Nothing crosses the edge except the diamonds, so it repeats. */
function floor() {
  const r = random(11), T = 72, S = T * 5;
  const shades = ['#29594d', '#2c6153', '#2e6556', '#2f6758', '#316a5b', '#376f60'];
  let tiles = '', edges = '', shade = '', worn = '', cracks = '', diamonds = '';
  const chips = { '#8fb5a0': '', '#123a32': '', '#d9cda6': '', '#5c9480': '' };
  const colours = Object.keys(chips);
  for (let row = 0; row < 5; row++) for (let col = 0; col < 5; col++) {
    const x = col * T + 1, y = row * T + 1;
    tiles += `<path d="M${x} ${y}h70v70h-70z" fill="${shades[Math.floor(r() * shades.length)]}"/>`;
    edges += `M${x + 0.75} ${y + 69}V${y + 0.75}H${x + 69}`;
    shade += `M${x + 1} ${y + 69.25}H${x + 69.25}V${y + 1}`;
    for (let i = 0; i < 2; i++) worn += patch(r, x + between(r, 24, 46), y + between(r, 24, 46), between(r, 9, 19), between(r, 6, 15), r() * 3);
    for (let i = 0; i < 34; i++) {
      const size = r() < 0.16 ? between(r, 1.8, 2.8) : between(r, 0.6, 1.5);
      const pick = r();
      chips[colours[pick < 0.32 ? 0 : pick < 0.68 ? 1 : pick < 0.78 ? 2 : 3]] += chip(r, x + between(r, 4, 66), y + between(r, 4, 66), size);
    }
  }
  for (const [x, y, dx, dy] of [[86, 160, 1, 1], [289, 40, -1, 1], [200, 330, 1, -1]]) {
    let px = x, py = y;
    cracks += `M${px} ${py}`;
    for (let i = 0; i < 5; i++) cracks += `L${n((px += dx * between(r, 2, 10)))} ${n((py += dy * between(r, 2, 9)))}`;
  }
  for (let row = 0; row <= 5; row++) for (let col = 0; col <= 5; col++) diamonds += `M${col * T} ${row * T - 11}l11 11l-11 11l-11-11z`;
  write('floor', `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><rect width="${S}" height="${S}" fill="#1a4038"/>${tiles}`
    + `<path d="${worn}" fill="#7fae98" fill-opacity=".07"/>`
    + Object.entries(chips).map(([fill, d]) => `<path d="${d}" fill="${fill}" fill-opacity=".6"/>`).join('')
    + `<path d="${edges}" fill="none" stroke="#fff" stroke-opacity=".13" stroke-width="1.5"/><path d="${shade}" fill="none" stroke="#06201b" stroke-opacity=".3" stroke-width="1.5"/>`
    + `<path d="${cracks}" fill="none" stroke="#12332c" stroke-opacity=".8" stroke-width="1.1"/>`
    + `<path d="${diamonds}" fill="#c4ad78" stroke="#1d463e" stroke-width="1.5"/></svg>`);
}

/* Grey clouding, and short faint veins scattered evenly over it, each going its own way. */
function marble() {
  const r = random(5), W = 1200, H = 700;
  let dark = '', light = '';
  for (let i = 0; i < 60; i++) dark += `<path d="${patch(r, r() * W, r() * H, between(r, 60, 230), between(r, 10, 55), between(r, -0.75, -0.4))}"/>`;
  for (let i = 0; i < 45; i++) light += `<path d="${patch(r, r() * W, r() * H, between(r, 50, 200), between(r, 10, 50), between(r, -0.75, -0.4))}"/>`;
  const veins = [];
  const vein = (x, y, length, width, forks, lean) => {
    let d = `M${n(x)} ${n(y)}`, angle = lean;
    for (let done = 0; done < length;) {
      const step = between(r, 9, 24);
      angle += between(r, -0.16, 0.16);
      const a = angle + between(r, -0.4, 0.4);
      x += Math.cos(a) * step; y += Math.sin(a) * step; done += step;
      d += `L${n(x)} ${n(y)}`;
      if (forks && r() < 0.12) vein(x, y, length * between(r, 0.2, 0.45), width * 0.6, forks - 1, angle + (r() < 0.5 ? -1 : 1) * between(r, 0.4, 0.9));
    }
    veins.push([d, width]);
  };
  // One in most squares of a grid, so that they neither bunch up nor line up
  for (let row = 0; row < 5; row++) for (let col = 0; col < 8; col++) {
    if (r() < 0.25) continue;
    vein((col + r()) * (W / 8) - 40, (row + r()) * (H / 5) + 30, between(r, 50, 210), between(r, 0.7, 1.7), 1, between(r, -1.5, 0.5));
  }
  write('marble', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><rect width="${W}" height="${H}" fill="#bfb6a4"/>`
    + `<g fill="#8f8674" fill-opacity=".07">${dark}</g><g fill="#efe8d8" fill-opacity=".07">${light}</g>`
    + `<g fill="none" stroke="#6f6655" stroke-linejoin="round" stroke-linecap="round">${veins.map(([d, w]) => `<path d="${d}" stroke-width="${n(w)}" stroke-opacity="${(0.07 + w * 0.08).toFixed(2)}"/>`).join('')}</g></svg>`);
}

/* Specks in the stone. A picture of its own, so that they stay the same size however big the table is. */
function specks() {
  const r = random(23), S = 260;
  let dark = '', light = '';
  for (let i = 0; i < 300; i++) dark += chip(r, between(r, 2, S - 2), between(r, 2, S - 2), r() < 0.08 ? between(r, 1.1, 1.7) : between(r, 0.4, 0.9));
  for (let i = 0; i < 220; i++) light += chip(r, between(r, 2, S - 2), between(r, 2, S - 2), between(r, 0.5, 1.2));
  write('specks', `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><path d="${dark}" fill="#4f4738" fill-opacity=".34"/><path d="${light}" fill="#fffaf0" fill-opacity=".42"/></svg>`);
}

/* Upright boards, each with its own shade and grain. Lines start and end at the same x, so it repeats both ways. */
function wood() {
  const r = random(8), W = 320, H = 80;
  let boards = '', dark = '', light = '';
  for (let x = 0; x < W;) {
    const w = Math.min(W - x, Math.round(between(r, 26, 44))), end = W - x - w < 20 ? W : x + w;
    boards += `<path d="M${x} 0H${end}V${H}H${x}z" fill="${['#8a5430', '#935b34', '#9a6238', '#a0683c'][Math.floor(r() * 4)]}"/>`;
    for (let g = x + 3; g < end - 2; g += between(r, 2, 5)) {
      const bend = between(r, -2.5, 2.5), line = `M${n(g)} 0C${n(g + bend)} 25 ${n(g - bend)} 55 ${n(g)} ${H}`;
      if (r() < 0.7) dark += line; else light += line;
    }
    boards += `<path d="M${end - 1} 0h1v${H}h-1z" fill="#4a2814"/>`;
    x = end;
  }
  write('wood', `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${boards}<path d="${dark}" fill="none" stroke="#4a2814" stroke-opacity=".42" stroke-width=".9"/><path d="${light}" fill="none" stroke="#d79a63" stroke-opacity=".4" stroke-width=".8"/></svg>`);
}

/* Strokes of a wide brush along a sign, faint enough to read through. */
function paint() {
  const r = random(31), W = 260, H = 96;
  let dark = '', light = '';
  for (let i = 0; i < 70; i++) {
    const length = between(r, 40, 190), x = between(r, 2, W - length - 2), y = between(r, 3, H - 3), thick = between(r, 0.5, 2.2), bend = between(r, -1.5, 1.5);
    const stroke = `M${n(x)} ${n(y)}Q${n(x + length / 2)} ${n(y + bend - thick)} ${n(x + length)} ${n(y)}Q${n(x + length / 2)} ${n(y + bend + thick)} ${n(x)} ${n(y)}z`;
    if (r() < 0.5) dark += stroke; else light += stroke;
  }
  write('paint', `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><path d="${dark}" fill="#020f0c" fill-opacity=".38"/><path d="${light}" fill="#8fc4ae" fill-opacity=".12"/></svg>`);
}

/* Where the paint has rubbed off the long edges of a sign. The chips run along the middle of a strip, and a sign hangs half of it over each edge. */
function worn() {
  const r = random(47), W = 210, H = 8;
  let chips = '';
  for (let x = 6; x < W - 8; x += between(r, 5, 26)) {
    const y = H / 2, w = between(r, 1.5, 6), up = between(r, 0.7, 2), down = between(r, 0.7, 2);
    chips += `M${n(x)} ${y}L${n(x + w * 0.4)} ${n(y - up)}L${n(x + w)} ${y}L${n(x + w * 0.6)} ${n(y + down)}z`;
  }
  write('worn', `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><path d="${chips}" fill="#9dbcab" fill-opacity=".5"/></svg>`);
}

floor();
marble();
specks();
wood();
paint();
worn();
