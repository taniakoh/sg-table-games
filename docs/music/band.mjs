/**
 * Radio Cha-Cha as the game plays it: an original tune, played from public domain (CC0) recordings of real instruments.
 * samples.sh fetches the recordings. renderSong() returns a stereo loop whose tails wrap to the start, so it repeats without a gap.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export const SR = 44100;
const BPM = 108, BEAT = 60 / BPM * SR, TAU = Math.PI * 2;
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (n) => {
  const [, letter, mark, octave] = /^([A-Ga-g])([#b]?)(\d)$/.exec(n);
  return STEP[letter.toUpperCase()] + (mark === '#' ? 1 : mark === 'b' ? -1 : 0) + (Number(octave) + 1) * 12;
};

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Instruments

/** Reads a WAV of 16 or 24 bits as two channels. */
function wav(path) {
  const d = readFileSync(path);
  let channels = 1, bytes = 2;
  for (let i = 12; i < d.length - 8;) {
    const id = d.toString('latin1', i, i + 4), size = d.readUInt32LE(i + 4), at = i + 8;
    if (id === 'fmt ') {
      channels = d.readUInt16LE(at + 2); bytes = d.readUInt16LE(at + 14) / 8;
      if (d.readUInt32LE(at + 4) !== SR) throw new Error(`${path} is not at ${SR} Hz`);
    }
    if (id === 'data') {
      const frame = channels * bytes, n = Math.floor(Math.min(size, d.length - at) / frame);
      const read = (k) => (bytes === 3 ? d.readIntLE(k, 3) / 8388608 : d.readInt16LE(k) / 32768);
      const out = [new Float32Array(n), new Float32Array(n)];
      for (let k = 0; k < n; k++) for (const c of [0, 1]) out[c][k] = read(at + k * frame + (channels > 1 ? c * bytes : 0));
      return out;
    }
    i = at + size + (size & 1);
  }
  throw new Error(`${path} has no sound`);
}

const rms = ([l, r], from, to) => {
  let sum = 0, n = 0;
  for (let i = Math.max(0, Math.floor(from)); i < Math.min(l.length, to); i++, n++) sum += l[i] * l[i] + r[i] * r[i];
  return Math.sqrt(sum / (2 * n || 1));
};

/** Where the sound starts, and its loudness, so that a level means the same for every instrument. */
function measure(clip, kind) {
  let peak = 0;
  for (const c of clip) for (const x of c) peak = Math.max(peak, Math.abs(x));
  const over = (level) => { let i = 0; while (i < clip[0].length && Math.max(Math.abs(clip[0][i]), Math.abs(clip[1][i])) < level) i++; return i; };
  if (kind === 'bow') {
    // A bowed or blown note swells in. Joining part way up the swell keeps it in time
    const full = rms(clip, SR, SR * 4);
    let i = 0;
    while (i < SR && rms(clip, i, i + 1024) < full * 0.4) i += 256;
    return { clip, start: i, gain: 1 / full };
  }
  const start = Math.max(0, over(peak * 0.04) - 60);
  return { clip, start, gain: kind === 'hit' ? 1 / peak : 1 / rms(clip, start, start + SR * 0.4) };
}

