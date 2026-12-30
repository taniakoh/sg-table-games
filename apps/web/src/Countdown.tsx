import { useEffect, useReducer, type CSSProperties } from 'react';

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

export function Countdown({ endsAt }: { endsAt: number | null }) {
  const left = useTimeLeft(endsAt);
  if (left === null) return null;
  return <span className={left <= SOON ? 'countdown soon' : 'countdown'}>{Math.ceil(left / 1000)} s</span>;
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

/** The seconds left on a clock face, with a ring that runs down. It turns red for the last few, then shakes the sign it is on. */
export function Clock({ endsAt, total }: { endsAt: number | null; total: number | null }) {
  const left = useTimeLeft(endsAt);
  if (left === null) return null;
  const seconds = Math.ceil(left / 1000);
  return (
    <span className={`clock${left <= SOON ? ' soon' : ''}${left <= LAST ? ' last' : ''}`} style={{ '--t': share(left, total) } as CSSProperties} role="timer">
      {/* A new element each second, so that each one beats */}
      <b key={seconds}>{seconds}</b>
    </span>
  );
}
