import { found, type Call, type Changes } from './changes.js';

/** Tiles, and the food in the lobby, play recordings listed in public/sounds-licence.txt. The rest is made here from noise and tones. */
type Shout = Call['type'];
/** A recording, and the seconds of silence in front of it */
interface Clip { buffer: AudioBuffer; skip: number }
export type Cue = 'discard' | Shout | 'choice' | 'turn' | 'draw' | 'dice' | 'count' | 'dealer' | 'shuffle' | 'deal' | 'flip' | 'touch' | 'tai' | 'pay';

/** What to play when something happens. Everything here can also be seen on the table. */
export function cuesFor(changes: Changes): Cue[] {
  // The deal has its own sounds.
  if (found(changes, 'began')) return [];
  const cues: Cue[] = [];
  const called = found(changes, 'called')?.call.type;
  if (called) cues.push(called);
  for (const f of changes.facts) {
    // A shout covers the tile thrown and the hands shown with it, but you still hear that you have a move.
    if (f.type === 'threw' && !called) cues.push('discard');
    else if (f.type === 'tied') cues.push('draw');
    else if (f.type === 'opened' && !called) cues.push('flip');
    else if (f.type === 'move') cues.push(f.kind);
  }
  return cues;
}

const KEY = 'sound';
/** Kept low, because people are talking over it. */
const VOLUME = 0.22;

let on = read();
let audio: AudioContext | null = null;
const listeners = new Set<() => void>();

/** Storage can be blocked inside Discord. The choice then lasts until the game is closed. */
function read(): boolean {
  try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; }
}

export const soundOn = () => on;
export const onSoundChange = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

export function setSound(value: boolean) {
  on = value;
  try { localStorage.setItem(KEY, value ? 'on' : 'off'); } catch { /* see read() */ }
  listeners.forEach((f) => f());
  if (value) { wake(); play('discard'); }
}

/** Browsers only allow sound after a tap or a key press, and phones can pause it again. */
function wake() {
  if (!on) return;
  audio ??= new AudioContext();
  if (audio.state !== 'running') audio.resume().catch(() => {});
  load(audio);
}
if (typeof window !== 'undefined') for (const type of ['pointerup', 'keydown']) window.addEventListener(type, wake);

const url = (name: string) => new URL(`./sounds/${name}.m4a`, import.meta.url).href;
const recordings = {
  tile: { urls: ['tile-1', 'tile-2', 'tile-3', 'tile-4'].map(url), clips: [] as Clip[], last: -1 },
  set: { urls: ['set-1', 'set-2'].map(url), clips: [] as Clip[], last: -1 },
  bell: { urls: ['bell'].map(url), clips: [] as Clip[], last: -1 },
  plate: { urls: ['plate-1', 'plate-2', 'plate-3'].map(url), clips: [] as Clip[], last: -1 },
  cup: { urls: ['cup-1', 'cup-2'].map(url), clips: [] as Clip[], last: -1 },
  ice: { urls: ['ice'].map(url), clips: [] as Clip[], last: -1 },
};
const files = new Map<string, Promise<ArrayBuffer | null>>();
/** Settles once every recording is ready to play, or has failed */
let loaded: Promise<unknown> | null = null;

/** Gets a recording once. Null if it fails. */
function file(u: string) {
  if (!files.has(u)) files.set(u, fetch(u, { priority: 'low' }).then((res) => (res.ok ? res.arrayBuffer() : null)).catch(() => null));
  return files.get(u)!;
}

/** Gets the recordings ahead of the first tap, so that whatever it does can already be heard. Call it once there is something to see, because on a slow connection they would hold that up. */
export function fetchSounds() {
  if (on) for (const r of Object.values(recordings)) r.urls.forEach(file);
}

/** Settles once the recordings are in, or at once if they are not wanted */
export const soundsLoaded = (): Promise<unknown> => loaded ?? Promise.resolve();

/** docs/music/encode.mjs puts silence in front of each recording. Measured, because browsers may not all cut off the same amount. */
export function silenceIn(samples: Float32Array, rate: number): number {
  const loudest = samples.reduce((most, x) => Math.max(most, Math.abs(x)), 0);
  const starts = samples.findIndex((x) => Math.abs(x) > loudest * 0.02);
  // A few thousandths of a second early, so that nothing is cut off the knock
  return Math.max(0, starts / rate - 0.003);
}

