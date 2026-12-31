import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { PlayerView, Seat, Tile } from '@sg-table-games/mahjong';
import { PLACE } from './Bonus.js';
import { found, type Changes } from './changes.js';
import { sparkle } from './land.js';
import { shortLine } from './names.js';
import { play } from './sound.js';
import './gains.css';

/** Words that float off the table: tai at the tiles that earned it, or points at whoever got or paid them */
export type Gain =
  | { type: 'tai'; seat: Seat; names: string[]; tai: number; at: { tile: Tile } | { meld: number } }
  | { type: 'points'; seat: Seat; change: number };

/** Milliseconds for the words to float away, as in gains.css */
const FLOAT_TIME = 2000;
/** Milliseconds until each starts. The others pay before the points land with whoever earned them, as on the bill. */
const PAY_AT = 250;
const GAIN_AT = 750;

/** Everything to show for this change, for everyone at the table */
export function gainsOf(changes: Changes): Gain[] {
  const tai = changes.facts.filter((f) => f.type === 'tai');
  const points = (found(changes, 'paid')?.changes ?? []).flatMap((change, seat) => (change ? [{ type: 'points' as const, seat: seat as Seat, change }] : []));
  return [...tai, ...points];
}

/** "Own wind and round wind" */
export const gainNames = (names: string[]) =>
  names.map(shortLine).map((n, i) => (i && /^(Own|Round|Animal|All)/.test(n) ? n[0].toLowerCase() + n.slice(1) : n)).join(' and ');

/** What a screen reader says about them. Only what is yours, because the rest would never stop. */
export const gainNews = (changes: Changes, you: Seat): string => gainsOf(changes).filter((g) => g.seat === you).map((g) =>
  g.type === 'tai' ? `${gainNames(g.names)}, ${g.tai} tai.` : `You ${g.change > 0 ? 'get' : 'pay'} ${Math.abs(g.change)} points.`).join(' ');

/** Where each player sits, in the order they play from you */
const PLACES = ['near', 'right', 'far', 'left'] as const;

function spotOf(gain: Gain, you: Seat): Element | null {
  const place = PLACES[(gain.seat - you + 4) % 4];
  if (gain.type === 'points') return document.querySelector(`.player.${place} .portrait`);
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

interface Props { game: PlayerView; /** What has not been shown yet */ queued: Gain[]; /** A call or the deal is still over the table */ hold: boolean; /** They are on the screen now */ taken: () => void }

/** Shows what is queued as soon as nothing covers the table. The words let every tap through, so nobody has to wait for them. */
export function Gains({ game, queued, hold, taken }: Props) {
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
        <Words key={key} gain={gain} you={game.you} done={() => setShowing((old) => old.filter((g) => g.key !== key))} />
      ))}
    </div>
  );
}

function Words({ gain, you, done }: { gain: Gain; you: Seat; done: () => void }) {
  const finish = useRef(done);
  finish.current = done;
  const el = useRef<HTMLParagraphElement>(null);
  /** Not until it starts, because the tile may still be moving to its place */
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    let end = 0;
    const start = setTimeout(() => {
      const spot = spotOf(gain, you);
      const box = spot?.getBoundingClientRect();
      // The floating window shows neither tiles nor players.
      if (!spot || !box?.width) return finish.current();
      // At the top there is no room above, so the words go below instead of over the face or the tile.
      const high = gain.type === 'tai' ? 48 : gain.change < 0 ? 26 : 40;
      setAt({ x: box.x + box.width / 2, y: box.y < 90 ? box.bottom + high : box.y });
      const good = gain.type === 'tai' || gain.change > 0;
      if (good && !still()) sparkle(el.current!.parentElement!, spot);
      if (gain.seat === you) play(gain.type === 'tai' ? 'tai' : good ? 'gain' : 'pay');
      end = window.setTimeout(() => finish.current(), FLOAT_TIME);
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
  }, [at]);

  const kind = gain.type === 'tai' ? 'tai' : gain.change > 0 ? 'got' : 'paid';
  return (
    <p ref={el} className={`gain ${kind}`} hidden={!at} style={{ '--x': `${at?.x}px`, '--y': `${at?.y}px` } as CSSProperties}>
      {gain.type === 'tai'
        ? <><small>{gainNames(gain.names)}</small><b>+{gain.tai} tai</b></>
        : <b>{gain.change > 0 ? `+${gain.change}` : `−${-gain.change}`}</b>}
    </p>
  );
}
