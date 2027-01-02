import { useEffect, useRef, useState } from 'react';
import type { Seat } from '@sg-table-games/mahjong';
import { serve, type Dish } from './sound.js';

/* What people have in front of them at a kopitiam, seen from slightly above like the stools. Drawn for this game. */

const CHINA = '#f3f8f5', SHADE = '#bccdc3', RIM = '#2f7a5c';

const Plate = () => (
  <>
    <ellipse cx={50} cy={55} rx={47} ry={42} fill={SHADE} />
    <ellipse cx={50} cy={51} rx={47} ry={42} fill={CHINA} />
    <ellipse cx={50} cy={51} rx={42.5} ry={37.5} fill="none" stroke={RIM} strokeWidth={2.5} />
    <ellipse cx={50} cy={52} rx={32} ry={27} fill="#e0eae4" />
  </>
);

/** Steam curling up. Each curl is a picture of its own, because moving one inside the cup's would make the browser work out the page again for every frame. */
const Steam = () => ['M42 26Q35 17 42 9T42 -8', 'M58 26Q51 17 58 9T58 -8'].map((d) => (
  <svg key={d} className="steam" viewBox="0 0 100 100"><path d={d} fill="none" stroke="#f8fbf9" strokeWidth={4} strokeLinecap="round" /></svg>
));

/** Black coffee and condensed milk in a thick cup with green flowers */
const Kopi = () => (
  <><svg viewBox="0 0 100 100">
    <Plate />
    <g className="lean">
    <path d="M73 44Q93 42 89 57Q85 68 69 64" fill="none" stroke={SHADE} strokeWidth={7} strokeLinecap="round" />
    <path d="M22 36Q23 72 38 76H62Q77 72 78 36Z" fill={CHINA} />
    <path d="M66 74Q77 68 78 36H71Q70 64 60 76Z" fill={SHADE} />
    <g fill={RIM}>
      <circle cx={40} cy={59} r={3.6} /><circle cx={46} cy={63} r={3.6} /><circle cx={43} cy={69} r={3.6} /><circle cx={36} cy={68} r={3.6} /><circle cx={34} cy={62} r={3.6} />
      <path d="M50 66Q58 56 64 61Q59 69 50 66Z" />
    </g>
    <circle cx={40} cy={64.5} r={2.6} fill="#c2412a" />
    <ellipse cx={50} cy={36} rx={28} ry={16} fill={CHINA} />
    <ellipse cx={50} cy={37} rx={24} ry={12.5} fill="#4a2413" />
    <path d="M31 37Q38 28 54 28" fill="none" stroke="#a8673a" strokeWidth={3} strokeLinecap="round" />
    </g>
    <g className="splash" fill="#4a2413"><circle cx={34} cy={30} r={4.5} /><circle cx={52} cy={26} r={3.5} /><circle cx={68} cy={31} r={4} /></g>
  </svg><Steam /></>
);

/** Iced milk tea in a glass mug */
const TehPeng = () => (
  <svg viewBox="0 0 100 100">
    <g className="lean">
    <path d="M74 44Q95 42 91 62Q88 76 71 72" fill="none" stroke="#dfe9e2" strokeWidth={7} strokeLinecap="round" />
    <path d="M20 28L26 86Q50 98 74 86L80 28Z" fill="#e6eee6" />
    <path d="M24 36L29 83Q50 92 71 83L76 36Z" fill="#c47a45" />
    <path d="M62 87Q68 85 71 83L76 36H67Z" fill="#a55f30" />
    <ellipse cx={50} cy={29} rx={30} ry={15} fill="#f3f7f1" />
    <ellipse cx={50} cy={30} rx={26} ry={12} fill="#d59561" />
    <g className="ice" fill="#f6e3cd" stroke="#f8fbf9" strokeWidth={1.5} strokeLinejoin="round">
      <path d="M32 27L43 22L50 29L39 35Z" /><path d="M52 33L61 26L70 31L62 38Z" />
    </g>
    <path className="straw" d="M56 31L69 -4" stroke="#c2412a" strokeWidth={6} strokeLinecap="round" />
    <path d="M34 44L37 76" stroke="#f1c79f" strokeWidth={4} strokeLinecap="round" />
    </g>
  </svg>
);