/** A recording that fails to load is left out. With no tiles at all, the made-up clack plays instead. */
function load(a: AudioContext) {
  loaded ??= Promise.all(Object.values(recordings).flatMap((r) => r.urls.map(async (u) => {
    const data = await file(u);
    if (data) await a.decodeAudioData(data).then((buffer) => { r.clips.push({ buffer, skip: silenceIn(buffer.getChannelData(0), buffer.sampleRate) }); }, () => {});
  })));
}

/** Any clip but the one just played, so that two in a row never sound the same. */
export function pick(count: number, last: number, random = Math.random()): number {
  if (count < 2 || last < 0) return Math.floor(random * count);
  const i = Math.floor(random * (count - 1));
  return i < last ? i : i + 1;
}

/** Plays a recording at a slightly different speed each time, except the bell, which has one pitch. False if none has loaded. */
function recorded(a: AudioContext, at: number, kind: keyof typeof recordings, level: number, speed = 1): boolean {
  const r = recordings[kind];
  if (!r.clips.length) return false;
  r.last = pick(r.clips.length, r.last);
  const source = a.createBufferSource();
  const { buffer, skip } = r.clips[r.last]!;
  source.buffer = buffer;
  source.playbackRate.value = speed * (kind === 'bell' ? 1 : 0.97 + Math.random() * 0.06);
  const gain = a.createGain();
  gain.gain.value = level * VOLUME;
  source.connect(gain).connect(a.destination);
  source.start(at, skip);
  return true;
}

/** One hard tile hitting a stone table: a burst of filtered noise and a short knock. */
function clack(a: AudioContext, at: number, pitch: number, level = 1) {
  noise(a, at, 0.05, pitch, 2.2 * level);
  tone(a, at, pitch * 0.42, 0.04, 0.5 * level);
}

/** A burst of noise around one pitch, which can slide to another. It dies away quickly, or swells up to its end. */
function noise(a: AudioContext, at: number, length: number, pitch: number, level: number, { to = pitch, swell = false } = {}) {
  const buffer = a.createBuffer(1, Math.ceil(a.sampleRate * length), a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    const x = i / data.length;
    data[i] = (Math.random() * 2 - 1) * (swell ? x * x * Math.min(1, (1 - x) * 8) : (1 - x) ** 6);
  }
  const source = a.createBufferSource();
  source.buffer = buffer;
  const filter = a.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 1.4;
  filter.frequency.setValueAtTime(pitch, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + length);
  const gain = a.createGain();
  gain.gain.value = level * VOLUME;
  source.connect(filter).connect(swell ? gain : fade(a, at, length, level));
  if (swell) gain.connect(a.destination);
  source.start(at);
}

/** Seconds until the tile of a call lands, and until its word does. Both follow callout.css. */
const LANDS = 0.26;
const SLAMS = 0.4;
/** What each call plays as its word lands, so that you know it without looking: notes in hertz, and how far apart. Chi climbs like its tiles, and pong and gang repeat one note for each tile. */
const TUNES: Record<Shout, { notes: number[]; apart: number; gong: number }> = {
  chi: { notes: [523, 587, 659], apart: 0.08, gong: 0 },
  pong: { notes: [392, 392, 392], apart: 0.1, gong: 0 },
  gang: { notes: [330, 330, 330, 330], apart: 0.09, gong: 0.6 },
  hu: { notes: [523, 659, 784, 1047], apart: 0.11, gong: 1 },
};

