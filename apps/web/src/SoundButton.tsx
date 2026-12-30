import { useSyncExternalStore } from 'react';
import { onSoundChange, setSound, soundOn } from './sound.js';

export function SoundButton() {
  const on = useSyncExternalStore(onSoundChange, soundOn);
  return <button onClick={() => setSound(!on)}>{on ? 'Sound on' : 'Sound off'}</button>;
}
