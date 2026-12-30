import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import type { PlayerView, Seat, Tile } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { Avatar } from './Avatar.js';
import { fly, hide } from './fly.js';
import { press, slam } from './land.js';
import { playerName } from './names.js';
import { inOrder } from './Sort.js';
import { play } from './sound.js';
import { GREEN, INK, RED, line, reseed, star, word, type P } from './Print.js';
import { HiddenTile, SmallTile } from './Tile.js';
import './callout.css';

/** Milliseconds from the call until it is gone. The game carries on underneath. */
export const CALL_TIME = 1300;
/** How long the last tile travels. callout.css waits for it. */
const FLY_TIME = 260;
/** When the finished set leaves for its place on the table, just as the cut-in starts to fade in callout.css, and how long it takes */
const LEAVES = CALL_TIME * 0.88;
const HOME_TIME = 300;
/** How each set comes down: milliseconds between its tiles, and how hard. A chi is put down tile by tile, a pong all at once. */
const DOWN = { chi: { apart: 80, hard: 0.75 }, pong: { apart: 0, hard: 1 }, gang: { apart: 60, hard: 1.35 }, hu: { apart: 0, hard: 1 } };

export interface Call {
  seat: Seat;
  type: 'chi' | 'pong' | 'gang' | 'hu';
  /** Left to right. Null is a tile of someone else's concealed gang, which only its owner may see. */
  tiles: (Tile | null)[];
  /** Which of them completes the set, and so moves */
  last: number;
  /** True if that one was somebody else's. Otherwise it came from the caller's own hand. */
  claimed: boolean;
  /** Which of the caller's sets it is. A hu makes none. */
  meld?: number;
  /** Whose hand it came from, for a hu that robs a gang */
  robbed?: Seat;
}

/** A hu shows only the tile that won, because the result behind it shows the whole hand. */
function newHu(was: PlayerView, now: PlayerView): Call | null {
  const { result } = now;
  if (was.result || result?.type !== 'win') return null;
  const { winner, tile, from } = result;
  // Eight flowers win without a winning tile, so the last flower stands in for it.
  const last = tile ?? now.seats[winner].bonus.at(-1)!;
  const call = { seat: winner, type: 'hu' as const, tiles: [last], last: 0, claimed: from !== null };
  return from !== null && last !== was.latestDiscard ? { ...call, robbed: from } : call;
}

/** The set or win that was just made, if any. `was` is null for someone who has only now joined or come back, and they see nothing. */
export function newCall(was: PlayerView | null, now: PlayerView | null): Call | null {
  if (!was || !now || was.handNumber !== now.handNumber) return null;
  if (now.result) return newHu(was, now);
  for (const { seat, melds } of now.seats) {
    const before = was.seats[seat].melds;
    // A new set, or a pong that a fourth tile has made into a gang
    const index = melds.findIndex((m, i) => m.type !== before[i]?.type);
    if (index < 0) continue;
    const { type, tiles, concealed } = melds[index];
    const pong = before[index];
    const claimed = !pong && !concealed;
    const call = { seat, type: type === 'kong' ? 'gang' as const : type, claimed, meld: index };
    if (!tiles.length) return { ...call, tiles: [null, null, null, null], last: 3 };
    const completes = pong ? tiles.find((t) => !pong.tiles.includes(t)) : tiles.find((t) => t === (claimed ? was.latestDiscard : was.drawn));
    const last = completes ?? tiles.at(-1)!;
    if (type === 'chi') return { ...call, tiles, last: tiles.indexOf(last) };
    const rest = tiles.filter((t) => t !== last);
    return type === 'pong' ? { ...call, tiles: [rest[0], last, rest[1]], last: 1 } : { ...call, tiles: [...rest, last], last: 3 };
  }
  return null;
}

/** Where tiles lie on the screen: the newest discard, each tile in your hand, and the last one that everybody else holds */
export interface Spots { discard: DOMRect | null; hand: DOMRect[]; right: DOMRect | null; far: DOMRect | null; left: DOMRect | null }

