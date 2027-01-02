// Renders Radio Cha-Cha and encodes it for the game. Needs Windows, whose own AAC encoder it uses.
// Run: sh docs/music/samples.sh once, then node docs/music/export.mjs. A folder of recordings from elsewhere can be given after it.
// If the piece changes length, change LOOP_LENGTH in apps/web/src/music.ts to the number of samples this prints.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderSong, SR } from './band.mjs';
import { encode } from './encode.mjs';

const PAD = SR / 2, samples = process.argv[2] ?? fileURLToPath(new URL('samples', import.meta.url));
const [l, r] = renderSong(samples), n = l.length, total = n + PAD * 2;

const wav = Buffer.alloc(44 + total * 2);
wav.write('RIFF', 0); wav.writeUInt32LE(36 + total * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
wav.write('data', 36); wav.writeUInt32LE(total * 2, 40);
for (let i = 0; i < total; i++) {
  // Half a second of the loop is repeated at each end, for the padding an encoder adds
  const k = (i - PAD + n) % n;
  // One channel, because in stereo it takes 40 MB of a phone's memory
  wav.writeInt16LE(Math.round((l[k] + r[k]) / 2 * 32767), 44 + i * 2);
}

const dir = mkdtempSync(join(tmpdir(), 'music-'));
try {
  writeFileSync(join(dir, 'in.wav'), wav);
  encode(join(dir, 'in.wav'), fileURLToPath(new URL('../../apps/web/src/music/radio-cha-cha.m4a', import.meta.url)), 64000);
} finally { rmSync(dir, { recursive: true, force: true }); }
console.log(`LOOP_LENGTH is ${n} samples`);
