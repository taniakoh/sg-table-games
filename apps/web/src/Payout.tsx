import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { Seat } from '@sg-table-games/mahjong';
import { FLOAT_TIME, still, weightOf, type PointGain } from './Gains.js';
import { thump } from './land.js';
import { sideOf, type TablePlaces } from './places.js';
import { GREEN, INK, PAPER, RED, line, reseed, star, word } from './Print.js';
import { knock, play } from './sound.js';

/** Milliseconds from the start until the first hit, between hits, and from the last one until the number is on the label */
const FIRST = 680;
const APART = 230;
const STAYS = 1280;
/** With nothing to wait for, a number comes down sooner. */
const ALONE = 350;
/** How long a number falls, how long it takes to drop into the label, and how long what someone paid is shown */
const FALL = 70;
const DROP = 280;
const PAID = 1700;
/** What one cap is worth, and the most that one player throws */
const WORTH = 10;
const MOST = 4;

export interface Step { from?: PointGain; total: number }

/** Each person who earned points, and the number at every hit: one for each player who pays, in the order they sit. Just one hit if several people earned some. */
export function stepsOf(points: PointGain[]): { gain: PointGain; steps: Step[] }[] {
  return points.filter((g) => g.change > 0).map((gain) => {
    const turn = (g: PointGain) => (g.seat - gain.seat + 4) % 4;
    let total = 0;
    const steps = points.filter((g) => g.to === gain.seat).sort((a, b) => turn(a) - turn(b)).map((from) => ({ from, total: total -= from.change }));
    return { gain, steps: steps.length ? steps : [{ total: gain.change }] };
  });
}

/** How many caps somebody throws */
export const capsOf = (change: number): number => Math.min(MOST, Math.max(1, Math.round(-change / WORTH)));

/** Painted once each, like the words of a call */
const numbers = new Map<string, ReactNode>();
function painted(text: string) {
  if (!numbers.has(text)) {
    reseed(11);
    const width = text.length * 92;
    numbers.set(text, <svg viewBox={`0 0 ${width} 176`}>{word({ text, x: 10, y: 12, width: width - 30, height: 130, slope: -8, depth: 20 })}</svg>);
  }
  return numbers.get(text);
}

/** A bottle cap in three inks, one for each player who pays */
const RIM = line(Array.from({ length: 42 }, (_, i) => {
  const a = (i / 42) * Math.PI * 2, r = i % 2 ? 9.7 : 11;
  return [r * Math.cos(a), r * Math.sin(a)] as const;
}));
reseed(5);
const STAR = star([0, 0], 5, 5.5, 2.4, 1);
const INKS = [RED, GREEN, '#2f6fb5'];
const Cap = ({ ink }: { ink: string }) => (
  <svg viewBox="-13 -13 26 26">
    <path d={RIM} fill={INK} stroke={INK} strokeWidth={2.4} transform="translate(1 1.4)" />
    <path d={RIM} fill={PAPER} stroke={INK} strokeWidth={1.6} />
    <circle r={7.5} fill={ink} stroke={INK} />
    <path d={STAR} fill={PAPER} />
  </svg>
);

interface Props { points: PointGain[]; you: Seat; places: TablePlaces; landed: (gain: PointGain) => void; done: () => void }