/** Ask before the table changes, because a call takes its tiles away. */
export function tileSpots(): Spots {
  const row = document.querySelector('.hand:not(.drawing)')?.getBoundingClientRect();
  const at = (selector: string) => document.querySelector(selector)?.getBoundingClientRect() ?? null;
  return {
    discard: at('.discards .tile.marked, .discards .tile.latest'),
    // Where they lie in the layout, because your hand may still be sliding into order
    hand: [...document.querySelectorAll<HTMLElement>('.hand:not(.drawing) > button')].map((b) => new DOMRect(row!.x + b.offsetLeft, row!.y + b.offsetTop, b.offsetWidth, b.offsetHeight)),
    right: at('.player.right .rack .tile:last-child'),
    far: at('.player.far .rack .tile:last-child'),
    left: at('.player.left .rack .tile:last-child'),
  };
}

/** Where the last tile of a call comes from. A thrown tile starts the same way, as one that nobody claimed. */
export function startOf(call: Omit<Call, 'type'> & { type?: Call['type'] }, was: PlayerView, spots: Spots): DOMRect | null {
  if (call.claimed && call.robbed === undefined) return spots.discard;
  const place = PLACES[((call.robbed ?? call.seat) - was.you + 4) % 4];
  if (place !== 'near') return spots[place];
  const hand = inOrder(was.seats[was.you].hand ?? [], was.drawn);
  return spots.hand[hand.indexOf(call.tiles[call.last]!)] ?? null;
}

/** Where each player's call appears, in the order they play from you */
const PLACES = ['near', 'right', 'far', 'left'] as const;

// Drawn once, so that the letters keep their shape.
reseed(11);
const painted = (text: string, width: number) => ({ width: width + 26, art: word({ text, x: 10, y: 14, width, height: 128, slope: -14 }) });
const SETS = { pong: painted('PONG', 424), chi: painted('CHI', 276), gang: painted('GANG', 438) };

// The strip across the table, with lines rushing out from whoever called, and the burst behind their picture
const STRIP: P[] = [[-20, 46], [1020, 8], [1020, 262], [-20, 292]];
const RAYS = Array.from({ length: 20 }, (_, i) => {
  const at = (turn: number): P => [310 + 1100 * Math.cos(turn), 150 + 1100 * Math.sin(turn)];
  const turn = (i / 20) * Math.PI * 2;
  return line([[310, 150], at(turn), at(turn + 0.1 + (i % 3) * 0.04)]);
}).join('');
const BURST = star([100, 100], 15, 98, 70, 1);
// Last, because each drawing changes the wobble of the ones after it
const WORDS = { ...SETS, hu: painted('HU', 208) };

interface Props { call: Call; you: Seat; table: Snapshot['table']; /** Where the tile that completes it was */ from: DOMRect | null; done: () => void }

/** Where the set of a call lies on the table */
function setOf(call: Call, you: Seat): HTMLElement | null {
  if (call.meld === undefined) return null;
  const place = PLACES[(call.seat - you + 4) % 4];
  const sets = document.querySelector(place === 'near' ? '.hand > .shown' : `.player.${place} .shown`);
  return (sets?.children[call.meld] as HTMLElement | undefined) ?? null;
}

