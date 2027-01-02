import { soundsLoaded } from './sound.js';

/** Radio Cha-Cha, looped quietly under the game. The notes and the script that made it are in docs/music. */
const KEY = 'music';
/** Well under the tiles and the bell, because people are talking. */
const VOLUME = 0.12;
/** The file has half a second of the loop repeated at each end, so the padding an encoder adds never falls inside the loop. */
const LOOP_START = 0.25;
const LOOP_LENGTH = 4704000 / 44100;

const file = new URL('./music/radio-cha-cha.m4a', import.meta.url).href;

/** On to begin with, except for someone who has already turned the game's sound off. */
export const startsOn = (music: string | null, sound: string | null) => (music ? music === 'on' : sound !== 'off');

let on = read();
let audio: AudioContext | null = null;
let loading = false;
const listeners = new Set<() => void>();

/** Storage can be blocked inside Discord. The choice then lasts until the game is closed. */
function read(): boolean {
  try { return startsOn(localStorage.getItem(KEY), localStorage.getItem('sound')); } catch { return true; }
}

export const musicOn = () => on;
export const onMusicChange = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

export function setMusic(value: boolean) {
  on = value;
  try { localStorage.setItem(KEY, value ? 'on' : 'off'); } catch { /* see read() */ }
  listeners.forEach((f) => f());
  update();
}

/** Plays or pauses. Pausing keeps its place, and stops it draining a phone while the game is hidden. */
function update() {
  if (!on || document.hidden) { audio?.suspend().catch(() => {}); return; }
  // Only a tap or a key press may start it, so coming back to the page is not enough to make one.
  if (!audio) return;
  if (audio.state !== 'running') audio.resume().catch(() => {});
  load(audio);
}

/** The sounds of the game come first, because this is much larger. If the file fails to load, the next tap tries again. */
function load(a: AudioContext) {
  if (loading) return;
  loading = true;
  soundsLoaded().then(() => fetch(file)).then((res) => { if (!res.ok) throw new Error(`${res.status}`); return res.arrayBuffer(); })
    .then((data) => a.decodeAudioData(data)).then((clip) => {
      const source = a.createBufferSource();
      source.buffer = clip;
      source.loop = true;
      source.loopStart = LOOP_START;
      source.loopEnd = LOOP_START + LOOP_LENGTH;
      const gain = a.createGain();
      gain.gain.setValueAtTime(0, a.currentTime);
      gain.gain.linearRampToValueAtTime(VOLUME, a.currentTime + 2);
      source.connect(gain).connect(a.destination);
      source.start(0, LOOP_START);
    }).catch(() => { loading = false; });
}

if (typeof window !== 'undefined') {
  const wake = () => { if (on) audio ??= new AudioContext(); update(); };
  // `click` comes last, so the button that turns music on has already done so.
  for (const type of ['pointerup', 'keydown', 'click']) window.addEventListener(type, wake);
  document.addEventListener('visibilitychange', update);
}
