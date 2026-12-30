import { Common, DiscordSDK } from '@discord/embedded-app-sdk';
import type { Presence } from './presence.js';
import type { Session } from './session.js';

/** Discord serves the game from <client ID>.discordsays.com. */
const clientId = location.hostname.split('.')[0];
const sdk = new DiscordSDK(clientId);

export async function signIn(): Promise<Session> {
  await sdk.ready();
  // Computers and older phone apps do not support this.
  const { LANDSCAPE } = Common.OrientationLockStateTypeObject;
  sdk.commands.setOrientationLockState({ lock_state: LANDSCAPE }).catch(() => {});

  const ask = (scope: ('identify' | 'rpc.activities.write')[]) =>
    sdk.commands.authorize({ client_id: clientId, response_type: 'code', state: '', prompt: 'none', scope });
  // Nobody has to share what they are playing, so without that the game still logs in.
  const { code } = await ask(['identify', 'rpc.activities.write']).catch(() => ask(['identify']));
  const response = await fetch('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  if (!response.ok) throw new Error(`Login failed: ${response.status}`);
  const { token, discordToken } = (await response.json()) as { token: string; discordToken: string | null };
  return { tableId: sdk.instanceId, token, title: 'Mahjong', present: discordToken ? presenter(discordToken) : undefined };
}

/** Shows on the player's profile what they are doing. The game never waits for it, and carries on if Discord refuses. */
function presenter(discordToken: string): (presence: Presence) => void {
  const ready = sdk.commands.authenticate({ access_token: discordToken });
  const ignore = (error: unknown) => console.warn('Discord did not show Rich Presence:', error);
  ready.catch(ignore);
  return ({ details, state, picture, party }) => {
    const assets = { large_image: picture, large_text: 'SG Table Games' };
    ready.then(
      () => sdk.commands.setActivity({ activity: { type: 0, details, state, assets, ...(party && { party: { size: party } }) } }).catch(ignore),
      () => {},
    );
  };
}