/** Someone's chi, pong, gang or hu: their picture bursts in from their side of the table, the tile that completes the set flies in, and the word slams down. Then the set flies to its place on the table. It never takes a tap, so nobody has to wait for it. */
export function Callout({ call, you, table, from, done }: Props) {
  const finish = useRef(done);
  finish.current = done;
  const layer = useRef<HTMLDivElement>(null);
  // Before the screen is painted, so that the set does not show in its place ahead of the cut-in
  useLayoutEffect(() => {
    const set = setOf(call, you);
    if (!set?.offsetWidth || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const timer = setTimeout(() => finish.current(), CALL_TIME);
      return () => clearTimeout(timer);
    }
    // A pong that grows into a gang stays where it is, and only its fourth tile is missing.
    const grown = call.type === 'gang' && !call.claimed && !set.classList.contains('concealed');
    const show = hide(grown ? set.lastElementChild as HTMLElement : set);
    let landing: (() => void)[] = [];
    let landed = 0;
    let gone = false;
    const home = () => {
      show();
      if (++landed === landing.length && !gone) finish.current();
    };
    const leaving = setTimeout(() => {
      // Shrunk to the floating window meanwhile, which shows no sets
      if (!set.offsetWidth) return finish.current();
      const called = layer.current!.querySelector<HTMLElement>('.called')!;
      const from = [...called.children].map((tile) => tile.firstElementChild!.getBoundingClientRect());
      hide(called);
      const { apart, hard } = DOWN[call.type];
      const tiles = [...set.children] as HTMLElement[];
      // The sparks stay on the table, because the cut-in is gone by then.
      const board = set.closest<HTMLElement>('.table')!;
      landing = tiles.map((tile, i) => fly(layer.current!, tile, from[i], {
        time: HOME_TIME, delay: i * apart, easing: 'cubic-bezier(0.5, 0, 0.85, 0.6)',
        hit: () => {
          press(tile, hard);
          const last = i === tiles.length - 1;
          if (apart || last) play('deal');
          if (last) slam(board, set, hard);
        },
      }, home));
    }, LEAVES);
    // In case the tiles never land, such as while the page is hidden. By now the cut-in has faded, so waiting on a slow phone costs nothing.
    const timer = setTimeout(() => finish.current(), LEAVES + HOME_TIME + 1000);
    return () => {
      gone = true;
      clearTimeout(leaving);
      clearTimeout(timer);
      landing.forEach((land) => land());
      show();
    };
  }, []);

  const last = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = last.current!;
    if (!from || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const to = el.getBoundingClientRect();
    const x = from.x + from.width / 2 - to.x - to.width / 2;
    const y = from.y + from.height / 2 - to.y - to.height / 2;
    const flight = el.animate(
      [{ transform: `translate(${x}px, ${y}px) scale(${from.width / to.width})` }, { transform: 'none' }],
      { duration: FLY_TIME, easing: 'cubic-bezier(0.5, 0, 0.8, 0.6)' },
    );
    return () => flight.cancel();
  }, [from]);

  const art = WORDS[call.type];
  return (
    <div
      ref={layer}
      className={`callout ${call.type} ${PLACES[(call.seat - you + 4) % 4]}`}
      style={{ '--call': `${CALL_TIME}ms`, '--fly': `${FLY_TIME}ms` } as CSSProperties}
      aria-hidden="true"
    >
      <div className="cut-in">
        <svg className="strip" viewBox="0 0 1000 300" preserveAspectRatio="none">
          <clipPath id="strip"><path d={line(STRIP)} /></clipPath>
          <path d={line(STRIP)} fill={INK} stroke={INK} strokeWidth="16" />
          <path d={line(STRIP)} fill={GREEN} />
          <path d={RAYS} fill="#2b7a63" clipPath="url(#strip)" />
        </svg>
        <div className="caller">
          <svg className="burst" viewBox="0 0 200 200"><path d={BURST} fill={INK} transform="translate(4 5)" /><path d={BURST} fill={RED} stroke={INK} strokeWidth="3" /></svg>
          <Avatar seat={call.seat} info={table.seats[call.seat]} />
          <strong>{call.seat === you ? 'You' : playerName(table, call.seat)}</strong>
        </div>
        <div className="shout">
          <svg className="word" viewBox={`0 0 ${art.width} 176`} style={{ '--wide': art.width / 58 } as CSSProperties}>{art.art}</svg>
          <div className="called">
            {call.tiles.map((t, i) => (
              <span key={i} className={i === call.last ? 'last' : 'held'} ref={i === call.last ? last : undefined}>
                {t === null ? <HiddenTile /> : <SmallTile tile={t} marked={call.claimed && i === call.last} />}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
