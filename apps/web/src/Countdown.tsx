import { useEffect, useReducer, type CSSProperties, type ReactNode } from 'react';

/** Milliseconds until `endsAt`, kept up to date. */
function useTimeLeft(endsAt: number | null): number | null {
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, []);
  return endsAt === null ? null : Math.max(0, endsAt - Date.now());
}

const SOON = 5000;
const LAST = 3000;

/** Shows `children` once this many milliseconds are left, and `before` until then. */
export function WhenLeft({ endsAt, ms, before, children }: { endsAt: number | null; ms: number; before: ReactNode; children: ReactNode }) {
  const left = useTimeLeft(endsAt);
  return left !== null && left <= ms ? children : before;
}

/** In words, for the result screen */
export function NextHand({ endsAt }: { endsAt: number | null }) {
  const left = useTimeLeft(endsAt);
  return <span className={left !== null && left <= SOON ? 'next soon' : 'next'}>Next hand{left !== null && <> in <b>{Math.ceil(left / 1000)}</b></>}</span>;
}

const share = (left: number | null, total: number | null) => (left === null ? 1 : Math.min(1, left / (total ?? (left || 1))));

/** The time left as a ring round someone's picture. The last seconds are written over it. */
export function TimeRing({ endsAt, total }: { endsAt: number | null; total: number | null }) {
  const left = useTimeLeft(endsAt);
  const soon = left !== null && left <= SOON;
  return (
    <>
      <span className={soon ? 'timer soon' : 'timer'} style={{ '--t': share(left, total) } as CSSProperties} aria-hidden="true" />
      {soon && <b className="seconds" aria-hidden="true">{Math.ceil(left / 1000)}</b>}
    </>
  );
}

const Sheet = ({ seconds }: { seconds: number }) => (
  <>
    <path d="M11 20H89V104L11 105Z" />
    <text x="50" y={seconds > 9 ? 80 : 84} textAnchor="middle" className={seconds > 9 ? 'two' : undefined}>{seconds}</text>
  </>
);

/**
 * The seconds left on a tear-off calendar, like the one on a kopitiam wall. The pad gets thinner, and the last few
 * sheets are printed in red, as holidays are, and torn off one by one. Then the sign it hangs on shakes.
 */
export function Clock({ endsAt, total }: { endsAt: number | null; total: number | null }) {
  const left = useTimeLeft(endsAt);
  if (left === null) return null;
  const seconds = Math.ceil(left / 1000);
  const soon = left <= SOON;
  return (
    <span className={`clock${soon ? ' soon' : ''}${left <= LAST ? ' last' : ''}`} role="timer" aria-label={`${seconds} seconds left`}>
      <svg viewBox="0 0 100 118" aria-hidden="true">
        {Array.from({ length: Math.ceil(share(left, total) * 3) }, (_, i) => <path key={i} className="pad" d={`M12 40H90V${105 + i * 4}L11 ${106 + i * 4}Z`} />).reverse()}
        <Sheet seconds={seconds} />
        {/* A new element each second, so that each one is torn off */}
        {soon && <g key={seconds} className="torn"><Sheet seconds={seconds + 1} /></g>}
        <path className="top" d="M8 8L92 6V30H8Z" />
        <circle cx="29" cy="18" r="4" /><circle cx="71" cy="17" r="4" />
      </svg>
    </span>
  );
}
