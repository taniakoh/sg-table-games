import { signToken, type LoginEnv } from './identity.js';

export interface DiscordEnv extends LoginEnv {
  DISCORD_CLIENT_ID?: string;
  DISCORD_BOT_TOKEN?: string;
  /** Tests point this at a stand-in */
  DISCORD_API?: string;
}

/** Milliseconds */
const TIME_LIMIT = 2_500;
/** Discord can take a moment to list somebody who has just opened the game. */
const LOOK_AGAIN = [500, 1_000];

const call = (env: DiscordEnv, path: string, init: RequestInit = {}) =>
  fetch(`${env.DISCORD_API ?? 'https://discord.com/api/v10'}${path}`, {
    ...init,
    headers: { 'User-Agent': `DiscordBot (https://${env.DISCORD_CLIENT_ID}.discordsays.com, 1.0)`, ...init.headers },
    signal: AbortSignal.timeout(TIME_LIMIT),
  });

/** What Rich Presence needs from the player */
const PRESENCE = 'rpc.activities.write';

/**
 * POST /api/login: swaps the code from Discord's login for a session token.
 * Players who allow Rich Presence also get their own Discord token, because Discord's SDK asks for it. It is never stored.
 */
export async function logIn(request: Request, env: DiscordEnv): Promise<Response> {
  const { DISCORD_CLIENT_ID: id, DISCORD_CLIENT_SECRET: secret } = env;
  if (!id || !secret) {
    console.error('Set DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET. See docs/discord-setup.md.');
    return new Response('Discord login is not set up', { status: 503 });
  }
  const code = await request.json<{ code?: unknown }>().then((body) => body?.code, () => null);
  if (typeof code !== 'string' || !code || code.length > 200) return new Response('Expected a code', { status: 400 });

  try {
    const exchange = await call(env, '/oauth2/token', {
      method: 'POST',
      body: new URLSearchParams({ client_id: id, client_secret: secret, grant_type: 'authorization_code', code }),
    });
    if (!exchange.ok) return refused('the login code', exchange);
    const { access_token, scope } = await exchange.json<{ access_token: string; scope?: string }>();
    const me = await call(env, '/users/@me', { headers: { Authorization: `Bearer ${access_token}` } });
    if (!me.ok) return refused('the user', me);
    const user = await me.json<{ id: string; username: string; global_name: string | null; avatar: string | null }>();
    const player = {
      playerId: user.id,
      name: user.global_name || user.username,
      avatar: user.avatar && `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=256`,
    };
    const discordToken = scope?.split(' ').includes(PRESENCE) ? access_token : null;
    return Response.json({ token: await signToken(player, secret), discordToken }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Discord did not answer the login:', String(error));
    return new Response('Discord did not answer', { status: 502 });
  }
}

/** Only the status is logged, never the code or token. */
function refused(what: string, response: Response): Response {
  console.error(`Discord refused ${what}: ${response.status}`);
  const theirFault = response.status === 429 || response.status >= 500;
  return new Response('Discord refused the login', { status: theirFault ? 502 : 401 });
}

/** Asks Discord whether a user has this session open. */
export async function inSession(env: DiscordEnv, instanceId: string, userId: string): Promise<boolean | 'no answer'> {
  if (!env.DISCORD_BOT_TOKEN) {
    console.error('Set DISCORD_BOT_TOKEN. See docs/discord-setup.md.');
    return 'no answer';
  }
  for (let look = 0; ; look++) {
    try {
      const path = `/applications/${env.DISCORD_CLIENT_ID}/activity-instances/${encodeURIComponent(instanceId)}`;
      const response = await call(env, path, { headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}` } });
      if (response.ok) {
        const { users } = await response.json<{ users: string[] }>();
        if (users.includes(userId)) return true;
      } else if (response.status !== 404) {
        console.error(`Discord refused the session check: ${response.status}`);
        return 'no answer';
      }
    } catch (error) {
      console.error('Discord did not answer the session check:', String(error));
      return 'no answer';
    }
    if (look === LOOK_AGAIN.length) return false;
    await new Promise((resolve) => setTimeout(resolve, LOOK_AGAIN[look]));
  }
}
