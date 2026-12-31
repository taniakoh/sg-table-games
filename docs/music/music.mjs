/**
 * Three original background pieces, written as notes and played by a small synth.
 * No recordings or samples. render() returns a stereo loop whose tails wrap to the start, so it repeats without a gap.
 */
const TAU = Math.PI * 2;
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (n) => {
  const [, letter, mark, octave] = /^([A-G])([#b]?)(\d)$/.exec(n);
  return STEP[letter] + (mark === '#' ? 1 : mark === 'b' ? -1 : 0) + (Number(octave) + 1) * 12;
};
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Instruments. Each returns one mono note.

/** A plucked string: a burst of noise going round a delay line that loses its brightness. */
function pluck(sr, rnd, f, seconds, { bright = 0.5, ring = 2, body = 0, scoop = 0 } = {}) {
  const n = Math.ceil(sr * seconds), out = new Float32Array(n), damp = 0.5 - bright * 0.35;
  const period = sr / f, burst = new Float32Array(Math.ceil(period));
  let low = 0, sum = 0;
  for (let i = 0; i < burst.length; i++) { low += (0.15 + bright * 0.6) * (rnd() * 2 - 1 - low); burst[i] = low; sum += low; }
  for (let i = 0; i < burst.length; i++) burst[i] -= sum / burst.length;
  const at = Math.floor(burst.length * 0.18), loss = 10 ** (-3 / (ring * f));
  const line = new Float32Array(Math.ceil(period * 1.2) + 4), size = line.length;
  let b1 = 0, b2 = 0, peak = 0;
  const w = TAU * 190 / sr, r = 0.985;
  for (let i = 0; i < n; i++) {
    // A scoop starts below the note and bends up to it, as a guzheng player presses the string
    const d = period * 2 ** ((scoop * Math.exp(-i / (sr * 0.05))) / 12) - damp;
    const whole = Math.floor(d), part = d - whole;
    const read = (k) => line[(i - k + size * 4) % size];
    const x0 = read(whole), x1 = read(whole + 1), x2 = read(whole + 2);
    const a = x0 + (x1 - x0) * part, b = x1 + (x2 - x1) * part;
    let y = loss * ((1 - damp) * a + damp * b);
    if (i < burst.length) y += burst[i] - (i >= at ? burst[i - at] * 0.7 : 0);
    line[i % size] = y;
    const box = y * (1 - r) + 2 * r * Math.cos(w) * b1 - r * r * b2; b2 = b1; b1 = box;
    out[i] = y + box * body;
    peak = Math.max(peak, Math.abs(out[i]));
  }
  const end = Math.min(n, Math.floor(sr * 0.06)), soft = sr * 0.004;
  for (let i = 0; i < n; i++) out[i] *= Math.min(1, (i + 1) / soft) * Math.min(1, (n - i) / end) / (peak || 1);
  return out;
}

/** Sine partials that each fade at their own speed: [ratio, level, seconds to fade by 60 dB]. */
function partials(sr, f, seconds, list, { attack = 0.002, wobble = 0, rate = 5 } = {}) {
  const n = Math.ceil(sr * seconds), out = new Float32Array(n), end = Math.floor(sr * 0.05);
  for (const [ratio, level, fade] of list) {
    if (f * ratio > sr * 0.42) continue;
    const step = TAU * f * ratio / sr, k = 6.91 / (fade * sr);
    for (let i = 0; i < n; i++) out[i] += level * Math.sin(step * i) * Math.exp(-k * i);
  }
  for (let i = 0; i < n; i++) out[i] *= Math.min(1, i / (attack * sr)) * Math.min(1, (n - i) / end) * (1 - wobble * (0.5 + 0.5 * Math.sin(TAU * rate * i / sr)));
  return out;
}

function noise(sr, rnd, seconds, { from = 4000, to = 9000, attack = 0.002, fade = 0.05 } = {}) {
  const n = Math.ceil(sr * seconds), out = new Float32Array(n);
  const a = 1 - Math.exp(-TAU * to / sr), b = 1 - Math.exp(-TAU * from / sr);
  let hi = 0, lo = 0;
  for (let i = 0; i < n; i++) {
    hi += a * (rnd() * 2 - 1 - hi); lo += b * (hi - lo);
    out[i] = (hi - lo) * Math.min(1, i / (attack * sr)) * Math.exp(-i / (fade * sr)) * Math.min(1, (n - i) / 200);
  }
  return out;
}

function voices(sr, rnd) {
  return {
    guitar: (f, s) => pluck(sr, rnd, f, s, { bright: 0.35, ring: 1.6, body: 0.6 }),
    // A moon lute has its strings in pairs, never quite in tune with each other and never struck at quite the same moment
    moon: (f, s) => {
      const strike = (tune) => pluck(sr, rnd, f * tune, Math.max(s, 0.5), { bright: 0.55, ring: 0.95, body: 0.35 });
      const out = strike(1), pair = strike(1.0022), late = Math.round(sr * 0.005);
      for (let i = 0; i < out.length; i++) out[i] = out[i] * 0.72 + (i >= late ? pair[i - late] * 0.38 : 0);
      return out;
    },
    zither: (f, s) => pluck(sr, rnd, f, s + 2, { bright: 0.55, ring: 3.2, body: 0.2, scoop: rnd() < 0.3 ? 1.2 : 0 }),
    bass: (f, s) => partials(sr, f, s, [[1, 1, 1.8], [2, 0.42, 0.9], [3, 0.16, 0.5], [4, 0.07, 0.3]], { attack: 0.008 }),
    vibes: (f, s) => partials(sr, f, s + 1, [[1, 1, 2.6], [4, 0.16, 0.7], [10, 0.03, 0.12]], { wobble: 0.22, rate: 4.6 }),
    keys: (f, s) => partials(sr, f, s + 0.4, [[1, 1, 3], [1.003, 0.4, 3], [2, 0.22, 1.4], [3, 0.08, 0.7], [7, 0.03, 0.15]], { attack: 0.012, wobble: 0.12, rate: 3.4 }),
    organ: (f, s) => partials(sr, f, s, [[1, 1, 9], [2, 0.5, 9], [3, 0.22, 9], [4, 0.1, 9]], { attack: 0.012, wobble: 0.15, rate: 6.2 }),
    shaker: () => noise(sr, rnd, 0.09, { from: 3800, to: 8000, attack: 0.012, fade: 0.022 }),
    brush: () => noise(sr, rnd, 0.25, { from: 900, to: 4500, attack: 0.02, fade: 0.06 }),
    rim: () => partials(sr, 820, 0.07, [[1, 1, 0.06], [2.1, 0.5, 0.04]], { attack: 0.0005 }),
    block: () => partials(sr, 610, 0.1, [[1, 1, 0.09], [2.42, 0.25, 0.04]], { attack: 0.0005 }),
    conga: (f) => partials(sr, f, 0.3, [[1, 1, 0.3], [1.52, 0.35, 0.15], [2.3, 0.15, 0.07]], { attack: 0.001 }),
    guiro: (f, s) => {
      const out = noise(sr, rnd, s, { from: 1800, to: 5200, attack: 0.01, fade: s });
      // The stick speeds up along the ridges
      for (let i = 0; i < out.length; i++) { const t = i / sr; out[i] *= 0.12 + 0.88 * Math.max(0, Math.sin(TAU * (58 * t + 45 * t * t))) ** 1.5; }
      return out;
    },
  };
}

// Tunes. One string per bar, "note:beats", r for a rest. After the beats, ^ flicks up from the note below and * rolls the note. Chords are one per bar, or two split by "/".

const CHORDS = {
  Fmaj7: ['F2', 'C3', 'E3 A3 C4 G4'], Dm9: ['D2', 'A2', 'F3 A3 C4 E4'], Gm9: ['G2', 'D3', 'F3 A3 Bb3 D4'], C13: ['C2', 'G2', 'E3 Bb3 D4 A4'],
  Am7: ['A2', 'E3', 'E3 G3 C4 E4'], D9: ['D2', 'A2', 'F#3 C4 E4 A4'], C9: ['C2', 'G2', 'E3 Bb3 D4 G4'], Bbmaj7: ['Bb1', 'F2', 'F3 A3 D4 F4'],
  Bbm6: ['Bb1', 'F2', 'F3 G3 Db4 F4'], G9: ['G2', 'D3', 'F3 A3 B3 D4'], C9sus: ['C2', 'G2', 'F3 Bb3 D4 G4'],
  Am: ['A2', 'E2', 'E3 A3 C4 E4'], Dm: ['D2', 'A2', 'F3 A3 D4 F4'], E7: ['E2', 'B2', 'E3 G#3 D4 E4'], F: ['F2', 'C3', 'F3 A3 C4 F4'],
  C: ['C2', 'G2', 'E3 G3 C4 E4'], G: ['G2', 'D3', 'D3 G3 B3 D4'], Em: ['E2', 'B2', 'E3 G3 B3 E4'],
  Dmaj9: ['D2', 'A2', 'F#3 A3 C#4 E4'], Bm7: ['B1', 'F#2', 'F#3 A3 B3 D4'], Gmaj7: ['G2', 'D3', 'F#3 A3 B3 D4'], Asus: ['A1', 'E2', 'E3 G3 B3 D4'],
  Em7: ['E2', 'B2', 'G3 B3 D4 F#4'], 'F#m7': ['F#2', 'C#3', 'E3 A3 C#4 E4'],
};

const bossaA = ['r:1 A4:.5 C5:1 D5:.5 C5:1', 'A4:1.5 G4:.5 F4:2', 'r:1 G4:.5 A4:1 C5:.5 D5:1', 'C5:3 r:1', 'r:1 E5:.5 D5:1 C5:.5 A4:1', 'C5:1.5 A4:.5 F#4:1 A4:1'];
const bossaChords = ['Fmaj7', 'Dm9', 'Gm9', 'C13', 'Am7', 'D9'];
const chaA = ['A4:.5 C5:.5 D5:.5 E5:1.5^ r:1', 'G5:.5 E5:.5 D5:.5 C5:.5 D5:1 r:1', 'D5:.5 F5:.5 A5:1^ G5:.5 F5:.5 D5:1', 'E5:2* r:1 G#4:.5 B4:.5', 'C5:1 A4:.5 C5:.5 E5:1^ D5:1', 'C5:.5 D5:.5 C5:.5 A4:1.5 r:1', 'D5:1 F5:1 E5:.5 D5:.5 B4:1', 'A4:2 r:2'];
const chaVerse2 = ['A4:.5 C5:.5 D5:.5 E5:1.5^ r:.5 E5:.5', 'G5:.5 E5:.5 D5:.5 C5:.5 D5:1 C5:.5 D5:.5', 'F5:1 A5:.5 F5:.5 D5:1 r:1', 'E5:1.5 D5:.5 B4:1 G#4:.5 B4:.5', 'C5:.5 E5:.5 A5:1^ G5:.5 E5:.5 D5:1', 'C5:.5 D5:.5 F5:.5 E5:.5 C5:1 A4:1', 'D5:.5 F5:.5 A5:.5 F5:.5 E5:.5 D5:.5 B4:1', 'A4:2* r:2'];
const chaLast = [...chaA.slice(0, 4), 'C5:1 A4:.5 C5:.5 E5:1^ G5:1', 'A5:1^ G5:.5 E5:.5 C5:1 A4:1', 'D5:.5 F5:.5 E5:.5 D5:.5 C5:.5 B4:.5 G#4:1', 'A4:1.5 r:2.5'];
const rest = 'r:4';
const chaChords = ['Am', 'Am', 'Dm', 'E7', 'Am', 'F', 'Dm/E7', 'Am'];
const nightA = ['r:1 A4:1 B4:.5 D5:1.5', 'F#5:2 E5:.5 D5:1.5', 'B4:1.5 A4:.5 B4:2', 'E5:3 r:1', 'r:1 F#5:1 A5:1 F#5:1', 'E5:1 D5:1 B4:2'];
const nightChords = ['Dmaj9', 'Bm7', 'Gmaj7', 'Asus', 'Dmaj9', 'Bm7'];

/** How full the band is: 0 is bass and light drums, 1 adds the organ and guiro, 2 adds a picked guitar and busier congas. */
const chaChaGroove = (play, bar, full) => {
  if (full) {
    play('guiro', 0, 0.42, 0.13, 0.35); play('guiro', 1, 0.09, 0.09, 0.35); play('guiro', 1.5, 0.09, 0.07, 0.35);
    play('guiro', 2, 0.36, 0.11, 0.35); play('guiro', 3, 0.09, 0.09, 0.35); play('guiro', 3.5, 0.09, 0.07, 0.35);
  } else for (let i = 0; i < 8; i++) play('shaker', i / 2, 0.1, i % 2 ? 0.08 : 0.045, 0.4);
  for (const b of [0, 1, 2, 3]) play('block', b, 0.1, b === 0 ? 0.06 : 0.035, -0.35);
  play('conga', 1, 0.3, 0.11, -0.2, 262); play('conga', 3, 0.3, 0.15, -0.2, 196); play('conga', 3.5, 0.3, 0.17, -0.2, 196);
  if (full === 2) { play('conga', 0.5, 0.3, 0.05, -0.2, 262); play('conga', 2, 0.3, 0.06, -0.2, 262); }
  // A turn on the congas leads into the next part
  if (bar % 8 === 7) [2, 2.25, 2.5, 2.75].forEach((b, i) => play('conga', b, 0.3, 0.07 + i * 0.02, -0.2, i < 2 ? 262 : 220));
};

export const PIECES = [
  {
    id: 'kopi', title: 'Kopi Afternoon', about: 'Gentle bossa nova. Nylon guitar, vibraphone, soft shaker.', bpm: 92, seed: 11,
    sections: [
      { lead: 'vibes', chords: [...bossaChords, 'Gm9', 'C9'], tune: [...bossaA, 'G4:1.5 A4:.5 Bb4:1 D5:1', 'G4:3 r:1'] },
      { lead: 'vibes', chords: [...bossaChords, 'Gm9/C9', 'Fmaj7'], tune: [...bossaA, 'G4:1 Bb4:1 A4:.5 G4:1.5', 'F4:3 r:1'] },
      { lead: 'keys', chords: ['Bbmaj7', 'Bbm6', 'Am7', 'Dm9', 'Gm9', 'G9', 'Gm9', 'C9sus'], tune: ['D5:1.5 F5:.5 D5:2', 'Db5:1.5 F5:.5 Db5:2', 'C5:1.5 E5:.5 C5:1 A4:1', 'A4:3 r:1', 'r:.5 Bb4:.5 D5:1 F5:1 D5:1', 'B4:1.5 D5:.5 A4:2', 'Bb4:1 A4:1 G4:2', 'r:2 G4:.5 A4:.5 C5:1'] },
      { lead: 'vibes', chords: [...bossaChords, 'Gm9/C9', 'Fmaj7'], tune: [...bossaA, 'G4:1 Bb4:1 A4:.5 G4:1.5', 'F4:3 r:1'] },
    ],
    leadLevel: 0.2,
    band(play, chordAt, bar) {
      for (const b of bar % 2 ? [0.5, 2, 3.5] : [0, 1.5, 3]) chordAt(b).notes.forEach((n, i) => play('guitar', b + i * 0.012, 1.1, 0.13, -0.3, n));
      play('bass', 0, 1.4, 0.24, 0, chordAt(0).root); play('bass', 1.5, 0.45, 0.17, 0, chordAt(1.5).fifth);
      play('bass', 2, 1.4, 0.21, 0, chordAt(2).fifth); play('bass', 3.5, 0.4, 0.15, 0, chordAt(3.5).root);
      for (let i = 0; i < 8; i++) play('shaker', i / 2, 0.1, i % 2 ? 0.1 : 0.06, 0.4);
      for (const b of bar % 2 ? [1, 2.5] : [0, 1.5, 3]) play('rim', b, 0.1, 0.05, 0.25);
    },
  },
  {
    id: 'radio', title: 'Radio Cha-Cha', about: 'Livelier and more retro. Plucked moon lute, organ, guiro and congas.', bpm: 108, seed: 23,
    sections: [
      { lead: 'moon', full: 1, chords: chaChords, tune: chaA },
      { lead: 'moon', full: 2, chords: chaChords, tune: chaVerse2, double: 'vibes', answer: 'vibes', reply: [rest, rest, rest, rest, rest, rest, rest, 'r:2 E5:.5 D5:.5 G4:1'] },
      { lead: 'vibes', full: 2, chords: ['C', 'G', 'Am', 'Em', 'F', 'C', 'Dm', 'E7'], tune: ['E5:1 G5:1 E5:.5 D5:.5 C5:1', 'D5:1.5 B4:.5 G4:2', 'C5:1 E5:1 C5:.5 B4:.5 A4:1', 'B4:1.5 G4:.5 E4:2', 'A4:1 C5:1 F5:.5 E5:.5 C5:1', 'E5:2 G4:1 C5:1', 'D5:.5 E5:.5 F5:1 A5:1 F5:1', 'E5:1 D5:.5 B4:.5 G#4:1 r:1'],
        answer: 'moon', reply: [rest, 'r:2.5 D5:.5 E5:.5 G5:.5', rest, 'r:2.5 B4:.5 D5:.5 E5:.5', rest, rest, rest, rest] },
      { lead: 'moon', full: 1, chords: chaChords, tune: chaA, answer: 'vibes', reply: [rest, rest, rest, rest, rest, rest, rest, 'r:2 E4:.5 A4:.5 C5:1'] },
      // The band drops back and a guitar talks with the vibraphone
      { lead: 'guitar', full: 0, chords: ['F', 'G', 'Em', 'Am', 'Dm', 'G', 'C', 'E7'], tune: ['A4:1.5 C5:.5 F5:1 E5:1', 'D5:2 r:2', 'G4:1.5 B4:.5 E5:1 D5:1', 'C5:2 r:2', 'F5:1 E5:.5 D5:.5 A4:1 D5:1', 'B4:1 D5:1 G5:1 F5:1', 'E5:2.5 D5:.5 C5:1', 'B4:1 D5:.5 B4:.5 G#4:1 r:1'],
        answer: 'vibes', reply: [rest, 'r:2 B4:.5 D5:.5 G5:1', rest, 'r:2 A4:.5 C5:.5 E5:1', rest, rest, rest, rest] },
      // Ends on "cha, cha, cha", which also leads back to the start
      { lead: 'moon', full: 2, chords: chaChords, tune: chaLast, double: 'vibes', answer: 'moon', reply: [rest, rest, rest, rest, rest, rest, rest, 'r:2 E5:.5 E5:.5 A4:1'] },
    ],
    // A struck bar rings on where a plucked string dies away, so the same level is not the same loudness
    leadLevel: 0.23, trim: { moon: 1.6, vibes: 0.5, guitar: 1.15 },
    band(play, chordAt, bar, { full }) {
      if (full) for (const b of [0.5, 1.5, 2.5]) for (const n of chordAt(b).notes) play('organ', b, 0.17, b === 1.5 ? 0.048 : 0.038, 0.3, n);
      else chordAt(0).notes.forEach((n, i) => play('keys', i * 0.02, 3.4, 0.045, 0.3, n));
      if (full === 2) [0, 2, 1, 3, 2, 1, 3, 2].forEach((k, i) => play('guitar', i / 2, 0.45, i % 2 ? 0.05 : 0.035, -0.45, chordAt(i / 2).notes[k]));
      play('bass', 0, 1.3, 0.15, 0, chordAt(0).root); play('bass', 1.5, 0.45, 0.11, 0, chordAt(1.5).fifth);
      play('bass', 2, 0.9, 0.13, 0, chordAt(2).root);
      // Every other bar the bass steps up into the next chord
      if (bar % 2) play('bass', 3.5, 0.4, 0.09, 0, hz(midi(chordAt(4).root) - 1)); else play('bass', 3, 0.7, 0.1, 0, chordAt(3).fifth);
      chaChaGroove(play, bar, full);
    },
  },
  {
    id: 'night', title: 'Last Table', about: 'Slow and quiet. Guzheng over soft electric piano, no drums.', bpm: 68, seed: 37,
    sections: [
      { lead: 'zither', chords: [...nightChords, 'Em7', 'Asus'], tune: [...nightA, 'D5:1 E5:.5 D5:.5 B4:2', 'A4:3 r:1'] },
      { lead: 'zither', chords: ['Gmaj7', 'F#m7', 'Em7', 'Bm7', 'Gmaj7', 'F#m7', 'Em7', 'Asus'], tune: ['r:1 B4:1 D5:1 E5:1', 'F#5:3 E5:1', 'r:1 E5:1 D5:1 B4:1', 'D5:3 r:1', 'B5:1.5 A5:.5 F#5:2', 'A5:1 F#5:1 E5:2', 'D5:1 B4:1 D5:1 E5:1', 'E5:2 r:2'] },
      { lead: 'zither', chords: [...nightChords, 'Em7/Asus', 'Dmaj9'], tune: [...nightA, 'D5:1 E5:.5 D5:.5 B4:1 A4:1', 'D5:3 r:1'] },
    ],
    leadLevel: 0.25, wet: 0.5,
    band(play, chordAt, bar) {
      const split = chordAt(0) !== chordAt(2);
      for (const b of split ? [0, 2] : [0]) {
        chordAt(b).notes.forEach((n, i) => play('keys', b + i * 0.03, split ? 1.9 : 3.6, 0.085, -0.2, n));
        play('bass', b, split ? 1.8 : 2.6, 0.24, 0, chordAt(b).root);
      }
      if (!split && bar % 2) chordAt(2).notes.forEach((n, i) => play('guitar', 2 + i * 0.5, 1.4, 0.07, 0.35, n));
      if (bar % 2 === 0) play('brush', 2, 0.25, 0.03, 0.2);
    },
  },
];

export function render(piece, sr = 44100) {
  const rnd = seeded(piece.seed), beat = 60 / piece.bpm, bars = piece.sections.reduce((n, s) => n + s.tune.length, 0);
  const n = Math.round(bars * 4 * beat * sr), dry = [new Float32Array(n), new Float32Array(n)], send = new Float32Array(n), kit = voices(sr, rnd);
  let base = 0;
  const play = (voice, at, beats, level, pan = 0, note = 60) => {
    const f = typeof note === 'string' ? hz(midi(note)) : note;
    const sound = kit[voice](f, ['guiro', 'organ'].includes(voice) && beats < 0.5 ? beats * 0.8 : beats * beat);
    const start = Math.max(0, Math.round(((base + at) * beat + (base + at ? (rnd() - 0.5) * 0.01 : 0)) * sr));
    const v = level * (0.9 + rnd() * 0.2), l = v * Math.cos((pan + 1) * Math.PI / 4) * 1.41, r = v * Math.sin((pan + 1) * Math.PI / 4) * 1.41;
    const wet = voice === 'bass' ? 0 : v * (piece.wet ?? 0.3);
    for (let i = 0; i < sound.length; i++) { const j = (start + i) % n; dry[0][j] += sound[i] * l; dry[1][j] += sound[i] * r; send[j] += sound[i] * wet; }
  };
  const line = (tune, voice, loud, pan, where) => {
    const level = loud * (piece.trim?.[voice] ?? 1);
    let at = 0;
    for (const token of tune.split(' ')) {
      const [, note, length, mark] = /^([^:]+):([\d.]+)([\^*]?)$/.exec(token), beats = Number(length);
      if (note !== 'r' && mark === '*') {
        const hits = Math.round(beats * 6);
        for (let i = 0; i < hits; i++) play(voice, at + i * beats / hits, beats / hits, level * (i ? 0.38 + 0.2 * Math.sin(Math.PI * i / hits) : 1), pan, note);
      } else if (note !== 'r') {
        if (mark === '^') play(voice, at - 0.12, 0.12, level * 0.5, pan, hz(midi(note) - 2));
        play(voice, at, beats, level, pan, note);
      }
      at += beats;
    }
    if (Math.abs(at - 4) > 1e-9) throw new Error(`${where} has ${at} beats`);
  };
  const chord = (name) => { if (!CHORDS[name]) throw new Error(`No chord ${name}`); const [root, fifth, notes] = CHORDS[name]; return { root, fifth, notes: notes.split(' ') }; };
  const chords = piece.sections.flatMap((s) => s.chords.map((c) => c.split('/').map(chord)));
  let bar = 0;
  for (const s of piece.sections) for (let k = 0; k < s.tune.length; k++, bar++) {
    base = bar * 4;
    const pair = chords[bar], next = chords[(bar + 1) % chords.length], where = `${piece.id} bar ${bar + 1}`;
    piece.band(play, (b) => (b >= 4 ? next[0] : pair[b >= 2 ? pair.length - 1 : 0]), bar, s);
    line(s.tune[k], s.lead, piece.leadLevel, 0.1, where);
    if (s.double) line(s.tune[k].replace(/[\^*]/g, ''), s.double, piece.leadLevel * 0.26, 0.3, where);
    if (s.answer) line(s.reply[k], s.answer, piece.leadLevel * 0.6, -0.4, `${where} reply`);
  }
  reverb(send, dry, sr);
  return finish(dry, sr);
}

/** A small room. It runs over the loop twice, so the end of the room sound is already there at the start. */
function reverb(send, out, sr) {
  const n = send.length;
  [[1116, 1277, 1422, 1617], [1139, 1300, 1445, 1640]].forEach((lengths, side) => {
    const combs = lengths.map((l) => ({ line: new Float32Array(Math.round(l * sr / 44100)), low: 0 }));
    const passes = [556, 341].map((l) => new Float32Array(Math.round((l + side * 23) * sr / 44100)));
    for (let t = 0; t < n * 2; t++) {
      let y = 0;
      for (const c of combs) { const k = t % c.line.length, v = c.line[k]; c.low += 0.55 * (v - c.low); c.line[k] = send[t % n] + c.low * 0.82; y += v; }
      for (const p of passes) { const k = t % p.length, v = p[k]; p[k] = y + v * 0.5; y = v - y * 0.5; }
      if (t >= n) out[side][t - n] += y * 0.22;
    }
  });
}

/** Takes the edge off the top, where voices need the room, and sets every piece to the same loudness. */
function finish(channels, sr) {
  const n = channels[0].length, a = 1 - Math.exp(-TAU * 6500 / sr), h = 1 - Math.exp(-TAU * 45 / sr);
  let power = 0;
  for (const c of channels) {
    let low = 0, rumble = 0;
    const src = c.slice();
    for (let t = 0; t < n * 2; t++) { low += a * (src[t % n] - low); rumble += h * (low - rumble); if (t >= n) c[t - n] = low - rumble; }
    for (const x of c) power += x * x;
  }
  const gain = 0.1 / Math.sqrt(power / (2 * n));
  for (const c of channels) for (let i = 0; i < n; i++) { const x = c[i] * gain, m = Math.abs(x); c[i] = m < 0.6 ? x : Math.sign(x) * (0.6 + 0.35 * Math.tanh((m - 0.6) / 0.35)); }
  return channels;
}
