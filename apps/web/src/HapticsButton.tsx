import { useSyncExternalStore } from 'react';
import { IconButton } from './Icon.js';
import { canBuzz, hapticsOn, onHapticsChange, setHaptics } from './haptics.js';

/** Only on phones that can vibrate */
export function HapticsButton() {
  const on = useSyncExternalStore(onHapticsChange, hapticsOn);
  if (!canBuzz) return null;
  return <IconButton icon={on ? 'hapticsOn' : 'hapticsOff'} label={on ? 'Turn vibration off' : 'Turn vibration on'} onClick={() => setHaptics(!on)} />;
}
