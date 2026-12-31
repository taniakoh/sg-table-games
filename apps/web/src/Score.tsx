import { useLayoutEffect, useRef, useState } from 'react';

/** Milliseconds for the number to roll to its new value, and for the label to bounce or shake */
const ROLL_TIME = 450;
const KICK_TIME = 380;

/** What the label shows while it rolls. Fast at first, then slower, so that the last few can be read. */
export function rolled(from: number, to: number, ms: number): number {
  const done = Math.min(1, Math.max(0, ms / ROLL_TIME));
  return from + Math.round((to - from) * (1 - (1 - done) ** 3));
}

interface Props { /** What they really have */ points: number; /** Points still on their way across the table, which the label must not give away */ coming: number }

/** Someone's points on a label under their name. It bounces as points land and shakes as they leave. */
export function Score({ points, coming }: Props) {
  const to = points - coming;
  const el = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(to);
  const last = useRef(shown);
  last.current = shown;
  useLayoutEffect(() => {
    const from = last.current;
    if (from === to) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setShown(to); return; }
    el.current!.animate(
      to > from
        ? { transform: ['none', 'scale(1.5)', 'scale(0.9)', 'scale(1.08)', 'none'] }
        : { transform: ['none', 'translateX(-4px)', 'translateX(4px)', 'translateX(-3px)', 'translateX(2px)', 'none'] },
      { duration: KICK_TIME, easing: 'ease-out' },
    );
    const begun = performance.now();
    let frame = requestAnimationFrame(function step() {
      const ms = performance.now() - begun;
      setShown(rolled(from, to, ms));
      if (ms < ROLL_TIME) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return <b ref={el} className={shown < 0 ? 'owing' : undefined} role="img" aria-label={`${points} points`} title={`${points} points`}>{shown}</b>;
}