const Slice = () => (
  <>
    <path d="M0 9L42 0L52 16L9 27Z" fill="#a4622f" transform="translate(0 13)" />
    <path d="M0 9L42 0L52 16L9 27Z" fill="#6d8f3c" transform="translate(0 9)" />
    <path d="M2 11L42 2L50 16L10 26Z" fill="#fbeeb8" transform="translate(0 5)" />
    <path d="M0 9L42 0L52 16L9 27Z" fill="#8f5126" transform="translate(0 2)" />
    <path d="M0 9L42 0L52 16L9 27Z" fill="#cf8f4f" />
    <path d="M12 11L18 21M23 8.5L29 18.5M34 6L40 16" stroke="#8f5126" strokeWidth={2.5} strokeLinecap="round" />
  </>
);

/** Kaya toast: green jam and a slab of cold butter between thin slices */
const Toast = () => (
  <svg viewBox="0 0 100 100">
    <Plate />
    <g transform="translate(20 23)"><g className="flip"><Slice /></g></g>
    <g transform="translate(28 44)"><g className="flip second"><Slice /></g></g>
    <g className="splash late" fill="#a4622f"><circle cx={24} cy={58} r={2.5} /><circle cx={52} cy={36} r={2.5} /><circle cx={78} cy={56} r={3} /></g>
  </svg>
);

/** Two soft-boiled eggs with dark soy sauce and pepper */
const Eggs = () => (
  <svg viewBox="0 0 100 100">
    <Plate />
    <path className="plop" d="M20 53Q18 33 38 33Q50 26 64 33Q84 36 80 55Q76 74 52 73Q24 75 20 53Z" fill="#fffdf6" />
    <path className="drizzle" d="M27 60Q40 70 52 61T75 58Q70 71 51 70Q33 71 27 60Z" fill="#54301c" />
    {[39, 62].map((x, i) => (
      <g key={x} className={i ? 'plop second' : 'plop first'}>
        <circle cx={x} cy={49 + i} r={11} fill="#e8842c" />
        <path d={`M${x - 7} ${46 + i}Q${x - 5} ${41 + i} ${x} ${41 + i}`} fill="none" stroke="#ffd2a0" strokeWidth={2.5} strokeLinecap="round" />
      </g>
    ))}
    <path className="pepper" d="M48 38v.1M52 44v.1M45 60v.1M68 40v.1M31 57v.1M57 65v.1" stroke="#33231a" strokeWidth={2.4} strokeLinecap="round" />
  </svg>
);

/** Each seat has its usual, so everyone sees the same table. */
const USUAL: readonly (readonly [Dish, Dish])[] = [['kopi', 'toast'], ['tehPeng', 'eggs'], ['kopi', 'eggs'], ['tehPeng', 'toast']];
const DRAWN = { kopi: Kopi, tehPeng: TehPeng, toast: Toast, eggs: Eggs };

/**
 * A drink and something to eat. With `fresh`, somebody has just sat down: a bell rings and the order slides out to them.
 * Otherwise it is already on the table, as when you arrive or come back from the rules.
 */
export function Order({ seat, fresh }: { seat: Seat; fresh: boolean }) {
  // Only how it first appeared counts, or later updates would serve it again.
  const [served] = useState(fresh);
  const box = useRef<HTMLSpanElement>(null);
  const rung = useRef(false);
  useEffect(() => {
    if (!served || rung.current) return;
    rung.current = true;
    // A small screen has room for the drink only, and then only the drink is heard.
    serve(USUAL[seat].filter((_, i) => box.current!.children[i].getClientRects().length));
  }, [served, seat]);
  const [Drink, Food] = USUAL[seat].map((dish) => DRAWN[dish]);
  return <span ref={box} className={served ? 'order served' : 'order'} aria-hidden="true"><span className="dish"><Drink /></span><span className="dish"><Food /></span></span>;
}
