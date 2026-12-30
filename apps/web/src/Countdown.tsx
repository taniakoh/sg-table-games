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

/** Cheap pulp paper: a wavy cut edge, a corner curling up, and fibres in it. The ink has missed a few spots. */
const Sheet = ({ seconds }: { seconds: number }) => (
  <>
    <path d="M11 20H89V90L76 104L52 103.4L31 105.2L11 104.6Z" />
    <path className="shade" d="M12.5 31H87.5V37L74 35.5L58 37.5L41 35.5L26 37.5L12.5 36Z" />
    <path className="fibres" d="M18 46l6 2M80 43l-4 4M21 71l3 6M84 66l-5-2M17 92l7-2M38 97l6 1M62 95l5-3M50 42l5-1M79 80l3 4M31 43l-2 3" />
    <text x="50" y={seconds > 9 ? 80 : 84} textAnchor="middle" className={seconds > 9 ? 'two' : undefined}>{seconds}</text>
    <path className="missed" d="M35 58l3 1-1 2zM47 50l2 2-3 1zM60 63l3-1v3zM43 74l2 2-3 1zM56 79l3 1-2 2zM66 53l2 2-2 1zM52 66l2 1-1 2zM32 71l2 1-2 2z" />
    <path className="curl" d="M89 90L76 104L74 88.5Z" />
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
        {/* Stubs of the sheets already gone, and chips in the red paint */}
        <path className="stubs" d="M9 30H91L88 34L82 32L77 35L69 32L63 34L55 32L49 35L41 32L34 34L27 32L20 35L14 32L10 34Z" />
        <path className="chips" d="M8 24l5 2-2 4H8zM44 6.9l8-.2-3 3.3zM92 10l-4 2 4 4zM60 26l4-1 1 2zM18 12l3-1-1 2zM81 24l3 1-2 2z" />
        <path className="shine" d="M14 11.5L38 10.9M46 14L56 13.7" />
        <circle cx="29" cy="18" r="4" /><circle cx="71" cy="17" r="4" />
      </svg>
    </span>
  );
}
