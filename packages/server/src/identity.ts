export interface Identity {
  /** Stable for one player. Safe to store; the token cannot be worked out from it. */
  playerId: string;
  name: string;
  /** Image address, or null to draw a placeholder */
  avatar: string | null;
}

export interface LoginEnv {
  /** "on" lets anyone play under a random token. Only `npm run dev` sets it. */
  GUESTS?: string;
  DISCORD_CLIENT_SECRET?: string;
}

const LASTS = 24 * 60 * 60 * 1000;
const encoder = new TextEncoder();

export const isGuest = (token: string): boolean => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(token);

/** Who a token belongs to, or null if it is not valid. */
export async function identify(token: string, env: LoginEnv, now = Date.now()): Promise<Identity | null> {
  if (isGuest(token)) return env.GUESTS === 'on' ? asGuest(token) : null;

  const [body, signature, extra] = token.split('.');
  if (!env.DISCORD_CLIENT_SECRET || !body || !signature || extra !== undefined) return null;
  try {
    const key = await signingKey(env.DISCORD_CLIENT_SECRET);
    if (!(await crypto.subtle.verify('HMAC', key, decode(signature), encoder.encode(body)))) return null;
    const { player, until } = JSON.parse(new TextDecoder().decode(decode(body))) as { player: Identity; until: number };
    return now < until ? player : null;
  } catch {
    return null;
  }
}

/** A token that proves the player logged in, so the server need not store sessions. */
export async function signToken(player: Identity, secret: string, now = Date.now()): Promise<string> {
  const body = encode(encoder.encode(JSON.stringify({ player, until: now + LASTS })));
  return `${body}.${encode(await crypto.subtle.sign('HMAC', await signingKey(secret), encoder.encode(body)))}`;
}

/** Derived from the client secret, so there is no extra secret to set up and the secret itself signs nothing. */
async function signingKey(secret: string): Promise<CryptoKey> {
  const hmac = { name: 'HMAC', hash: 'SHA-256' };
  const base = await crypto.subtle.importKey('raw', encoder.encode(secret), hmac, false, ['sign']);
  const derived = await crypto.subtle.sign('HMAC', base, encoder.encode('table session v1'));
  return crypto.subtle.importKey('raw', derived, hmac, false, ['sign', 'verify']);
}

/** Who a random token stands for. Without a name they get a made-up one. */
export async function asGuest(token: string, name?: string): Promise<Identity> {
  const hash = await crypto.subtle.digest('SHA-256', encoder.encode(token.toLowerCase()));
  const playerId = [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return { playerId, name: name ?? `Guest ${playerId.slice(0, 4).toUpperCase()}`, avatar: null };
}

const encode = (bytes: ArrayBuffer | Uint8Array): string =>
  btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const decode = (text: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
