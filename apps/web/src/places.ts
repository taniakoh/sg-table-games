import type { RefObject } from 'react';
import type { PlayerView, Seat, Tile } from '@sg-table-games/mahjong';
import type { Changes } from './changes.js';
import { inOrder } from './Sort.js';

/** The four sides of the table, in the order they play: mahjong goes round to the right. Yours is `near`. */
export const SIDES = ['near', 'right', 'far', 'left'] as const;
export type Side = (typeof SIDES)[number];

/** Which side a player sits on, seen from your seat */
export const sideOf = (seat: Seat, you: Seat): Side => SIDES[(seat - you + 4) % 4];

/** One of your tiles: where it lies on the screen, and how far into your hand */
export interface HandSpot { at: DOMRect; x: number; y: number }

/** Where tiles lay at one moment: the newest discard, each tile in your hand, and the last one that everybody else holds */
export interface Spots {
  discard: DOMRect | null;
  /** The sign in the middle */
  sign: DOMRect | null;
  /** In the layout, because your hand may still be sliding into order */
  hand: Map<Tile, HandSpot>;
  /** 0 when your hand is not shown, as in the floating window */
  handWidth: number;
  right: DOMRect | null;
  far: DOMRect | null;
  left: DOMRect | null;
}

/** Where things lie on the table. Null or empty when there is no such thing now, or no table. */
export interface TablePlaces {
  /** The table on the screen, never the fading picture of an old one. `Table` puts it here. */
  table: RefObject<HTMLElement | null>;
  /** Everything above your own tiles: the other players and the discards */
  middle: () => HTMLElement | null;
  /** The marble itself */
  marble: () => HTMLElement | null;
  /** The sign in the middle */
  sign: () => HTMLElement | null;
  portrait: (side: Side) => HTMLElement | null;
  /** The label with someone's points */
  points: (side: Side) => HTMLElement | null;
  /** Your tai so far, once you have some */
  tai: () => HTMLElement | null;
  /** The tiles someone holds, from left to right as they are drawn. Yours are your hand. */
  held: (side: Side) => HTMLElement[];
  /** The last of the tiles that somebody else holds */
  lastHeld: (side: Exclude<Side, 'near'>) => HTMLElement | null;
  /** The newest discard */
  discard: () => HTMLElement | null;
  /** The tile you just drew */
  drawn: () => HTMLElement | null;
  /** One of the sets someone has shown, counted from their first */
  set: (side: Side, index: number) => HTMLElement | null;
  /** A flower, season or animal beside whoever drew it */
  bonus: (tile: Tile) => HTMLElement | null;
  /** The player that something lies with. Your own sets and bonus tiles lie beside yours, not with it. */
  playerAround: (el: HTMLElement) => HTMLElement | null;
  /**
   * Remembers where the tiles and the sign lie after a change. Animations start from this and do not look for themselves:
   * once one of them has changed the page, looking again makes the browser work out the whole table again. It looks once per change, however many ask, so ask first once the
   * table is drawn and everything fits, before any of these tiles moves.
   */
  measure: (game: PlayerView | null, changes: Changes) => Spots;
  /** Where the tiles lay before this change, whether or not it has been measured yet. Null before the first one. */
  before: (changes: Changes) => Spots | null;
}

/** The only place that knows what these things are called in the page. When a class name or the order of the page changes, change it here. */
export function tablePlaces(): TablePlaces {
  const table: TablePlaces['table'] = { current: null };
  const find = (selector: string) => table.current?.querySelector<HTMLElement>(selector) ?? null;
  const all = (selector: string) => [...(table.current?.querySelectorAll<HTMLElement>(selector) ?? [])];
  const at = (el: HTMLElement | null) => el?.getBoundingClientRect() ?? null;
  let last: { changes: Changes; now: Spots; before: Spots | null } | null = null;

  const places: TablePlaces = {
    table,
    middle: () => find('.top'),
    marble: () => find('.slab'),
    sign: () => find('.top > .plate'),
    portrait: (side) => find(`.player.${side} .portrait`),
    points: (side) => find(`.player.${side} .under b`),
    tai: () => find('.player.near .so-far'),
    // While your new tile flies in, its copy is in a .hand of its own.
    held: (side) => all(side === 'near' ? '.hand:not(.drawing) > button' : `.player.${side} .rack .tile`),
    lastHeld: (side) => find(`.player.${side} .rack .tile:last-child`),
    discard: () => find('.discards .tile:is(.latest, .marked)'),
    drawn: () => find('.hand:not(.drawing) > button.drawn'),
    set: (side, index) => (find(side === 'near' ? '.mine > .shown' : `.player.${side} .shown`)?.children[index] as HTMLElement | undefined) ?? null,
    bonus: (tile) => find(`[data-bonus='${tile}']`),
    playerAround: (el) => el.closest('.player'),
    measure(game, changes) {
      if (last?.changes === changes) return last.now;
      const row = find('.hand:not(.drawing)');
      const corner = at(row);
      const buttons = places.held('near');
      const yours = row && game ? inOrder(game.seats[game.you].hand ?? [], game.drawn) : [];
      const now: Spots = {
        discard: at(places.discard()),
        sign: at(places.sign()),
        hand: new Map(yours.map((tile, i) => {
          const { offsetLeft: x, offsetTop: y, offsetWidth, offsetHeight } = buttons[i];
          return [tile, { at: new DOMRect(corner!.x + x, corner!.y + y, offsetWidth, offsetHeight), x, y }];
        })),
        handWidth: row?.offsetWidth ?? 0,
        right: at(places.lastHeld('right')),
        far: at(places.lastHeld('far')),
        left: at(places.lastHeld('left')),
      };
      last = { changes, now, before: last?.now ?? null };
      return now;
    },
    before: (changes) => (last?.changes === changes ? last.before : last?.now ?? null),
  };
  return places;
}
