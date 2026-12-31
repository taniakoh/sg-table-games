import type { RefObject } from 'react';
import type { Seat, Tile } from '@sg-table-games/mahjong';

/** The four sides of the table, in the order they play: mahjong goes round to the right. Yours is `near`. */
export const SIDES = ['near', 'right', 'far', 'left'] as const;
export type Side = (typeof SIDES)[number];

/** Which side a player sits on, seen from your seat */
export const sideOf = (seat: Seat, you: Seat): Side => SIDES[(seat - you + 4) % 4];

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
  /** The tiles someone holds, from left to right as they are drawn. Yours are your hand. */
  held: (side: Side) => HTMLElement[];
  /** The last of the tiles that somebody else holds */
  lastHeld: (side: Exclude<Side, 'near'>) => HTMLElement | null;
  /** The tile you just drew */
  drawn: () => HTMLElement | null;
  /** One of the sets someone has shown, counted from their first */
  set: (side: Side, index: number) => HTMLElement | null;
  /** A flower, season or animal beside whoever drew it */
  bonus: (tile: Tile) => HTMLElement | null;
  /** The player that something lies with. Your own sets and bonus tiles lie beside yours, not with it. */
  playerAround: (el: HTMLElement) => HTMLElement | null;
}

/** The only place that knows what these things are called in the page. When a class name or the order of the page changes, change it here. */
export function tablePlaces(): TablePlaces {
  const table: TablePlaces['table'] = { current: null };
  const find = (selector: string) => table.current?.querySelector<HTMLElement>(selector) ?? null;
  const all = (selector: string) => [...(table.current?.querySelectorAll<HTMLElement>(selector) ?? [])];
  return {
    table,
    middle: () => find('.top'),
    marble: () => find('.slab'),
    sign: () => find('.top > .plate'),
    portrait: (side) => find(`.player.${side} .portrait`),
    // While your new tile flies in, its copy is in a .hand of its own.
    held: (side) => all(side === 'near' ? '.hand:not(.drawing) > button' : `.player.${side} .rack .tile`),
    lastHeld: (side) => find(`.player.${side} .rack .tile:last-child`),
    drawn: () => find('.hand:not(.drawing) > button.drawn'),
    set: (side, index) => (find(side === 'near' ? '.mine > .shown' : `.player.${side} .shown`)?.children[index] as HTMLElement | undefined) ?? null,
    bonus: (tile) => find(`[data-bonus='${tile}']`),
    playerAround: (el) => el.closest('.player'),
  };
}
