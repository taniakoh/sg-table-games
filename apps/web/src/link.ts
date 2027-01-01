/** Playing by link or code, without Discord. Published builds have it only with VITE_LINKS=on, which deploy.yml sets. */
export const linksOn: boolean = import.meta.env.DEV || import.meta.env.VITE_LINKS === 'on';

const inAddress = () => new URLSearchParams(location.search).get('table') ?? '';

/** The table in the address, if it is one that people join by link. Chat apps often add the full stop or bracket after a link to it. */
export const linkedTable = (): string | null => /^web-[A-Za-z0-9_-]{22}/.exec(inAddress())?.[0] ?? null;

/** They opened a link to a table, but part of it is missing. */
export const linkDamaged = (): boolean => inAddress() !== '' && !linkedTable();
export const DAMAGED = 'That link is broken. Ask for the code!';
export const linkTo = (tableId: string): string => `/?table=${tableId}`;

/** Used when the browser keeps nothing for this site, so it lasts until the tab closes */
const spare = new Map<string, string>();
/** In development every tab is a separate player, so that one person can fill a table. */
const device = () => (import.meta.env.DEV ? sessionStorage : localStorage);
const tab = () => sessionStorage;

function recall(key: string, where: () => Storage): string | null {
  try { return where().getItem(key) ?? spare.get(key) ?? null; } catch { return spare.get(key) ?? null; }
}
function keep(key: string, value: string, where: () => Storage) {
  spare.set(key, value);
  try { where().setItem(key, value); } catch { /* The spare has it. */ }
}

/** Your secret, which gets you your seat back. It goes to the server and nowhere else: never into a link or a message to others. */
export function myToken(): string {
  const token = recall('token', device) ?? crypto.randomUUID();
  keep('token', token, device);
  return token;
}
export const myName = (): string => recall('name', device) ?? '';
export const keepName = (name: string) => keep('name', name, device);

/** The table this tab has joined, so that a reload goes straight back to it */
export const joinedTable = (): string | null => recall('joined', tab) || null;
export const keepJoined = (tableId: string | null) => keep('joined', tableId ?? '', tab);

/** The table to go to, or what to tell the player */
export type Answer = { id: string } | { problem: string };

/** Milliseconds */
const TIME_LIMIT = 10_000;

async function ask(path: string, body: object, notFound: string): Promise<Answer> {
  try {
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIME_LIMIT),
    });
    if (response.ok) return { id: ((await response.json()) as { id: string }).id };
    if (response.status === 429) return { problem: 'Too many tries. Wait a minute.' };
    if (response.status === 404) return { problem: notFound };
  } catch { /* No signal, or the server is down */ }
  return { problem: 'Could not reach the game. Try again.' };
}
export const newTable = () => ask('/api/tables', {}, 'You cannot make a table right now.');
export const findTable = (code: string) => ask('/api/codes', { code }, NO_CODE);
/** A closed table's code and a mistyped one look the same. */
export const NO_CODE = 'No table with that code. Check it again!';

/** In two halves, which are easier to read out */
export const showCode = (code: string): string => `${code.slice(0, 3)}-${code.slice(3)}`;

const wholeLink = () => `${location.origin}${linkTo(linkedTable()!)}`;

async function copy(text: string, done: string): Promise<string> {
  try {
    await navigator.clipboard.writeText(text);
    return done;
  } catch {
    return 'Could not copy';
  }
}

/** Copies the link alone, so that it can be pasted anywhere. Answers what to say about it. */
export const copyLink = (): Promise<string> => copy(wholeLink(), 'Link copied!');

/** What friends read in the chat, above the link. The code is for anyone who would rather type it. */
const invite = (code: string) => `Come play mahjong lah! 🀄\nTable code: ${showCode(code)}\n`;

/** Opens the share menu with the whole invite, or copies it where there is no menu. Answers what to say about it, if anything. */
export async function shareLink(code: string): Promise<string | null> {
  const text = invite(code), url = wholeLink();
  const copyInvite = () => copy(text + url, 'Invite copied!');
  if (!('share' in navigator)) return copyInvite();
  // Chrome on a computer can refuse to open its menu. That uses up the press, and copying afterwards hangs, so copy first.
  const copied = matchMedia('(pointer: coarse)').matches ? 'Could not share' : copyInvite();
  try {
    await navigator.share({ text, url });
    return null;
  } catch (error) {
    // They closed the menu.
    return (error as Error).name === 'AbortError' ? null : copied;
  }
}
