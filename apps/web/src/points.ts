import { useLayoutEffect, useRef, useState } from 'react';

/** Milliseconds after the Hu cut-in has gone. Points leave whoever pays first, and then land with the winner. */
export const PAY_AT = 250;
export const GAIN_AT = 900;
const COUNT = 750;
const END = GAIN_AT + COUNT;

/** When a change starts to count */
export const startsAt = (change: number) => (change < 0 ? PAY_AT : GAIN_AT);

/** What someone's points show while a win is paid out. `after` is what they end up with. */
export function pointsAt(after: number, change: number, ms: number): number {
  const done = Math.min(1, Math.max(0, (ms - startsAt(change)) / COUNT));
  // Fast at first, then slower, so that the last few can be read
  return after - change + Math.round(change * (1 - (1 - done) ** 3));
}

/**
 * How far the payout has come, in milliseconds. It waits at 0 while `hold` is true and runs once that ends. Somebody who
 * reloads or comes back never has a hold, so they see the final points at once, as do people who ask for less motion.
 */
export function usePayout(hold: boolean): number {
  const [ms, setMs] = useState(Infinity);
  const held = useRef(false);
  useLayoutEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (hold) { held.current = true; setMs(0); return; }
    if (!held.current) return;
    held.current = false;
    const begun = performance.now();
    let frame = 0;
    const step = () => {
      const now = performance.now() - begun;
      setMs(now < END ? now : Infinity);
      if (now < END) frame = requestAnimationFrame(step);
    };
    step();
    return () => cancelAnimationFrame(frame);
  }, [hold]);
  return ms;
}