/** A call, in time with its cut-in: a rush of air, the tile landing, then the word slamming down with its tune. */
function shout(a: AudioContext, at: number, type: Shout) {
  noise(a, at, LANDS, 500, 1.6, { to: 2600, swell: true });
  if (!recorded(a, at + LANDS, 'set', 2.2)) [0, 0.05, 0.09].forEach((d, i) => clack(a, at + LANDS + d, 2000 + i * 350, 0.8));
  const slam = at + SLAMS;
  // The high knock carries on phones, whose speakers leave out the low thump.
  tone(a, slam, 190, 0.3, 1.7, 48);
  noise(a, slam, 0.16, 700, 3);
  const { notes, apart, gong } = TUNES[type];
  notes.forEach((f, i) => {
    const end = i === notes.length - 1;
    tone(a, slam + 0.04 + i * apart, f, end ? 0.5 : 0.2, end ? 0.8 : 0.6);
    tone(a, slam + 0.04 + i * apart, f * 2, end ? 0.3 : 0.12, 0.25);
  });
  // A struck gong rings at several pitches that do not quite agree, and the high ones die first.
  if (gong) [1, 1.48, 2.09, 2.74, 3.6].forEach((k, i) => tone(a, slam + 0.03, 165 * k, (3.2 - i * 0.5) * (0.5 + gong / 2), gong * (0.4 - i * 0.06)));
}

/** A plain note, which can fall to another pitch */
function tone(a: AudioContext, at: number, frequency: number, length: number, level: number, to = frequency) {
  const o = a.createOscillator();
  o.type = 'triangle';
  o.frequency.setValueAtTime(frequency, at);
  if (to !== frequency) o.frequency.exponentialRampToValueAtTime(to, at + length);
  o.connect(fade(a, at, length, level));
  o.start(at);
  o.stop(at + length);
}

function fade(a: AudioContext, at: number, length: number, level: number) {
  const gain = a.createGain();
  gain.gain.setValueAtTime(level * VOLUME, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  gain.connect(a.destination);
  return gain;
}

/** Seconds between touches, so that sweeping along the hand ripples, and how long they keep out of the way of any other sound */
const TOUCH_GAP = 0.05;
const TOUCH_WAIT = 0.3;
let touchFrom = 0;

/** What can be put on the table in the lobby */
export type Dish = 'kopi' | 'tehPeng' | 'toast' | 'eggs';
/** Each dish as it lands: the recording, how loud, and how fast. A cup is smaller than the plate that was recorded, so it is sped up. */
const DISHES: Record<Dish, [kind: 'cup' | 'ice' | 'plate', level: number, speed: number]> = {
  kopi: ['cup', 1.4, 1.15], tehPeng: ['ice', 1.4, 1], toast: ['plate', 1.6, 1], eggs: ['plate', 1.6, 1],
};
/** Seconds from the bell until the drink stops sliding, and the plate. Both follow the serving animations in style.css. */
const DRINK = 0.6, PLATE = 1.15;
/** People trying out seats would otherwise ring the bell again and again. */
const BELL_GAP = 2.5;
/** Seconds that an order waits for sound to start. Any later and it would no longer match what you see. */
const LATE = 0.5;
let bellFrom = 0;

/** Sitting down can be your first tap, and sound only starts then. Gives the sound, and how many seconds that took, or null if it is off or too late. */
async function ready(): Promise<{ a: AudioContext; late: number } | null> {
  const a = audio;
  if (!on || !a) return null;
  const asked = performance.now();
  await Promise.all([a.resume(), loaded]).catch(() => {});
  const late = (performance.now() - asked) / 1000;
  return !on || a.state !== 'running' || late > LATE ? null : { a, late };
}

/** Seconds until the first START tile lands face down, and until the first has turned over, then the time between tiles. They follow the START animations in style.css. */
const DROPS = { first: 0.26, apart: 0.05 }, TURNS = { first: 0.72, apart: 0.09 };

/** The START tiles: a quick rattle as they drop, then a clack as each is turned over. */
export async function layStart() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const sound = await ready();
  if (!sound) return;
  const { a, late } = sound;
  for (let i = 0; i < 5; i++) {
    for (const [{ first, apart }, level, speed] of [[DROPS, 0.6, 1.2], [TURNS, 1.3, 1]] as const) {
      const wait = first + i * apart - late;
      if (wait >= 0) recorded(a, a.currentTime + wait, 'tile', level, speed);
    }
  }
}

/** Order up: the bell on the counter, then each dish as it slides over and lands. */
export async function serve(dishes: Dish[]) {
  const sound = await ready();
  if (!sound) return;
  const { a, late } = sound;
  const t = a.currentTime + 0.01;
  if (t >= bellFrom) { [0, 0.17].forEach((d, i) => recorded(a, t + d, 'bell', 1.5 - i * 0.4)); bellFrom = t + BELL_GAP; }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const dish of dishes) {
    const [kind, level, speed] = DISHES[dish];
    recorded(a, t + (kind === 'plate' ? PLATE : DRINK) - late, kind, level, speed);
  }
}