/** Points changing hands. Everyone who pays throws bottle caps at whoever earned them, the number slams down bigger for each, then it drops into their label. */
export function Payout({ points, you, places, landed, done }: Props) {
  const calls = useRef({ landed, done });
  calls.current = { landed, done };
  const layer = useRef<HTMLDivElement>(null);
  const earned = stepsOf(points);
  const paid = points.filter((g) => g.change < 0);

  useLayoutEffect(() => {
    const root = layer.current!;
    const moves: Animation[] = [];
    const move = (el: Element, frames: Keyframe[], options: KeyframeAnimationOptions) => {
      const m = el.animate(frames, { fill: 'both', ...options });
      moves.push(m);
      return m;
    };
    const left = new Set(points);
    const land = (gain: PointGain) => { if (left.delete(gain)) calls.current.landed(gain); };
    let over = false;
    const finish = () => {
      if (over) return;
      over = true;
      points.forEach(land);
      calls.current.done();
    };
    const amount = (gain: PointGain, step = 0) => root.querySelector<HTMLElement>(`[data-amount='${gain.seat}-${step}']`)!;
    const label = (seat: Seat) => places.points(sideOf(seat, you));
    const boxes = points.map((g) => places.portrait(sideOf(g.seat, you))?.getBoundingClientRect());
    // The floating window shows no players.
    if (!boxes.every((b) => b?.width)) { finish(); return; }

    // Above your own picture, and below everyone else's, where there is no room above. What they pay stands clear of their label.
    points.forEach((g, i) => {
      const face = boxes[i]!, below = face.y < 90;
      const under = below && g.change < 0 ? label(g.seat)?.getBoundingClientRect() ?? face : face;
      for (const el of root.querySelectorAll<HTMLElement>(`[data-amount^='${g.seat}-']`)) {
        el.style.setProperty('--x', `${under.x + under.width / 2}px`);
        el.style.setProperty('--y', `${below ? under.bottom + 3 + el.offsetHeight : face.y + 14}px`);
      }
    });
    paid.forEach(land);
    if (paid.some((g) => g.seat === you)) play('pay');
    if (still()) {
      points.forEach(land);
      const timer = setTimeout(finish, FLOAT_TIME);
      return () => clearTimeout(timer);
    }

    for (const g of paid) {
      move(amount(g), [
        { opacity: 0, transform: 'scale(0.3) rotate(-4deg)', easing: 'ease-out' },
        { opacity: 1, transform: 'scale(1.25) rotate(-9deg)', offset: 110 / PAID },
        { transform: 'translateX(-5px) rotate(-4deg)', offset: 180 / PAID },
        { transform: 'translateX(5px) rotate(-4deg)', offset: 240 / PAID },
        { transform: 'rotate(-4deg)', offset: 300 / PAID },
        { opacity: 1, transform: 'rotate(-4deg)', offset: 1 - 150 / PAID, easing: 'ease-in' },
        { opacity: 0, transform: 'translateY(8px) scale(0.3)' },
      ], { duration: PAID });
    }

    let falling = earned.length;
    for (const { gain, steps } of earned) {
      const mine = gain.seat === you;
      const face = places.portrait(sideOf(gain.seat, you))!;
      const first = steps[0].from ? FIRST : ALONE;
      const last = amount(gain, steps.length - 1);
      const middle = (el: HTMLElement) => ({ x: el.offsetLeft, y: el.offsetTop - el.offsetHeight / 2 });
      const to = middle(last);
      // At the top there is no room to fly up.
      const up = to.y < innerHeight / 3 ? -0.3 : 1;
      const caps = (i: number) => [...root.querySelectorAll<HTMLElement>(`[data-caps='${gain.seat}-${i}'] > i`)];

      steps.forEach(({ from }, i) => {
        const el = amount(gain, i);
        const hit = first + i * APART;
        const tilt = `rotate(${[-4, 5, -6][i % 3]}deg)`;
        if (from) {
          const at = boxes[points.indexOf(from)]!;
          const x = at.x + at.width / 2, y = at.y + at.height / 2;
          // They jump out of the picture at once, wait for their turn, then go one close behind the other.
          caps(i).forEach((cap, n, all) => {
            const out = x + (n - (all.length - 1) / 2) * 20;
            const lands = hit - (all.length - 1 - n) * 22, goes = lands - 380;
            const time = lands - 60;
            const spot = (p: number, flat: number): string => {
              const cx = out + (to.x - out) * p, cy = y - 5 + (to.y - y + 5) * p - (42 + n * 12) * up * 4 * p * (1 - p);
              return `translate(${cx}px, ${cy}px) rotate(${(i + 2) * 200 * p}deg) scale(${1 + 0.35 * Math.sin(Math.PI * p)}, ${flat})`;
            };
            move(cap, [
              { opacity: 0, transform: `translate(${x}px, ${y}px) scale(0.3)`, easing: 'ease-out' },
              { opacity: 1, transform: spot(0, 1), offset: 120 / time },
              { transform: spot(0, 1), offset: (goes - 60) / time },
              ...[0.12, 0.32, 0.6].map((p, k) => ({ transform: spot(p, k % 2 ? 1.1 : 0.6), offset: (goes - 60 + 380 * [0.3, 0.55, 0.78][k]) / time })),
              { opacity: 1, transform: spot(1, 1) },
            ], { duration: time, delay: 60 }).onfinish = () => { cap.style.visibility = 'hidden'; };
          });
        }
        // Everything about a hit starts from the fall itself, so that it all comes in the same frame.
        move(el, [
          { opacity: 0, transform: `scale(${1.7 + i * 0.3}) ${tilt}` },
          { opacity: 1, offset: 0.3 },
          { opacity: 1, transform: `scale(1.12, 0.86) ${tilt}` },
        ], { duration: FALL, delay: hit - FALL, easing: 'ease-in' }).onfinish = () => {
          const final = el === last;
          if (i) amount(gain, i - 1).style.visibility = 'hidden';
          face.animate({ scale: ['1', '1.2', '1'] }, { duration: 170, easing: 'ease-out' });
          if (mine) knock(i, final);
          const settle = move(el, [{ transform: `scale(1.12, 0.86) ${tilt}`, easing: 'ease-out' }, { transform: `scale(1.05) ${tilt}`, offset: 0.5 }, { transform: tilt }], { duration: 150 });
          if (!final) return;
          thump(root, places.table.current, el, weightOf(gain.change));
          const spent = steps.flatMap((_, k) => caps(k));
          spent.forEach((cap, n) => {
            const a = -Math.sign(up) * Math.PI * ((n + 0.5) / spent.length), far = last.offsetHeight * (1 + (n % 3) * 0.25);
            const x = to.x + far * Math.cos(a), y = to.y + far * 0.8 * Math.sin(a);
            cap.style.visibility = '';
            move(cap, [
              { opacity: 1, transform: `translate(${to.x}px, ${to.y}px) scale(0.5)`, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
              { opacity: 1, transform: `translate(${x}px, ${y}px) rotate(200deg) scale(0.8)`, offset: 0.55, easing: 'ease-in' },
              { opacity: 0, transform: `translate(${x + 20 * Math.cos(a)}px, ${y + 70}px) rotate(380deg) scale(0.4)` },
            ], { duration: 560 });
          });
          settle.onfinish = () => {
            const goal = label(gain.seat)?.getBoundingClientRect();
            const x = goal ? goal.x + goal.width / 2 - to.x : 0, y = goal ? goal.y + goal.height / 2 - to.y : 0;
            move(el, [{ opacity: 1, transform: tilt }, { opacity: 1, transform: `translate(${x}px, ${y}px) scale(0.15)` }],
              { duration: DROP, delay: STAYS - DROP - 150, easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)' }).onfinish = () => {
              el.style.visibility = 'hidden';
              land(gain);
              if (mine) knock();
              if (--falling === 0) finish();
            };
          };
        };
      });
    }
    // In case nothing moves, such as while the page is hidden
    const timer = setTimeout(finish, FIRST + 2 * APART + STAYS + 1000);
    return () => { clearTimeout(timer); moves.forEach((m) => { m.onfinish = null; m.cancel(); }); };
  }, []);

  const Amount = (gain: PointGain, step: number, text: string, kind: string, size = 1) => (
    <p key={`${gain.seat}-${step}`} className={`amount ${kind}`} data-amount={`${gain.seat}-${step}`} style={{ '--wide': (text.length * 92) / 176, '--size': size } as CSSProperties}>{painted(text)}</p>
  );
  return (
    <div ref={layer} className={still() ? 'payout still' : 'payout'}>
      {paid.map((g) => Amount(g, 0, `−${-g.change}`, 'paid'))}
      {earned.map(({ gain, steps }) => steps.map(({ from }, i) => from && (
        <span key={`${gain.seat}-${i}`} data-caps={`${gain.seat}-${i}`}>
          {Array.from({ length: capsOf(from.change) }, (_, n) => <i key={n} className="cap"><Cap ink={INKS[i % INKS.length]} /></i>)}
        </span>
      )))}
      {/* Bigger at every hit, and bigger for a larger payout */}
      {earned.map(({ gain, steps }) => steps.map(({ total }, i) => (still() && i < steps.length - 1 ? null
        : Amount(gain, i, `+${total}`, gain.seat === you ? 'got' : 'got theirs', Math.min(1.25, weightOf(gain.change)) * (0.7 + (0.3 * (i + 1)) / steps.length)))))}
    </div>
  );
}
