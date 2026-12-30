import './fly.css';

const SETTLE_TIME = 200;

interface Flight { /** Milliseconds */ time: number; easing: string; /** The least it is enlarged by as it sets off, so that it looks nearer to you */ lift?: number }

/**
 * Flies a copy of a tile from somewhere else to where the tile lies, and then settles the tile. Hide the tile itself
 * meanwhile, without moving it: `useFit` and `tileSpots` measure where it lies. `landed` is called once, also if you
 * land it early with the function this returns.
 */
export function fly(layer: HTMLElement, tile: HTMLElement, from: DOMRect, { time, easing, lift = 0 }: Flight, landed: () => void): () => void {
  const to = tile.getBoundingClientRect();
  const copy = tile.cloneNode(true) as HTMLElement;
  // The tile gets its mark as it lands.
  copy.classList.remove('latest', 'marked');
  copy.classList.add('flying');
  copy.removeAttribute('title');
  copy.removeAttribute('role');
  copy.removeAttribute('aria-label');
  copy.setAttribute('aria-hidden', 'true');
  copy.style.cssText = `left: ${to.x}px; top: ${to.y}px; --small: ${to.width}px`;
  layer.append(copy);

  const x = from.x + from.width / 2 - to.x - to.width / 2;
  const y = from.y + from.height / 2 - to.y - to.height / 2;
  const flight = copy.animate(
    [{ transform: `translate(${x}px, ${y}px) scale(${Math.max(lift, from.width / to.width)})` }, { transform: 'scale(1.15)' }],
    { duration: time, easing, fill: 'forwards' },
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
    land();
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
