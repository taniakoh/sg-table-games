import { useEffect, type RefObject } from 'react';

/** Not a tablet, which has room to spare */
const onPhone = () => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;

/** Whether the game wants the whole screen. Filling it takes a moment, and by then they may have been turned away. */
let wanted = false;
/** Whether it has filled the screen at this table. If not, the next tap tries again. */
let filled = false;

/**
 * Hides the browser's bars and turns the game sideways, where the phone allows it. Android does; an iPhone does neither,
 * so there the table fits between the bars and asks to be turned. Call it from a tap, or the browser refuses. It also refuses
 * if making or finding the table took so long that the tap no longer counts.
 */
export async function fillScreen(): Promise<void> {
  wanted = true;
  if (!onPhone() || !document.fullscreenEnabled || document.fullscreenElement) return;
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    if (!wanted) return giveScreenBack();
    filled = true;
    await (screen.orientation as ScreenOrientation & { lock: (to: string) => Promise<void> }).lock('landscape');
  } catch { /* The game works without. */ }
}
export function giveScreenBack() {
  wanted = filled = false;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}

/** Fills the screen at the next tap, after a reload or if the browser refused. Someone who left full screen themselves is left alone. */
export function fillOnTap(): (() => void) | undefined {
  if (filled) return;
  const tapped = () => { if (!filled) void fillScreen(); };
  document.addEventListener('click', tapped, { once: true });
  return () => document.removeEventListener('click', tapped);
}

/** Anything smaller that covers the page is one of the browser's bars. */
const LEAST_KEYBOARD = 60;

/** How much of the page an open keyboard leaves, and how far down it starts. Null when nothing covers the page, or someone has zoomed in. */
export function leftOver({ height, offsetTop, scale }: Pick<VisualViewport, 'height' | 'offsetTop' | 'scale'>, pageHeight: number): { height: number; top: number } | null {
  return scale > 1.01 || height > pageHeight - LEAST_KEYBOARD ? null : { height, top: offsetTop };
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
