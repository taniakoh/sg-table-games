import { Common, DiscordSDK } from '@discord/embedded-app-sdk';
import type { Session } from './session.js';

/** Discord serves the game from <client ID>.discordsays.com. */
const clientId = location.hostname.split('.')[0];
const sdk = new DiscordSDK(clientId);

export async function signIn(): Promise<Session> {
  await sdk.ready();
  // Computers and older phone apps do not support this.
  const { LANDSCAPE } = Common.OrientationLockStateTypeObject;
  sdk.commands.setOrientationLockState({ lock_state: LANDSCAPE }).catch(() => {});

  const { code } = await sdk.commands.authorize({
    client_id: clientId, response_type: 'code', state: '', prompt: 'none', scope: ['identify'],
  });
  const response = await fetch('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  if (!response.ok) throw new Error(`Login failed: ${response.status}`);
  const { token } = (await response.json()) as { token: string };
  return { tableId: sdk.instanceId, token, title: 'Mahjong' };
}
