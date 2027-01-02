import './fly.css';

/** The one curve for calm movement: fast at first and then a soft stop, as in docs/motion-research.md. Throws and claims speed up instead. */
export const SLIDE = 'cubic-bezier(0.25, 1, 0.5, 1)';
const SETTLE_TIME = 200;

interface Flight { /** Where the tile lies, if that has been measured */ to?: DOMRect; /** Milliseconds */ time: number; easing: string; /** The least it is enlarged by as it sets off, so that it looks nearer to you */ lift?: number; /** Milliseconds it waits before it sets off */ delay?: number; /** Turned by this many degrees as it sets off */ spin?: number; /** What a heavy tile does as it hits the table, instead of settling softly. It looks at the page first and then returns what to do, because the page changes in between. Not called if it is landed early. */ hit?: () => () => void }

/**
 * Flies a copy of a tile from somewhere else to where the tile lies, and then settles the tile. Hide the tile itself
 * meanwhile, without moving it: `useFit` and table places measure where it lies. `landed` is called once, also if you
 * land it early with the function this returns.
 */
export function fly(layer: HTMLElement, tile: HTMLElement, from: DOMRect, { to = tile.getBoundingClientRect(), time, easing, lift = 0, delay = 0, spin = 0, hit }: Flight, landed: () => void): () => void {
  const copy = tile.cloneNode(true) as HTMLElement;
  // The tile gets its mark as it lands.
  copy.classList.remove('latest', 'marked');
  copy.classList.add('flying');
  if (hit) copy.classList.add('hard');
  copy.removeAttribute('title');
  copy.removeAttribute('role');
  copy.removeAttribute('aria-label');
  copy.setAttribute('aria-hidden', 'true');
  copy.style.cssText = `left: ${to.x}px; top: ${to.y}px; --small: ${to.width}px`;
  layer.append(copy);

  const x = from.x + from.width / 2 - to.x - to.width / 2;
  const y = from.y + from.height / 2 - to.y - to.height / 2;
  const flight = copy.animate(
    [{ transform: `translate(${x}px, ${y}px) scale(${Math.max(lift, from.width / to.width)}) rotate(${spin}deg)` }, { transform: 'scale(1.15) rotate(0deg)' }],
    { duration: time, delay, easing, fill: 'both' },
  );
  let over = false;
  const land = () => {
    if (over) return;
    over = true;
    flight.cancel();
    copy.remove();
    landed();
  };
  flight.onfinish = () => {
    const then = hit?.();
    land();
    if (then) { then(); return; }
    tile.animate(
      [{ transform: 'scale(1.15)', zIndex: 1 }, { transform: 'scale(0.96)', zIndex: 1, offset: 0.45 }, { transform: 'none', zIndex: 1 }],
      { duration: SETTLE_TIME, easing: 'ease-out' },
    );
  };
  return land;
}

/** Hides something without moving anything, until you call what this returns. */
export function hide(el: HTMLElement): () => void {
  const hidden = el.animate({ opacity: [0, 0] }, { duration: 1, fill: 'forwards' });
  return () => hidden.cancel();
}
