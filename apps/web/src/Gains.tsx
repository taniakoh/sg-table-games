import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { PlayerView, Seat, Tile } from '@sg-table-games/mahjong';
import { PLACE } from './Bonus.js';
import { found, type Changes } from './changes.js';
import { sparkle, thump } from './land.js';
import { shortLine } from './names.js';
import { play } from './sound.js';
import './gains.css';

/** Words that float off the table: tai at the tiles that earned it, or points at whoever got or paid them */
export type Gain =
  | { type: 'tai'; seat: Seat; names: string[]; tai: number; at: { tile: Tile } | { meld: number } }
  /** `to` is who the points go to, unless several people earned some at once and nobody can say whose are whose. */
  | { type: 'points'; seat: Seat; change: number; to?: Seat };

/** Milliseconds for the words to float away */
const FLOAT_TIME = 1600;
/** Milliseconds for what is paid to cross the table, and for your own tai to drop into your total. The first 60% they stay put, to be read. */
const PAY_TIME = 800;
const TAI_TIME = 1500;
/** Milliseconds until each starts. What the others pay reaches whoever earned it just as their own number lands. */
const PAY_AT = 100;
const GAIN_AT = PAY_AT + PAY_TIME;

/** Everything to show for this change, for everyone at the table */
export function gainsOf(changes: Changes): Gain[] {
  const tai = changes.facts.filter((f) => f.type === 'tai');
  const paid = found(changes, 'paid')?.changes ?? [];
  const earned = paid.filter((n) => n > 0).length;
  const to = paid.findIndex((n) => n > 0) as Seat;
  const points = paid.flatMap((change, seat) => (change ? [{ type: 'points' as const, seat: seat as Seat, change, ...(change < 0 && earned === 1 && { to }) }] : []));
  return [...tai, ...points];
}

/** What has not landed on one player's totals yet */
export function onTheWay(coming: Gain[], seat: Seat): { points: number; tai: number } {
  const sum = { points: 0, tai: 0 };
  for (const g of coming) if (g.seat === seat) { if (g.type === 'tai') sum.tai += g.tai; else sum.points += g.change; }
  return sum;
}

/** How hard points land: 1 for a gang or a pair, and more for a concealed gang or a full set */
export const weightOf = (change: number): number => Math.min(1.6, Math.max(1, Math.sqrt(change / 60)));

/** "Own wind and round wind" */
export const gainNames = (names: string[]) =>
  names.map(shortLine).map((n, i) => (i && /^(Own|Round|Animal|All)/.test(n) ? n[0].toLowerCase() + n.slice(1) : n)).join(' and ');

/** What a screen reader says about them. Only what is yours, because the rest would never stop. */
export const gainNews = (changes: Changes, you: Seat): string => gainsOf(changes).filter((g) => g.seat === you).map((g) =>
  g.type === 'tai' ? `${gainNames(g.names)}, ${g.tai} tai.` : `You ${g.change > 0 ? 'get' : 'pay'} ${Math.abs(g.change)} points.`).join(' ');

/** Where each player sits, in the order they play from you */
const PLACES = ['near', 'right', 'far', 'left'] as const;

const placeOf = (seat: Seat, you: Seat) => PLACES[(seat - you + 4) % 4];
const portrait = (seat: Seat, you: Seat) => document.querySelector(`.player.${placeOf(seat, you)} .portrait`);

/** Where the words end up, if they do not just float off */
function goalOf(gain: Gain, you: Seat): Element | null {
  if (gain.type === 'points') return gain.to === undefined ? null : portrait(gain.to, you);
  // Before your first tai there is no total yet, so it goes to the points it will stand beside.
  return gain.seat === you ? document.querySelector('.player.near .so-far') ?? document.querySelector('.player.near .under b') : null;
}

function spotOf(gain: Gain, you: Seat): Element | null {
  const place = placeOf(gain.seat, you);
  if (gain.type === 'points') return portrait(gain.seat, you);
  if ('tile' in gain.at) return document.querySelector(`[data-bonus='${gain.at.tile}']`);
  return document.querySelector(place === 'near' ? '.mine > .shown' : `.player.${place} .shown`)?.children[gain.at.meld] ?? null;
}

export interface Box { left: number; right: number; top: number; bottom: number }

/** Where words lie before they rise. They are centred on their place and stand on it, as in gains.css. */
const boxOf = (el: HTMLElement): Box => ({
  left: el.offsetLeft - el.offsetWidth / 2, right: el.offsetLeft + el.offsetWidth / 2, top: el.offsetTop - el.offsetHeight, bottom: el.offsetTop,
});

/** Pixels to move words so that they cover no others: up from your side of the table, and down from the far side, where there is no room above */
export function clearOf(box: Box, others: Box[], height: number): number {
  const up = box.top > height / 2;
  let by = 0;
  for (const o of others.filter((o) => o.left < box.right && o.right > box.left).sort((a, b) => (up ? b.top - a.top : a.top - b.top))) {
    if (o.top < box.bottom + by && o.bottom > box.top + by) by = up ? o.top - box.bottom : o.bottom - box.top;
  }
  return by;
}

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const waitOf = (gain: Gain) =>
  gain.type === 'points' ? (gain.change < 0 ? PAY_AT : GAIN_AT) : 'tile' in gain.at && !still() ? PLACE.time * PLACE.lands : 0;

