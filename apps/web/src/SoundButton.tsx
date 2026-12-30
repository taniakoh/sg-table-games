import { useSyncExternalStore } from 'react';
import { IconButton } from './Icon.js';
import { onSoundChange, setSound, soundOn } from './sound.js';

export function SoundButton() {
  const on = useSyncExternalStore(onSoundChange, soundOn);
  return <IconButton icon={on ? 'soundOn' : 'soundOff'} label={on ? 'Turn sound off' : 'Turn sound on'} onClick={() => setSound(!on)} />;
}
