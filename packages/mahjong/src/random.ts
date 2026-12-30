import { TILE_COUNT, type Tile } from './tiles.js';
import type { Dice } from './types.js';

/** ChaCha20 block (RFC 8439). A cryptographic stream, so seen tiles cannot be used to predict the wall. */
export function chachaBlock(key: Uint32Array, counter: number, nonce: [number, number, number]): Uint32Array {
  const init = new Uint32Array([0x61707865, 0x3320646e, 0x79622d32, 0x6b206574, ...key, counter, ...nonce]);
  const s = init.slice();
  const q = (a: number, b: number, c: number, d: number) => {
    const rot = (x: number, n: number) => (x << n) | (x >>> (32 - n));
    s[a] += s[b]; s[d] = rot(s[d] ^ s[a], 16);
    s[c] += s[d]; s[b] = rot(s[b] ^ s[c], 12);
    s[a] += s[b]; s[d] = rot(s[d] ^ s[a], 8);
    s[c] += s[d]; s[b] = rot(s[b] ^ s[c], 7);
  };
  for (let i = 0; i < 10; i++) {
    q(0, 4, 8, 12); q(1, 5, 9, 13); q(2, 6, 10, 14); q(3, 7, 11, 15);
    q(0, 5, 10, 15); q(1, 6, 11, 12); q(2, 7, 8, 13); q(3, 4, 9, 14);
  }
  for (let i = 0; i < 16; i++) s[i] += init[i];
  return s;
}

export function parseSeed(seed: string): Uint32Array {
  if (!/^[0-9a-f]{64}$/i.test(seed)) throw new Error('Seed must be 64 hex characters (32 bytes)');
  const key = new Uint32Array(8);
  for (let i = 0; i < 8; i++) key[i] = parseInt(seed.slice(i * 8, i * 8 + 8), 16);
  return key;
}

/** Secure seed for a real game. Keep it on the server. */
export function newSeed(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Fair whole numbers below n. Each nonce is a separate stream, so using one never changes or reveals another. */
function picker(seed: string, nonce: [number, number, number]): (n: number) => number {
  const key = parseSeed(seed);
  let counter = 0;
  let block = new Uint32Array(0);
  let used = 0;
  const next = () => {
    if (used >= block.length) {
      block = chachaBlock(key, counter++, nonce) as Uint32Array<ArrayBuffer>;
      used = 0;
    }
    return block[used++];
  };
  return (n) => {
    const max = Math.floor(0x100000000 / n) * n;
    let x = next();
    while (x >= max) x = next();
    return x % n;
  };
}

/** The same seed always gives the same two dice. */
export function rollDice(seed: string): Dice {
  const below = picker(seed, [0, 1, 0]);
  return [below(6) + 1, below(6) + 1];
}

/** The same seed and hand number always give the same wall. */
export function shuffledWall(seed: string, handNumber: number): Tile[] {
  const below = picker(seed, [handNumber, 0, 0]);
  const wall = Array.from({ length: TILE_COUNT }, (_, i) => i);
  for (let i = wall.length - 1; i > 0; i--) {
    const j = below(i + 1);
    [wall[i], wall[j]] = [wall[j], wall[i]];
  }
  return wall;
}