interface Props { game: PlayerView; /** What has not been shown yet */ queued: Gain[]; /** A call or the deal is still over the table */ hold: boolean; /** They are on the screen now */ taken: () => void; /** One has reached somebody's total */ landed: (gain: Gain) => void }

/** Shows what is queued as soon as nothing covers the table. The words let every tap through, so nobody has to wait for them. */
export function Gains({ game, queued, hold, taken, landed }: Props) {
  const [showing, setShowing] = useState<{ key: number; gain: Gain }[]>([]);
  const next = useRef(0);
  useLayoutEffect(() => {
    if (hold || !queued.length) return;
    const fresh = queued.map((gain) => ({ key: next.current++, gain }));
    setShowing((old) => [...old, ...fresh]);
    taken();
  }, [queued, hold]);
  return (
    <div className="gains" aria-hidden="true">
      {showing.map(({ key, gain }) => (
        <Words key={key} gain={gain} you={game.you} landed={() => landed(gain)} done={() => setShowing((old) => old.filter((g) => g.key !== key))} />
      ))}
    </div>
  );
}

function Words({ gain, you, landed, done }: { gain: Gain; you: Seat; landed: () => void; done: () => void }) {
  const calls = useRef({ landed, done });
  calls.current = { landed, done };
  const el = useRef<HTMLParagraphElement>(null);
  /** Not until it starts, because the tile may still be moving to its place */
  const [at, setAt] = useState<{ x: number; y: number; goal: Element | null } | null>(null);
  useEffect(() => {
    let end = 0;
    const start = setTimeout(() => {
      const spot = spotOf(gain, you);
      const box = spot?.getBoundingClientRect();
      // The floating window shows neither tiles nor players.
      if (!spot || !box?.width) { calls.current.landed(); calls.current.done(); return; }
      // At the top there is no room above, so the words go below instead of over the face or the tile.
      const high = gain.type === 'tai' ? 48 : gain.change < 0 ? 26 : 40;
      const goal = still() ? null : goalOf(gain, you);
      setAt({ x: box.x + box.width / 2, y: box.y < 90 ? box.bottom + high : box.y, goal });
      const good = gain.type === 'tai' || gain.change > 0;
      const layer = el.current!.parentElement!;
      if (good && !still()) {
        if (gain.type === 'tai') sparkle(layer, spot);
        else thump(layer, spot, weightOf(gain.change));
      }
      // Points leave whoever pays at once. Your tai counts only once it reaches your total.
      const drops = gain.type === 'tai' && goal !== null;
      if (!drops) calls.current.landed();
      if (gain.seat === you) play(gain.type === 'tai' ? 'tai' : good ? 'gain' : 'pay');
      end = window.setTimeout(() => {
        if (drops) calls.current.landed();
        calls.current.done();
      }, goal ? (drops ? TAI_TIME : PAY_TIME) : FLOAT_TIME);
    }, waitOf(gain));
    return () => { clearTimeout(start); clearTimeout(end); };
  }, []);
  useLayoutEffect(() => {
    const words = el.current!;
    if (!at) return;
    // Never past the edge of the screen, however long the words are
    words.style.setProperty('--half', `${words.offsetWidth / 2}px`);
    const others = [...words.parentElement!.querySelectorAll<HTMLElement>('.gain:not([hidden])')].filter((o) => o !== words).map(boxOf);
    words.style.setProperty('--clear', `${clearOf(boxOf(words), others, innerHeight)}px`);
    if (!at.goal) return;
    const goal = at.goal.getBoundingClientRect(), now = boxOf(words);
    words.style.setProperty('--dx', `${goal.x + goal.width / 2 - (now.left + now.right) / 2}px`);
    words.style.setProperty('--dy', `${goal.y + goal.height / 2 - (now.top + now.bottom) / 2}px`);
  }, [at]);

  const kind = gain.type === 'tai' ? (gain.tai > 1 ? 'tai more' : 'tai') : gain.change > 0 ? 'got' : 'paid';
  const time = at?.goal ? (gain.type === 'tai' ? TAI_TIME : PAY_TIME) : FLOAT_TIME;
  return (
    <p ref={el} className={`gain ${kind}${at?.goal ? ' flies' : ''}`} hidden={!at}
      style={{ '--x': `${at?.x}px`, '--y': `${at?.y}px`, '--time': `${time}ms`, '--hard': gain.type === 'points' && gain.change > 0 ? weightOf(gain.change) : 1 } as CSSProperties}>
      {gain.type === 'tai'
        ? <><small>{gainNames(gain.names)}</small><b>+{gain.tai} tai</b></>
        : <b>{gain.change > 0 ? `+${gain.change}` : `−${-gain.change}`}</b>}
    </p>
  );
}
