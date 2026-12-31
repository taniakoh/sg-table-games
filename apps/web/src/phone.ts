import { useEffect, type RefObject } from 'react';

/** Not a tablet, which has room to spare */
const onPhone = () => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;

/**
 * Hides the browser's bars and turns the game sideways, where the phone allows it. Android does; an iPhone does neither,
 * so there the table fits between the bars and asks to be turned. Call it from a tap, or the browser refuses.
 */
export async function fillScreen(): Promise<void> {
  if (!onPhone() || !document.fullscreenEnabled || document.fullscreenElement) return;
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await (screen.orientation as ScreenOrientation & { lock: (to: string) => Promise<void> }).lock('landscape');
  } catch { /* The game works without. */ }
}
export function giveScreenBack() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}

/** How much of the page an open keyboard leaves, and how far down it starts. Null when nothing covers the page, or someone has zoomed in. */
export function leftOver({ height, offsetTop, scale }: Pick<VisualViewport, 'height' | 'offsetTop' | 'scale'>, page: number): { height: number; top: number } | null {
  return scale > 1.01 || height > page - 60 ? null : { height, top: offsetTop };
}

/** Keeps an element in the part of the page above the keyboard. An iPhone's keyboard covers the page instead of shrinking it. */
export function useAboveKeyboard(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const seen = window.visualViewport;
    if (!seen) return;
    const fit = () => {
      const left = leftOver(seen, window.innerHeight);
      ref.current!.style.height = left ? `${left.height}px` : '';
      ref.current!.style.translate = left ? `0 ${left.top}px` : '';
    };
    fit();
    seen.addEventListener('resize', fit);
    seen.addEventListener('scroll', fit);
    return () => {
      seen.removeEventListener('resize', fit);
      seen.removeEventListener('scroll', fit);
    };
  }, [ref]);
}