/** Your points slamming down: a tile on the table, higher at every hit, and a whole set with a thump under it for the last. With no hit it is the soft tap as they drop into your label. */
export function knock(hit?: number, last = false) {
  const a = audio;
  if (!on || !a || a.state !== 'running') return;
  const t = a.currentTime + 0.01;
  const [speed, level] = hit === undefined ? [1.5, 0.5] : [1 + hit * 0.13, 1.3];
  if (!recorded(a, t, 'tile', level, speed)) tone(a, t, 520 * speed, 0.07, level * 0.6, 380 * speed);
  if (!last) return;
  recorded(a, t, 'set', 1.9);
  tone(a, t, 190, 0.25, 1.2, 55);
}

export function play(cue: Cue) {
  const a = audio;
  if (!on || !a || a.state !== 'running') return;
  const t = a.currentTime + 0.01;
  if (cue === 'touch' && t < touchFrom) return;
  touchFrom = t + (cue === 'touch' ? TOUCH_GAP : cue in TUNES ? SLAMS + TOUCH_WAIT : TOUCH_WAIT);
  switch (cue) {
    case 'discard': return recorded(a, t, 'tile', 2.2) || clack(a, t, 2400 + Math.random() * 500);
    // The mouse over a tile in your hand: the same tiles, but soft and a little higher
    case 'touch': return recorded(a, t, 'tile', 0.45, 1.25) || clack(a, t, 3200, 0.2);
    case 'chi': case 'pong': case 'gang': case 'hu': return shout(a, t, cue);
    // Quick and light, because a claim runs out soon
    case 'choice': return [[0.12, 660], [0.24, 880]].forEach(([d, f]) => tone(a, t + d, f, 0.22, 0.7));
    // The bell on a kopitiam counter: struck twice, louder than the tiles, and slow to fade
    case 'turn':
      return [0.14, 0.36].forEach((d) => [[1047, 1], [2093, 0.45], [3140, 0.2]].forEach(([f, level]) => tone(a, t + d, f, 0.7, level)));
    // Two dice bouncing to a stop, in time with dice.css
    case 'dice': return [0.3, 0.42, 0.52, 0.6, 0.72, 0.8, 0.98].forEach((d, i) => clack(a, t + d, 3000 + (i % 3) * 450, 0.7 - i * 0.07));
    // Counting round the table: a light tap for each player, then a hard one for the dealer
    case 'count': return recorded(a, t, 'tile', 0.8, 1.3) || clack(a, t, 3300, 0.35);
    case 'dealer': return recorded(a, t, 'tile', 2.4, 0.85) || clack(a, t, 1900, 1);
    // One push of the heap: a few tiles knocking together, never in the same rhythm. Deal.tsx repeats it, so that a skip stops it.
    case 'shuffle':
      return [0, 0.03, 0.06].forEach((d) => {
        const at = t + d + Math.random() * 0.03;
        const level = 0.5 + Math.random() * 0.6;
        if (!recorded(a, at, 'tile', level, 0.9 + Math.random() * 0.4)) clack(a, at, 2200 + Math.random() * 1400, level * 0.45);
      });
    // A handful of tiles put down in front of someone
    case 'deal': return recorded(a, t, 'tile', 0.9, 0.95) || clack(a, t, 2100 + Math.random() * 400, 0.4);
    // Everyone's hands turning face up together, softly, as the faces come round in result.css
    case 'flip': return recorded(a, t + 0.2, 'set', 1) || [0, 0.04, 0.07].forEach((d, i) => clack(a, t + 0.2 + d, 2000 + i * 350, 0.4));
    // Yours only, and quiet, because a call or a tile has only just sounded: two notes up for tai, and one low one for paying
    case 'tai': return [[0, 784], [0.09, 1175]].forEach(([d, f]) => tone(a, t + d, f, 0.25, 0.5));
    case 'pay': return tone(a, t, 262, 0.22, 0.45, 196);
    case 'draw': return [[0, 392], [0.18, 330]].forEach(([d, f]) => tone(a, t + d, f, 0.4, 0.45));
  }
}
