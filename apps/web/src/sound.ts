import type { PlayerView } from '@sg-table-games/mahjong';

/** Discards and claims play recordings of real tiles, credited in public/sounds-licence.txt. The rest is made here from noise and tones. */
export type Cue = 'discard' | 'claim' | 'choice' | 'turn' | 'win' | 'draw' | 'dice' | 'touch';

const tilesClaimed = (g: PlayerView) => g.seats.reduce((n, s) => n + s.melds.reduce((m, set) => m + (set.tiles.length || 4), 0), 0);

/** What to play when the view changes. Everything here can also be seen on the table. */
export function cuesFor(was: PlayerView | null, now: PlayerView | null): Cue[] {
  if (!was || !now || was.version === now.version) return [];
  if (now.result) return was.result ? [] : [now.result.type === 'win' ? 'win' : 'draw'];
  if (was.result) return [];
  const cues: Cue[] = [];
  if (tilesClaimed(now) > tilesClaimed(was)) cues.push('claim');
  else if (now.latestDiscard !== null && now.latestDiscard !== was.latestDiscard) cues.push('discard');
  const yours = (g: PlayerView) => g.phase === 'turn' && g.turn === g.you;
  // Your turn also starts straight after you pass. After you take a tile it needs no chime, because you just moved.
  if (now.legal.length && yours(now)) {
    if (!was.legal.length || (!yours(was) && !cues.includes('claim'))) cues.push('turn');
  } else if (now.legal.length && !was.legal.length) cues.push('choice');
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

const url = (name: string) => new URL(`./sounds/${name}.wav`, import.meta.url).href;
const recordings = {
  tile: { urls: ['tile-1', 'tile-2', 'tile-3', 'tile-4'].map(url), clips: [] as AudioBuffer[], last: -1 },
  set: { urls: ['set-1', 'set-2'].map(url), clips: [] as AudioBuffer[], last: -1 },
};
let loading = false;

/** A recording that fails to load is left out. With none at all, the made-up clack plays instead. */
function load(a: AudioContext) {
  if (loading) return;
  loading = true;
  for (const r of Object.values(recordings)) for (const u of r.urls) {
    fetch(u).then((res) => { if (!res.ok) throw new Error(`${res.status}`); return res.arrayBuffer(); })
      .then((data) => a.decodeAudioData(data)).then((clip) => { r.clips.push(clip); }).catch(() => {});
  }
}

/** Any clip but the one just played, so that two in a row never sound the same. */
export function pick(count: number, last: number, random = Math.random()): number {
  if (count < 2 || last < 0) return Math.floor(random * count);
  const i = Math.floor(random * (count - 1));
  return i < last ? i : i + 1;
}

/** Plays a recording at a slightly different speed each time. False if none has loaded. */
function recorded(a: AudioContext, at: number, kind: keyof typeof recordings, level: number, speed = 1): boolean {
  const r = recordings[kind];
  if (!r.clips.length) return false;
  r.last = pick(r.clips.length, r.last);
  const source = a.createBufferSource();
  source.buffer = r.clips[r.last]!;
  source.playbackRate.value = speed * (0.97 + Math.random() * 0.06);
  const gain = a.createGain();
  gain.gain.value = level * VOLUME;
  source.connect(gain).connect(a.destination);
  source.start(at);
  return true;
}

/** One hard tile hitting a stone table: a burst of filtered noise and a short knock. */
function clack(a: AudioContext, at: number, pitch: number, level = 1) {
  const noise = a.createBuffer(1, Math.ceil(a.sampleRate * 0.05), a.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 6;
  const source = a.createBufferSource();
  source.buffer = noise;
  const filter = a.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = pitch;
  filter.Q.value = 1.4;
  source.connect(filter).connect(fade(a, at, 0.05, 2.2 * level));
  source.start(at);
  tone(a, at, pitch * 0.42, 0.04, 0.5 * level);
}

function tone(a: AudioContext, at: number, frequency: number, length: number, level: number) {
  const o = a.createOscillator();
  o.type = 'triangle';
  o.frequency.value = frequency;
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

export function play(cue: Cue) {
  const a = audio;
  if (!on || !a || a.state !== 'running') return;
  const t = a.currentTime + 0.01;
  if (cue === 'touch' && t < touchFrom) return;
  touchFrom = t + (cue === 'touch' ? TOUCH_GAP : TOUCH_WAIT);
  switch (cue) {
    case 'discard': return recorded(a, t, 'tile', 2.2) || clack(a, t, 2400 + Math.random() * 500);
    // The mouse over a tile in your hand: the same tiles, but soft and a little higher
    case 'touch': return recorded(a, t, 'tile', 0.45, 1.25) || clack(a, t, 3200, 0.2);
    case 'claim': return recorded(a, t, 'set', 2.5) || [0, 0.07, 0.13].forEach((d, i) => clack(a, t + d, 2000 + i * 350, 0.8));
    // Quick and light, because a claim runs out soon
    case 'choice': return [[0.12, 660], [0.24, 880]].forEach(([d, f]) => tone(a, t + d, f, 0.22, 0.7));
    // The bell on a kopitiam counter: struck twice, louder than the tiles, and slow to fade
    case 'turn':
      return [0.14, 0.36].forEach((d) => [[1047, 1], [2093, 0.45], [3140, 0.2]].forEach(([f, level]) => tone(a, t + d, f, 0.7, level)));
    case 'win':
      [523, 659, 784, 1047].forEach((f, i) => tone(a, t + 0.15 + i * 0.11, f, 0.45, 0.5));
      return [0, 0.05, 0.09].forEach((d) => clack(a, t + d, 1900, 0.8));
    // Two dice bouncing to a stop, in time with dice.css
    case 'dice': return [0.3, 0.42, 0.52, 0.6, 0.72, 0.8, 0.98].forEach((d, i) => clack(a, t + d, 3000 + (i % 3) * 450, 0.7 - i * 0.07));
    case 'draw': return [[0, 392], [0.18, 330]].forEach(([d, f]) => tone(a, t + d, f, 0.4, 0.45));
  }
}
