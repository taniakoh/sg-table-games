import { useEffect, useState } from 'react';
import { IconButton } from './Icon.js';
import { shareTable, showCode } from './link.js';

/** What friends type to join, and a button that sends them the link and the code */
export function TableCode({ code }: { code: string }) {
  const [said, setSaid] = useState<{ words: string; at: number } | null>(null);
  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(null), 1600);
    return () => clearTimeout(timer);
  }, [said]);
  const share = async () => {
    const words = await shareTable(code);
    if (words) setSaid({ words, at: Date.now() });
  };
  return (
    <span className="table-code">
      <small>Table code</small>{' '}
      <span aria-hidden="true">{showCode(code)}</span>
      {/* One character at a time, or it is read as a word */}
      <span className="announcement">{[...code].join(' ')}</span>
      <span className="share">
        <IconButton icon="share" label="Send your friends the link and code" onClick={share} />
        <span className="shared" role="status">{said && <span key={said.at}>{said.words}</span>}</span>
      </span>
    </span>
  );
}
