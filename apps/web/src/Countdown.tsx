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

export function Countdown({ endsAt }: { endsAt: number | null }) {
  const left = useTimeLeft(endsAt);
  if (left === null) return null;
  return <span className={left <= SOON ? 'countdown soon' : 'countdown'}>{Math.ceil(left / 1000)} s</span>;
}

/** The time left as a ring round someone's picture. */
export function TimeRing({ endsAt, total }: { endsAt: number | null; total: number | null }) {
  const left = useTimeLeft(endsAt);
  const share = left === null ? 1 : Math.min(1, left / (total ?? (left || 1)));
  return <span className={left !== null && left <= SOON ? 'timer soon' : 'timer'} style={{ '--t': share } as CSSProperties} aria-hidden="true" />;
}

/** The time left as a bar, with the seconds written beside `children` once there are few. */
export function TimeBar({ endsAt, total, children }: { endsAt: number | null; total: number | null; children: ReactNode }) {
  const left = useTimeLeft(endsAt);
  const soon = left !== null && left <= SOON;
  return (
    <>
      <p className="prompt">{children}{soon && <> <span className="countdown soon">{Math.ceil(left / 1000)} s</span></>}</p>
      {left !== null && (
        <span className={soon ? 'time soon' : 'time'}><i style={{ width: `${Math.min(100, (left / (total ?? left)) * 100)}%` }} /></span>
      )}
    </>
  );
}
