import type { Ref } from 'react';
import IconAdjustmentsHorizontal from '@tabler/icons-react/icons/IconAdjustmentsHorizontal';
import IconArrowLeft from '@tabler/icons-react/icons/IconArrowLeft';
import IconDeviceMobileOff from '@tabler/icons-react/icons/IconDeviceMobileOff';
import IconDeviceMobileVibration from '@tabler/icons-react/icons/IconDeviceMobileVibration';
import IconLink from '@tabler/icons-react/icons/IconLink';
import IconLogout from '@tabler/icons-react/icons/IconLogout';
import IconMenu2 from '@tabler/icons-react/icons/IconMenu2';
import IconMusic from '@tabler/icons-react/icons/IconMusic';
import IconMusicOff from '@tabler/icons-react/icons/IconMusicOff';
import IconPlus from '@tabler/icons-react/icons/IconPlus';
import IconQuestionMark from '@tabler/icons-react/icons/IconQuestionMark';
import IconSettings from '@tabler/icons-react/icons/IconSettings';
import IconShare from '@tabler/icons-react/icons/IconShare';
import IconVolume from '@tabler/icons-react/icons/IconVolume';
import IconVolumeOff from '@tabler/icons-react/icons/IconVolumeOff';
import IconX from '@tabler/icons-react/icons/IconX';

/** From Tabler Icons (MIT), all in the same line style. Each comes from its own file, because the whole library is thousands of them. */
const ICONS = {
  menu: IconMenu2,
  close: IconX,
  help: IconQuestionMark,
  rules: IconAdjustmentsHorizontal,
  back: IconArrowLeft,
  leave: IconLogout,
  link: IconLink,
  share: IconShare,
  sit: IconPlus,
  settings: IconSettings,
  soundOn: IconVolume,
  soundOff: IconVolumeOff,
  hapticsOn: IconDeviceMobileVibration,
  hapticsOff: IconDeviceMobileOff,
  musicOn: IconMusic,
  musicOff: IconMusicOff,
};

interface Props { icon: keyof typeof ICONS; label: string; className?: string; disabled?: boolean; expanded?: boolean; ref?: Ref<HTMLButtonElement>; onClick: () => void }

export function Icon({ icon }: { icon: keyof typeof ICONS }) {
  const Picture = ICONS[icon];
  return <Picture aria-hidden="true" />;
}

/** A round button with a picture. `label` is read aloud, and shown when a mouse rests on it. */
export function IconButton({ icon, label, className = '', disabled, expanded, ref, onClick }: Props) {
  return (
    <button ref={ref} className={`icon ${className}`} aria-label={label} title={label} aria-expanded={expanded} disabled={disabled} onClick={onClick}>
      <Icon icon={icon} />
    </button>
  );
}
