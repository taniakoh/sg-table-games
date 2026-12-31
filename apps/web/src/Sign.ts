import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { SLIDE } from './fly.js';

/** Milliseconds */
const CHANGE_TIME = 300;

interface Look { state: string; plate: DOMRect; count: DOMRect | null; /** The sign itself, without its words. Null while there is only the count. */ board: Partial<CSSStyleDeclaration> | null }

function lookOf(plate: HTMLElement): Look {
  const { backgroundImage, backgroundColor, backgroundSize, borderRadius, boxShadow } = getComputedStyle(plate);
  const bare = backgroundImage === 'none' && backgroundColor === 'rgba(0, 0, 0, 0)';
  return {
    state: plate.className,
    plate: plate.getBoundingClientRect(),
    count: plate.querySelector('.left-over')?.getBoundingClientRect() ?? null,
    board: bare ? null : { backgroundImage, backgroundColor, backgroundSize, borderRadius, boxShadow },
  };
}

/**
 * Turns the sign in the middle into the next one instead of swapping them: the old board closes up as it fades, and the
 * tiles left glide to their new place. Your own turn pops in with its own animation, in style.css.
 */
export function useSignChange(board: RefObject<HTMLElement | null>) {
  const known = useRef<Look | null>(null);
  const stop = useRef<() => void>(() => {});

  // After every render, because the words can change the size of the sign without changing its state
  useLayoutEffect(() => {
    const plate = board.current!.querySelector<HTMLElement>('.top > .plate')!;
    const was = known.current;
    if (was?.state !== plate.className) stop.current();
    else if (plate.querySelector('.old-board')) return;
    const now = known.current = lookOf(plate);
    if (!was || was.state === now.state || !now.plate.width || !was.plate.width) return;
    if (board.current!.classList.contains('your-turn') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const moves: Animation[] = [];
    const timing = { duration: CHANGE_TIME, easing: SLIDE };
    const from = (a: DOMRect, b: DOMRect) => `translate(${a.x + a.width / 2 - b.x - b.width / 2}px, ${a.y + a.height / 2 - b.y - b.height / 2}px)`;
    let old: HTMLElement | null = null;
    if (was.board) {
      old = document.createElement('i');
      old.className = 'old-board';
      old.setAttribute('aria-hidden', 'true');
      const { width, height } = was.plate;
      Object.assign(old.style, was.board, { width: `${width}px`, height: `${height}px`, left: `${(now.plate.width - width) / 2}px`, top: `${(now.plate.height - height) / 2}px` });
      plate.append(old);
      moves.push(old.animate([
        { transform: from(was.plate, now.plate) },
        { transform: `scale(${now.plate.width / width}, ${now.plate.height / height})` },
      ], { ...timing, fill: 'forwards' }));
      // Fades evenly, so that you still see it while it closes up
      moves.push(old.animate({ opacity: [1, 0] }, { duration: CHANGE_TIME, fill: 'forwards' }));
    }
    for (const part of plate.querySelectorAll<HTMLElement>(':scope > :not(.old-board)')) {
      const glides = was.count && now.count && part.querySelector('.left-over');
      moves.push(part.animate(glides
        ? [{ transform: `${from(was.count!, now.count!)} scale(${was.count!.width / now.count!.width})` }, { transform: 'none' }]
        : { opacity: [0, 1] }, timing));
    }
    stop.current = () => { moves.forEach((m) => m.cancel()); old?.remove(); };
    if (old) moves[0].onfinish = () => old.remove();
  });

  useEffect(() => () => stop.current(), []);
}