const VCSL = 'vcsl', VSCO = 'vsco';
/** Most packs name notes an octave low. `skip` leaves out notes that slide or start out of tune; `cents` tunes the ones that are only a little off. */
const BAND = {
  tranh: { dir: `${VCSL}/Chordophones/Zithers/Dan Tranh/Normal`, file: /^([A-G]#?\d)_f_1/, up: 12, skip: ['C#2', 'C#3', 'D#2', 'B2', 'G#2'], cents: { 'D#3': 19, B3: 8, B4: -10, 'D#4': 6, 'F#4': -6, 'F#2': 21 } },
  vibes: { dir: `${VCSL}/Idiophones/Struck Idiophones/Vibraphone/Soft Mallets`, file: /soft_([A-G]\d)_v2/, up: 12, skip: ['A2', 'F2'] },
  piano: { dir: `${VCSL}/Chordophones/Zithers/Upright Piano, Yamaha/Sustains`, file: /Sus_([CG]\d)_vl2/, up: 12, skip: ['C6', 'C0'] },
  guitar: { dir: 'guitar/Samples/acoustic', file: /^([a-g]b?\d)_vl2/, up: 0, cents: { c3: -7, gb4: 7 } },
  bass: { dir: `${VSCO}/Strings/Solo Contrabass/Pizz`, file: /Pizz_([A-G]#?\d)_v1/, up: 12, skip: ['E0', 'F#0', 'G0', 'B2', 'G#2'], cents: { A1: 17, 'C#2': -14, 'G#1': 8, 'A#0': 6, C1: 6 } },
  flute: { dir: `${VSCO}/Woodwinds/Flute/susvib`, file: /susvib_([A-G]\d)_v1_1/, up: 12, kind: 'bow' },
  violins: { dir: `${VSCO}/Strings/Violin Section/susVib`, file: /susVib_([A-G]#?\d)_v/, up: 12, kind: 'bow' },
  violas: { dir: `${VSCO}/Strings/Viola Section/susvib`, file: /susvib_([A-G]\d)_v/, up: 12, kind: 'bow' },
  cellos: { dir: `${VSCO}/Strings/Cello Section/susvib`, file: /susvib_([A-G]\d)_v/, up: 12, kind: 'bow' },
  open: { dir: `${VCSL}/Membranophones/Struck Membranophones/Conga`, file: /^(Conga)_HitN_v3/, kind: 'hit' },
  low: { dir: `${VCSL}/Membranophones/Struck Membranophones/Conga`, file: /^(Tumba)_HitN_v4/, kind: 'hit' },
  slap: { dir: `${VCSL}/Membranophones/Struck Membranophones/Conga`, file: /^(Quinto)_HitN_v3/, kind: 'hit' },
  heel: { dir: `${VCSL}/Membranophones/Struck Membranophones/Conga`, file: /^(Conga)_HitFM_v2/, kind: 'hit' },
  claves: { dir: `${VCSL}/Idiophones/Struck Idiophones/Claves`, file: /^(Claves1)_Hit_v3/, kind: 'hit' },
  block: { dir: `${VCSL}/Idiophones/Struck Idiophones/Woodblock`, file: /^(wood_click)_f_rr/, kind: 'hit' },
};

function load(root) {
  const band = {};
  for (const [name, { dir, file, up = 0, skip = [], cents = {}, kind = 'pluck' }] of Object.entries(BAND)) {
    const notes = [];
    for (const f of readdirSync(join(root, dir)).sort()) {
      const note = file.exec(f)?.[1];
      if (!note || skip.includes(note)) continue;
      notes.push({ ...measure(wav(join(root, dir, f)), kind), note: kind === 'hit' ? 0 : midi(note) + up + (cents[note] ?? 0) / 100 });
    }
    if (!notes.length) throw new Error(`No recordings for ${name} in ${dir}`);
    band[name] = { notes, kind, turn: 0 };
  }
  return band;
}

/** Where each player sits: left to right, how much of the room is heard, and how far back (the treble that reaches you, in Hz). */
const SEAT = {
  tranh: [0.08, 0.2, 8000], vibes: [-0.35, 0.28, 11000], flute: [0.35, 0.4, 9000], piano: [0.45, 0.22, 7500], guitar: [-0.5, 0.18, 9000], bass: [0, 0.05, 3500],
  violins: [-0.3, 0.55, 7000], violas: [0.25, 0.55, 5500], cellos: [0.4, 0.5, 4500],
  open: [-0.2, 0.22, 9000], low: [-0.28, 0.22, 9000], slap: [-0.12, 0.22, 9000], heel: [-0.2, 0.18, 7000], claves: [0.5, 0.35, 9000], block: [0.3, 0.3, 8000],
};

// The tune. One string per bar, "note:beats", r for a rest. After the beats, ^ flicks up from the note below and * rolls the note.

const CHORDS = {
  Am: ['A2', 'E2', 'E3 A3 C4 E4'], Dm: ['D2', 'A2', 'F3 A3 D4 F4'], E7: ['E2', 'B2', 'E3 G#3 D4 E4'], F: ['F2', 'C3', 'F3 A3 C4 F4'],
  C: ['C2', 'G2', 'E3 G3 C4 E4'], G: ['G2', 'D3', 'D3 G3 B3 D4'], Em: ['E2', 'B2', 'E3 G3 B3 E4'],
};
const bars = (s) => s.split('|').map((b) => b.trim());
const verseChords = bars('Am | Am | Dm | E7 | Am | F | Dm/E7 | Am');
const verse = bars('A4:.5 C5:.5 D5:.5 E5:1.5^ r:1 | G5:.5 E5:.5 D5:.5 C5:.5 D5:1 r:1 | D5:.5 F5:.5 A5:1^ G5:.5 F5:.5 D5:1 | E5:2* r:1 G#4:.5 B4:.5 | C5:1 A4:.5 C5:.5 E5:1^ D5:1 | C5:.5 D5:.5 C5:.5 A4:1.5 r:1 | D5:1 F5:1 E5:.5 D5:.5 B4:1 | A4:2 r:2');
const second = bars('A4:.5 C5:.5 D5:.5 E5:1.5^ r:.5 E5:.5 | G5:.5 E5:.5 D5:.5 C5:.5 D5:1 C5:.5 D5:.5 | F5:1 A5:.5 F5:.5 D5:1 r:1 | E5:1.5 D5:.5 B4:1 G#4:.5 B4:.5 | C5:.5 E5:.5 A5:1^ G5:.5 E5:.5 D5:1 | C5:.5 D5:.5 F5:.5 E5:.5 C5:1 A4:1 | D5:.5 F5:.5 A5:.5 F5:.5 E5:.5 D5:.5 B4:1 | A4:2* r:2');
const last = [...verse.slice(0, 4), ...bars('C5:1 A4:.5 C5:.5 E5:1^ G5:1 | A5:1^ G5:.5 E5:.5 C5:1 A4:1 | D5:.5 F5:.5 E5:.5 D5:.5 C5:.5 B4:.5 G#4:1 | A4:1.5 r:2.5')];
const R = 'r:4';

/** `parts` are [instrument, level, bars]. The other names are how loudly each player accompanies, and 0 or nothing means they rest. */
const SECTIONS = [
  { chords: verseChords, guitar: 1, piano: 0, drums: 1, parts: [
    ['tranh', 0.1, verse],
    ['violas', 0.022, [R, R, R, R, 'E4:4', 'F4:4', 'F4:2 E4:2', 'E4:3 r:1']],
  ] },
  { chords: verseChords, guitar: 1, piano: 1, strings: 0.7, drums: 1, parts: [
    ['tranh', 0.1, second], ['vibes', 0.03, second],
    ['vibes', 0.06, [R, R, R, R, R, R, R, 'r:2 E5:.5 D5:.5 G4:1']],
  ] },
  { chords: bars('C | G | Am | Em | F | C | Dm | E7'), guitar: 0.7, arpeggio: 1, piano: 0.5, strings: 1, drums: 1, parts: [
    ['vibes', 0.075, bars('E5:1 G5:1 E5:.5 D5:.5 C5:1 | D5:1.5 B4:.5 G4:2 | C5:1 E5:1 C5:.5 B4:.5 A4:1 | B4:1.5 G4:.5 E4:2 | A4:1 C5:1 F5:.5 E5:.5 C5:1 | E5:2 G4:1 C5:1 | D5:.5 E5:.5 F5:1 A5:1 F5:1 | E5:1 D5:.5 B4:.5 G#4:1 r:1')],
    ['tranh', 0.065, [R, 'r:2.5 D5:.5 E5:.5 G5:.5', R, 'r:2.5 B4:.5 D5:.5 E5:.5', R, R, R, R]],
    ['violins', 0.034, bars('G4:4 | D5:2 B4:2 | C5:4 | B4:4 | A4:2 C5:2 | G4:4 | F4:2 A4:2 | G#4:2 B4:2')],
    ['flute', 0.04, [R, R, R, R, R, 'r:1 G5:1 E5:2', R, 'r:3 B4:.5 D5:.5']],
  ] },
  { chords: verseChords, guitar: 1, piano: 0.7, strings: 0.7, drums: 1, parts: [
    ['tranh', 0.1, verse],
    ['flute', 0.048, bars('r:3 E5:1 | A5:3 G5:1 | F5:4 | E5:2 G#5:2 | A5:3 B5:1 | C6:3 A5:1 | F5:2 G#5:2 | A5:3 r:1')],
    ['vibes', 0.05, [R, R, R, R, R, R, R, 'r:2 E4:.5 A4:.5 C5:1']],
  ] },
  // The band drops back. The guitar talks with the vibraphone, and the strings come in under the second half
  { chords: bars('F | G | Em | Am | Dm | G | C | E7'), soft: 1, strings: 0.8, drums: 0.45, parts: [
    ['guitar', 0.095, bars('A4:1.5 C5:.5 F5:1 E5:1 | D5:2 r:2 | G4:1.5 B4:.5 E5:1 D5:1 | C5:2 r:2 | F5:1 E5:.5 D5:.5 A4:1 D5:1 | B4:1 D5:1 G5:1 F5:1 | E5:2.5 D5:.5 C5:1 | B4:1 D5:.5 B4:.5 G#4:1 r:1')],
    ['vibes', 0.055, [R, 'r:2 B4:.5 D5:.5 G5:1', R, 'r:2 A4:.5 C5:.5 E5:1', R, R, R, R]],
    ['violins', 0.028, [R, R, R, R, 'A4:4', 'B4:4', 'C5:2 G4:2', 'G#4:2 B4:2']],
  ] },
  { chords: verseChords, guitar: 1, arpeggio: 0.6, piano: 1, strings: 1, drums: 1.1, tag: true, parts: [
    ['tranh', 0.1, last], ['vibes', 0.03, last],
    ['violins', 0.04, bars('C5:4 | E5:4 | D5:2 F5:2 | E5:2 D5:2 | C5:2 E5:2 | F5:2 C5:2 | D5:2 B4:2 | C5:1.5 r:2.5')],
    ['flute', 0.034, [R, 'r:2 A5:1 G5:1', R, 'r:2 G#5:1 B5:1', R, R, R, R]],
    // Ends on "cha, cha, cha", which also leads back to the start
    ['tranh', 0.085, [R, R, R, R, R, R, R, 'r:2 E5:.5 E5:.5 A4:1']],
  ] },
];

/** Renders the loop. `report(name, section, level)` hears how loud each instrument is in each section. */
export function renderSong(samples, report) {
  const rnd = seeded(23), band = load(samples);
  const chords = SECTIONS.flatMap((s) => s.chords.map((c) => c.split('/').map((name) => { const [root, fifth, notes] = CHORDS[name]; return { root, fifth, notes: notes.split(' ') }; })));
  const total = chords.length, n = Math.round(total * 4 * BEAT), buses = {};
  const bus = (name) => (buses[name] ??= [new Float32Array(n), new Float32Array(n)]);

  /** Plays one note. `at` is in beats from the start of the song. */
  const play = (name, at, beats, level, note, late = 0) => {
    const { notes, kind } = band[name], pitch = note === undefined ? 0 : typeof note === 'number' ? note : midi(note);
    let near = Infinity;
    for (const s of notes) near = Math.min(near, Math.abs(s.note - pitch));
    // Takes turns between recordings of the same note, so repeats never sound identical
    const close = notes.filter((s) => Math.abs(s.note - pitch) < near + 0.5), s = close[band[name].turn++ % close.length];
    const speed = kind === 'hit' ? 1 + (rnd() - 0.5) * 0.015 : 2 ** ((pitch - s.note) / 12);
    const loose = name === 'bass' ? 0.005 : 0.011, start = Math.round(at * BEAT + (late + (rnd() - 0.5) * loose) * SR);
    const attack = kind === 'bow' ? 0.07 * SR : 40, release = { bow: 0.32, hit: 0.05 }[kind] ?? { bass: 0.09, guitar: 0.12, piano: 0.14 }[name] ?? 0.45;
    const hold = kind === 'hit' ? s.clip[0].length : beats * BEAT, gain = level * s.gain * (0.92 + rnd() * 0.16);
    const out = bus(name), length = Math.min(Math.floor((s.clip[0].length - s.start - 4) / speed), Math.ceil(hold + release * SR * 4)), end = Math.min(400, length);
    for (const c of [0, 1]) {
      const from = s.clip[c], to = out[c];
      for (let i = 0; i < length; i++) {
        const p = s.start + i * speed, k = Math.floor(p), f = p - k;
        const a = from[k - 1] ?? 0, b = from[k], d = from[k + 1], e = from[k + 2];
        const x = b + 0.5 * f * (d - a + f * (2 * a - 5 * b + 4 * d - e + f * (3 * (b - d) + e - a)));
        const env = Math.min(1, i / attack) * (i > hold ? Math.exp(-(i - hold) / (release * SR * 0.5)) : 1) * Math.min(1, (length - i) / end);
        to[(((start + i) % n) + n) % n] += x * env * gain;
      }
    }
  };

  const line = (tune, name, level, base, where) => {
    let at = 0;
    for (const token of tune.split(' ')) {
      const [, note, length, mark] = /^([^:]+):([\d.]+)([\^*]?)$/.exec(token), beats = Number(length);
      // Notes on the beat lean a little harder than the ones between
      const lean = level * (at % 2 === 0 ? 1.08 : at % 1 === 0 ? 1 : 0.88), here = base + at;
      if (note !== 'r' && mark === '*' && name === 'tranh') {
        const hits = Math.round(beats * 6);
        for (let i = 0; i < hits; i++) play(name, here + i * beats / hits, i === hits - 1 ? 1 : beats / hits, lean * (i ? 0.4 + 0.25 * Math.sin(Math.PI * i / hits) : 1), note);
      } else if (note !== 'r') {
        if (mark === '^' && name === 'tranh') play(name, here - 0.13, 0.13, lean * 0.5, midi(note) - 2);
        play(name, here, beats, lean, note, BAND[name].kind === 'bow' ? -0.04 : 0);
      }
      at += beats;
    }
    if (Math.abs(at - 4) > 1e-9) throw new Error(`${where} has ${at} beats`);
  };

  let bar = 0;
  for (const [index, s] of SECTIONS.entries()) {
    const first = bar * 4;
    for (let k = 0; k < 8; k++, bar++) {
      const base = bar * 4, pair = chords[bar], next = chords[(bar + 1) % total][0], on = (b) => pair[b >= 2 ? pair.length - 1 : 0];
      const ending = s.tag && k === 7, turn = k === 7;
      for (const [name, level, tune] of s.parts) line(tune[k], name, level, base, `Section ${index + 1} bar ${k + 1} ${name}`);

      // The guitar chops the second and fourth beats, with a light push before the next bar
      if (s.guitar) for (const [b, v] of ending ? [[1, 1]] : [[1, 1], [3, 1], [3.5, 0.55]]) on(b).notes.forEach((note, i) => play('guitar', base + b, 0.32, 0.03 * v * s.guitar, note, i * 0.009));
      if (s.arpeggio) [0, 2, 1, 3, 2, 1, 3, 2].slice(0, ending ? 3 : 8).forEach((note, i) => play('guitar', base + i / 2, 0.6, (i % 2 ? 0.028 : 0.022) * s.arpeggio, on(i / 2).notes[note]));
      if (s.piano) for (const [b, v] of ending ? [[0.5, 1]] : [[0.5, 1], [1.5, 0.8], [2.5, 1], [3.5, 0.7]]) for (const note of [...on(b).notes.slice(1), midi(on(b).notes[2]) + 12]) play('piano', base + b, 0.35, 0.022 * v * s.piano, note);
      if (s.soft) for (const b of pair.length > 1 ? [0, 2] : [0]) on(b).notes.forEach((note, i) => play('piano', base + b, pair.length > 1 ? 2 : 3.8, 0.02, note, i * 0.022));

      play('bass', base, 1.35, 0.105, on(0).root); play('bass', base + 1.5, 0.45, 0.07, on(1.5).fifth);
      if (!ending) {
        play('bass', base + 2, 0.95, 0.09, on(2).root);
        // Every other bar the bass steps up into the next chord
        if (k % 2) play('bass', base + 3.5, 0.45, 0.06, midi(next.root) - 1); else play('bass', base + 3, 0.8, 0.068, on(3).fifth);
      }

      const d = s.drums * 1.8;
      play('heel', base, 1, 0.045 * d); play('heel', base + 0.5, 1, 0.03 * d); play('slap', base + 1, 1, 0.12 * d); play('heel', base + 1.5, 1, 0.03 * d); play('heel', base + 2, 1, 0.045 * d);
      if (!ending) { play('open', base + 3, 1, 0.15 * d); play('open', base + 3.5, 1, 0.17 * d); }
      if (k % 4 === 1) play('low', base + 1.5, 1, 0.12 * d);
      if (turn && !ending) [2, 2.25, 2.5, 2.75].forEach((b, i) => play(i < 2 ? 'slap' : 'open', base + b, 1, (0.07 + i * 0.02) * d));
      if (!s.soft) {
        for (const b of ending ? [0, 1] : [0, 1, 2, 3]) play('block', base + b, 1, b ? 0.045 : 0.07);
        for (const b of k % 2 ? [1, 2] : [0, 1.5, 3]) if (!ending || b < 2) play('claves', base + b, 1, 0.075);
      }
      if (ending) for (const [b, chord] of [[2, 'E7'], [2.5, 'E7'], [3, 'Am']]) {
        const [root, , notes] = CHORDS[chord];
        for (const note of notes.split(' ')) { play('piano', base + b, 0.4, 0.028, note); play('guitar', base + b, 0.35, 0.03, note); }
        play('bass', base + b, 0.4, 0.09, root); play(b === 3 ? 'low' : 'open', base + b, 1, 0.17); play('block', base + b, 1, 0.05);
      }
    }
    // The strings hold a note for as long as the chords share it
    if (s.strings) [['cellos', 0], ['violas', 1], ['violas', 2]].forEach(([name, voice]) => {
      let held = null;
      const let_go = () => { if (held) play(name, held.at, held.beats, 0.029 * s.strings, held.note, -0.05); held = null; };
      for (let k = 0; k < 8; k++) for (const half of [0, 1]) {
        const at = first + k * 4 + half * 2, chord = chords[at / 4 | 0], note = chord[half && chord.length > 1 ? 1 : 0].notes[voice];
        if (s.tag && k === 7 && half) { let_go(); continue; }
        if (held?.note === note && held.beats < 12) held.beats += 2; else { let_go(); held = { note, at, beats: 2 }; }
      }
      let_go();
    });
  }

  const dry = [new Float32Array(n), new Float32Array(n)], send = [new Float32Array(n), new Float32Array(n)];
  for (const [name, sound] of Object.entries(buses)) {
    const [pan, room, treble] = SEAT[name], a = 1 - Math.exp(-TAU * treble / SR), h = 1 - Math.exp(-TAU * (name === 'bass' ? 35 : 110) / SR);
    for (const c of [0, 1]) {
      const side = (c ? Math.sin : Math.cos)((pan + 1) * Math.PI / 4) * Math.SQRT2;
      let low = 0, rumble = 0;
      for (let t = -SR; t < n; t++) {
        const x = sound[c][(t + n) % n];
        low += a * (x - low); rumble += h * (low - rumble);
        if (t >= 0) { const y = (low - rumble) * side; sound[c][t] = y; dry[c][t] += y; send[c][t] += y * room; }
      }
    }
    if (report) SECTIONS.forEach((_, i) => report(name, i, rms(sound, i * n / 6, (i + 1) * n / 6)));
  }
  const wet = [0, 1].map((c) => inRoom(send[c], room(rnd, c)));
  // A little of each side's room is heard on the other
  for (const c of [0, 1]) for (let i = 0; i < n; i++) dry[c][i] += wet[c][i] * 0.85 + wet[1 - c][i] * 0.25;
  return finish(dry);
}

/** A small dance hall: a few early echoes off the walls, then a tail that darkens as it fades. */
function room(rnd, side) {
  const n = Math.floor(SR * 1.9), out = new Float64Array(n);
  let low = 0, energy = 0;
  for (let i = Math.floor(SR * 0.024); i < n; i++) {
    const t = i / SR, a = 1 - Math.exp(-TAU * (6500 * Math.exp(-t * 2.2) + 500) / SR);
    low += a * (rnd() * 2 - 1 - low);
    out[i] = low / Math.sqrt(a) * Math.exp(-6.91 * t / 1.5) * Math.min(1, (t - 0.024) / 0.03);
    energy += out[i] ** 2;
  }
  for (let i = 0; i < n; i++) out[i] *= 0.8 / Math.sqrt(energy);
  for (const [ms, level] of [[11.3, 0.32], [17.9, -0.27], [23.1, 0.24], [31.7, 0.19], [38.3, -0.16], [47.9, 0.12]]) out[Math.round((ms + side * 1.7) * SR / 1000)] += level;
  return out;
}

/** Puts a loop in a room. The end of the room's sound wraps round to the start. */
function inRoom(x, h) {
  const n = x.length;
  let size = 1;
  while (size < n + h.length) size *= 2;
  // One transform does both: the loop in the real part and the room in the imaginary part
  const re = new Float64Array(size), im = new Float64Array(size), pr = new Float64Array(size), pi = new Float64Array(size), out = new Float32Array(n);
  re.set(x); im.set(h);
  fft(re, im);
  for (let k = 0; k < size; k++) {
    const j = (size - k) & (size - 1), ar = (re[k] + re[j]) / 2, ai = (im[k] - im[j]) / 2, br = (im[k] + im[j]) / 2, bi = (re[j] - re[k]) / 2;
    pr[k] = ar * br - ai * bi; pi[k] = -(ar * bi + ai * br);
  }
  fft(pr, pi);
  for (let i = 0; i < n + h.length; i++) out[i % n] += pr[i] / size;
  return out;
}

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(TAU * i / n); sin[i] = -Math.sin(TAU * i / n); }
  for (let half = 1; half < n; half *= 2) for (let i = 0, step = n / half / 2; i < n; i += half * 2) for (let k = 0; k < half; k++) {
    const a = i + k, b = a + half, c = cos[k * step], s = sin[k * step], xr = re[b] * c - im[b] * s, xi = re[b] * s + im[b] * c;
    re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
  }
}

/** Sets the loudness, and rounds off the few peaks that would stand out over people talking. */
function finish(channels) {
  const gain = 0.1 / rms(channels, 0, Infinity);
  for (const c of channels) for (let i = 0; i < c.length; i++) { const x = c[i] * gain, m = Math.abs(x); c[i] = m < 0.55 ? x : Math.sign(x) * (0.55 + 0.35 * Math.tanh((m - 0.55) / 0.35)); }
  return channels;
}
