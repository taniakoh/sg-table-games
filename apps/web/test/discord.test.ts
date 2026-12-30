import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';

const commands = vi.hoisted(() => ({
  setOrientationLockState: vi.fn(async () => ({})), authorize: vi.fn(), authenticate: vi.fn(), setActivity: vi.fn(),
}));
vi.mock('@discord/embedded-app-sdk', () => ({
  Common: { OrientationLockStateTypeObject: { LANDSCAPE: 3 } },
  DiscordSDK: class { instanceId = 'i-1'; commands = commands; ready = async () => {}; },
}));

const presence = { details: 'Playing mahjong', state: 'East round, hand 1', picture: 'mahjong', party: [2, 4] as [number, number] } as const;
let discordToken: string | null;
let signIn: typeof import('../src/discord.js').signIn;
beforeAll(async () => {
  vi.stubGlobal('location', { hostname: 'app.discordsays.com' });
  ({ signIn } = await import('../src/discord.js'));
}, 30_000);
beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ token: 'session', discordToken })));
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  discordToken = 'theirs';
  commands.authorize.mockReset().mockResolvedValue({ code: 'c' });
  commands.authenticate.mockReset().mockResolvedValue({});
  commands.setActivity.mockReset().mockResolvedValue({});
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('shows the picture on the profile once Discord knows the player', async () => {
  const session = await signIn();
  session.present!(presence);
  await vi.waitFor(() => expect(commands.setActivity).toHaveBeenCalledOnce());
  expect(commands.authenticate).toHaveBeenCalledWith({ access_token: 'theirs' });
  expect(commands.setActivity.mock.calls[0][0].activity).toMatchObject({ details: 'Playing mahjong', assets: { large_image: 'mahjong' }, party: { size: [2, 4] } });
});

it('still logs in without Rich Presence if the player says no to it', async () => {
  commands.authorize.mockRejectedValueOnce(new Error('denied'));
  discordToken = null;
  const session = await signIn();
  expect(commands.authorize.mock.calls.map(([a]) => a.scope)).toEqual([['identify', 'rpc.activities.write'], ['identify']]);
  expect(session).toMatchObject({ token: 'session', present: undefined });
  expect(commands.authenticate).not.toHaveBeenCalled();
});

it('carries on when Discord refuses the player or the picture', async () => {
  commands.authenticate.mockRejectedValueOnce(new Error('no'));
  (await signIn()).present!(presence);
  await vi.waitFor(() => expect(console.warn).toHaveBeenCalledOnce());
  expect(commands.setActivity).not.toHaveBeenCalled();

  commands.setActivity.mockRejectedValueOnce(new Error('no'));
  (await signIn()).present!(presence);
  await vi.waitFor(() => expect(console.warn).toHaveBeenCalledTimes(2));
});
