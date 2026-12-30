export interface Identity {
  /** Stable for one player. Safe to store; the token cannot be worked out from it. */
  playerId: string;
  name: string;
}

/**
 * Temporary login: any random UUID is a player, so each browser tab is separate.
 * Discord login replaces this function in milestone 3.
 */
export async function identify(token: string): Promise<Identity | null> {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(token)) return null;
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token.toLowerCase()));
  const playerId = [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return { playerId, name: `Guest ${playerId.slice(0, 4).toUpperCase()}` };
}
