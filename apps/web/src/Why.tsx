import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { placeZoom } from './Zoom.js';
import { shortLine } from './names.js';

const ANIMAL = 'Each animal is 1 tai.';
const OWN_FLOWER = 'The number on it matches their wind: 1 East, 2 South, 3 West, 4 North.';
const DRAGON = 'A pong or gang of this dragon.';

/** What earned each line on the bill, by its name without the Chinese or anything after it. `test/why.test.ts` checks that none is missing. */
const WHY: Record<string, string> = {
  'Ping hu': 'All chi, with no flowers or animals. The last tile could finish a chi at either end, and the pair scores nothing.',
  'Chou ping hu': '“Smelly” ping hu: all chi, but with a flower or animal. With none it would be 4 tai.',
  'Pong pong hu': 'Every set is a pong or gang.',
  'Mixed suit': 'Only one suit, plus winds or dragons.',
  'Pure suit': 'Only one suit and nothing else.',
  'Mixed terminals': 'All pongs, using only 1s, 9s, winds and dragons.',
  'Small three dragons': 'Pongs of two dragons and a pair of the third.',
  'Small four winds': 'Pongs of three winds and a pair of the fourth.',
  'Men qing': 'No chi, pong or open gang.',
  'Hong Zhong': DRAGON,
  'Fa Cai': DRAGON,
  'Bai Ban': DRAGON,
  'Own wind': 'A pong or gang of their own wind.',
  'Round wind': 'A pong or gang of the wind this round is named after.',
  Animal: ANIMAL,
  Animals: ANIMAL,
  'All four animals': '1 extra for having all of them.',
  'Own flower': OWN_FLOWER,
  'Own flowers': 'The numbers on both match their wind: 1 East, 2 South, 3 West, 4 North.',
  'All four flowers': '1 extra for having all of them.',
  'All four seasons': '1 extra for having all of them.',
  'Hu after a flower or gang': 'Won on the extra tile drawn after a flower, animal or gang.',
  'Hu on the last tile': 'Won with the last tile of the hand.',
  'Qiang gang': 'Won on the tile somebody was adding to their pong.',
  'Big three dragons': 'Pongs of all three dragons. Always the maximum.',
  'Big four winds': 'Pongs of all four winds. Always the maximum.',
  'All honours': 'Only winds and dragons. Always the maximum.',
  'Pure terminals': 'Only 1s and 9s. Always the maximum.',
  'Pure green': 'Only 2, 3, 4, 6 and 8 bamboo and Fa Cai. Always the maximum.',
  'Four concealed triplets': 'Four pongs or gangs, all self-made. Always the maximum.',
  'Nine gates': '1112345678999 of one suit and one more of it. Always the maximum.',
  'Thirteen wonders': 'One of every 1, 9, wind and dragon, and a second of any. Always the maximum.',
  'Eight flowers': 'All the flowers and seasons. Always the maximum.',
  'Heavenly hand': 'The dealer’s first 14 tiles were already a complete hand. Always the maximum.',
  'Earthly hand': 'Won on the first tile the dealer discarded. Always the maximum.',
};

export const why = (line: string): string | undefined => WHY[shortLine(line).replace(/ x\d$/, '')];

/** The name of a tai pattern. Pointing at it, tapping it or moving to it with the keyboard says what earned it. */
export function Why({ line, short = false }: { line: string; short?: boolean }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const note = useRef<HTMLDivElement>(null);
  /** Opened by the mouse or keyboard, so a click must not shut it again */
  const pointed = useRef(false);
  const id = useId();
  const text = why(line);

  const show = () => { pointed.current = true; setOpen(true); };
  const hide = () => { pointed.current = false; setOpen(false); };

  useLayoutEffect(() => {
    const el = note.current;
    if (!open || !el) return;
    // Off the other lines and the winning tiles, so that you can compare them with what it says
    const avoid = [...document.querySelectorAll('.lines li, .winning-hand .tile, .all-hands .tile')].map((e) => e.getBoundingClientRect());
    const { x, y } = placeZoom(button.current!.getBoundingClientRect(), { width: el.offsetWidth, height: el.offsetHeight }, { width: innerWidth, height: innerHeight }, avoid);
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!button.current!.contains(e.target as Node)) hide(); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') hide(); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
    };
  }, [open]);

  const name = short ? shortLine(line) : line;
  if (!text) return name;
  return (
    <>
      <button
        ref={button} type="button" className="why" aria-describedby={open ? id : undefined}
        onPointerEnter={(e) => { if (e.pointerType !== 'touch') show(); }}
        onPointerLeave={(e) => { if (e.pointerType !== 'touch') hide(); }}
        onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) show(); }}
        onBlur={hide}
        onClick={() => { if (!pointed.current) setOpen(!open); }}
      >
        {name}
      </button>
      {/* Outside the bill, which would cut it off */}
      {open && createPortal(<div className="why-note" role="tooltip" id={id} ref={note}>{text}</div>, document.body)}
    </>
  );
}
