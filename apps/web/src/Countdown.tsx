import { useEffect, useReducer } from 'react';

export function Countdown({ endsAt }: { endsAt: number | null }) {
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, []);
  if (endsAt === null) return null;
  const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
  return <span className={left <= 5 ? 'countdown soon' : 'countdown'}>{left} s</span>;
}
