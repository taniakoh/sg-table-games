import { isLinkTable } from '@sg-table-games/server/links';
import type { Presence } from './presence.js';

/** Who this player is and which table they are at. */
export interface Session {
  tableId: string;
  token: string;
  /** What they typed, at a table joined by link */
  name?: string;
  /** Updates the player's Discord profile. Missing in a browser. */
  present?: (presence: Presence) => void;
}

const params = new URLSearchParams(location.search);

/** Discord adds these to the address when it opens the game. */
export const inDiscord = params.has('frame_id') && params.has('instance_id');

/** Development only: a named table that needs no code, such as ?table=main */
export const atNamedTable = import.meta.env.DEV && !!params.get('table') && !isLinkTable(params.get('table')!);

/** In a browser, for development: tabs with the same ?table= share a table, and sessionStorage keeps each tab a separate player. */
export function browserSession(): Session {
  const id = params.get('table') ?? '';
  const tableId = /^[A-Za-z0-9_-]{1,100}$/.test(id) ? id : 'main';
  const token = sessionStorage.getItem('token') ?? crypto.randomUUID();
  sessionStorage.setItem('token', token);
  return { tableId, token };
}

let signingIn: Promise<Session> | null = null;

/** Logs in through Discord. Calls made while one is under way share it. */
export function discordSession(): Promise<Session> {
  signingIn ??= import('./discord.js').then((d) => d.signIn()).finally(() => { signingIn = null; });
  return signingIn;
}
