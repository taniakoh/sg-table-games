import { useEffect, useState, type ComponentProps } from 'react';
import { IconButton } from './Icon.js';
import { canShare, copyLink, shareLink, showCode } from './link.js';

/** What friends type to join, and buttons that copy the link or send it */
export function TableCode({ code }: { code: string }) {
  return (
    <span className="table-code">
      <small>Table code</small>{' '}
      <span aria-hidden="true">{showCode(code)}</span>
      {/* One character at a time, or it is read as a word */}
      <span className="announcement">{[...code].join(' ')}</span>
      <span className="ways">
        <LinkButton icon="link" label="Copy link" send={copyLink} />
        {canShare() && <LinkButton icon="share" label="Share link" send={() => shareLink(code)} />}
      </span>
    </span>
  );
}

interface Props extends Pick<ComponentProps<typeof IconButton>, 'icon' | 'label'> { /** Answers what to say about it, if anything */ send: () => Promise<string | null> }

/** What it says floats up from the button itself. */
function LinkButton({ icon, label, send }: Props) {
  const [said, setSaid] = useState<{ words: string; at: number } | null>(null);
  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(null), 1600);
    return () => clearTimeout(timer);
  }, [said]);
  const press = async () => {
    const words = await send();
    if (words) setSaid({ words, at: Date.now() });
  };
  return (
    <span className="way">
      <IconButton icon={icon} label={label} onClick={press} />
      <span className="said" role="status">{said && <span key={said.at}>{said.words}</span>}</span>
    </span>
  );
}
