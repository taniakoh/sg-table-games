import type { Ref } from 'react';

/** Drawn for this game on a 24 x 24 grid, as strokes in the colour of the text around them. */
const ICONS = {
  menu: 'M5 7h14M5 12h14M5 17h14',
  close: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  help: 'M8.5 9.2a3.6 3.6 0 1 1 5.6 3c-1.4.9-2.1 1.6-2.1 3.1M12 18.9v.1',
  rules: 'M5 8h7M18 8h1M5 16h1M12 16h7M15 5.5v5M9 13.5v5',
  back: 'M10.5 6l-6 6 6 6M5 12h14.5',
  leave: 'M13 5H6v14h7M10.5 12h9M16 8l4 4-4 4',
  share: 'M12 15V4M8 7.5L12 3.5l4 4M7.5 11H5.5v9.5h13V11h-2',
  sit: 'M12 5.5v13M5.5 12h13',
  start: 'M8.5 5.5v13l10-6.5z',
  settings: 'M10.2 5.5L10.4 2.7L13.6 2.7L13.8 5.5L15.3 6.2L17.4 4.3L19.7 6.6L17.8 8.7L18.5 10.2L21.3 10.4L21.3 13.6L18.5 13.8L17.8 15.3L19.7 17.4L17.4 19.7L15.3 17.8L13.8 18.5L13.6 21.3L10.4 21.3L10.2 18.5L8.7 17.8L6.6 19.7L4.3 17.4L6.2 15.3L5.5 13.8L2.7 13.6L2.7 10.4L5.5 10.2L6.2 8.7L4.3 6.6L6.6 4.3L8.7 6.2zM14.6 12a2.6 2.6 0 1 1-5.2 0a2.6 2.6 0 1 1 5.2 0z',
  soundOn: 'M4.5 9.5v5h3l4.5 4v-13l-4.5 4zM15.5 9.5a4 4 0 0 1 0 5M18 7a7.5 7.5 0 0 1 0 10',
  soundOff: 'M4.5 9.5v5h3l4.5 4v-13l-4.5 4zM15.5 9.5l5 5M20.5 9.5l-5 5',
  hapticsOn: 'M8.5 5h7v14h-7zM11.2 16.3h1.6M5.5 9v6M18.5 9v6M2.8 10.5v3M21.2 10.5v3',
  hapticsOff: 'M8.5 5h7v14h-7zM11.2 16.3h1.6M4 4l16 16',
  musicOn: 'M9 17.5V6.5l9.5-2v11M9 17.5a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0zM18.5 15.5a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0z',
  musicOff: 'M9 17.5V6.5l9.5-2v11M9 17.5a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0zM18.5 15.5a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0zM4 4l16 16',
};

interface Props { icon: keyof typeof ICONS; label: string; className?: string; disabled?: boolean; expanded?: boolean; ref?: Ref<HTMLButtonElement>; onClick: () => void }

export const Icon = ({ icon }: { icon: keyof typeof ICONS }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[icon]} /></svg>;

/** A round button with a picture. `label` is read aloud, and shown when a mouse rests on it. */
export function IconButton({ icon, label, className = '', disabled, expanded, ref, onClick }: Props) {
  return (
    <button ref={ref} className={`icon ${className}`} aria-label={label} title={label} aria-expanded={expanded} disabled={disabled} onClick={onClick}>
      <Icon icon={icon} />
    </button>
  );
}
