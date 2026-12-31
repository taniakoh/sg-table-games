import { useRef, useSyncExternalStore } from 'react';
import { canBuzz, hapticsOn, onHapticsChange, setHaptics } from './haptics.js';
import { Icon, IconButton } from './Icon.js';
import { musicOn, onMusicChange, setMusic } from './music.js';
import { onSoundChange, setSound, soundOn } from './sound.js';

interface SwitchProps { name: string; icon: 'music' | 'sound' | 'haptics'; read: () => boolean; listen: (f: () => void) => () => void; set: (on: boolean) => void }

function Switch({ name, icon, read, listen, set }: SwitchProps) {
  const on = useSyncExternalStore(listen, read);
  return (
    <button role="switch" aria-checked={on} onClick={() => set(!on)}>
      <Icon icon={`${icon}${on ? 'On' : 'Off'}`} />
      <span>{name}</span>
      <i aria-hidden="true" />
    </button>
  );
}

/** What each player picks for themselves, kept on their own device. The rules for the whole table are in Rules.tsx. */
export function Settings() {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  return (
    <>
      <IconButton icon="settings" label="Settings" onClick={() => dialog.current?.showModal()} />
      {/* Escape closes only this, not the menu behind it. The dialog itself is only hit by a tap outside the panel. */}
      <dialog
        ref={dialog}
        className="settings"
        aria-labelledby="settings"
        onKeyDown={(e) => { if (e.key === 'Escape') e.stopPropagation(); }}
        onClick={(e) => { if (e.target === e.currentTarget) close(); }}
      >
        <div>
          <header>
            <h2 id="settings">Settings</h2>
            <IconButton icon="close" label="Close settings" onClick={close} />
          </header>
          <Switch name="Music" icon="music" read={musicOn} listen={onMusicChange} set={setMusic} />
          <Switch name="Sound" icon="sound" read={soundOn} listen={onSoundChange} set={setSound} />
          {canBuzz && <Switch name="Vibration" icon="haptics" read={hapticsOn} listen={onHapticsChange} set={setHaptics} />}
        </div>
      </dialog>
    </>
  );
}
