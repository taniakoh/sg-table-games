import { useSyncExternalStore } from 'react';
import { IconButton } from './Icon.js';
import { musicOn, onMusicChange, setMusic } from './music.js';

export function MusicButton() {
  const on = useSyncExternalStore(onMusicChange, musicOn);
  return <IconButton icon={on ? 'musicOn' : 'musicOff'} label={on ? 'Turn music off' : 'Turn music on'} onClick={() => setMusic(!on)} />;
}
