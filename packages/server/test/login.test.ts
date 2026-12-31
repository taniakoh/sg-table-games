import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { Player } from '../scripts/player.js';
import { identify, signToken } from '../src/identity.js';
import { fakeDiscord } from './discord.js';
import { begin, startServer, type Server } from './server.js';

let discord: Awaited<ReturnType<typeof fakeDiscord>>;
let server: Server;

beforeAll(async () => {
  discord = await fakeDiscord();
  for (const n of [1, 2, 3, 4]) {
    discord.users.set(`code-${n}`, { id: `10${n}`, username: `user${n}`, global_name: `Player ${n}`, avatar: n === 1 ? 'face' : null });
  }
  server = await startServer({}, {
    GUESTS: '', DISCORD_API: discord.url,
    DISCORD_CLIENT_ID: 'app', DISCORD_CLIENT_SECRET: 'test-secret', DISCORD_BOT_TOKEN: 'test-bot',
  });
}, 60_000);
beforeEach(() => { discord.state.down = false; discord.state.scope = 'identify'; });
afterAll(async () => { await server?.close(); await discord?.close(); });

const post = (body: string) => fetch(new URL('/api/login', server.url), { method: 'POST', body });
async function logIn(n: number): Promise<string> {
  const response = await post(JSON.stringify({ code: `code-${n}` }));
  expect(response.status).toBe(200);
  const body = await response.json() as { token: string; discordToken: string | null };
  expect(body).toEqual({ token: expect.any(String), discordToken: null });
  return body.token;
}
const dropped = (p: Player) => vi.waitFor(() => expect(p.dropped).toBe(true), 4_000);
/** What the server answers when this token joins the table */
async function refusal(tableId: string, token: string) {
  const p = new Player(server.url.href, tableId, token);
  const code = await p.nextError(() => p.connect());
  p.close();
  return code;
}

it('logs people in with Discord and starts a game in their session', async () => {
  const id = 'i-1-gc-2-3';
  discord.sessions.set(id, ['101', '102']);
  const players: Player[] = [];
  for (const n of [1, 2] as const) {
    const p = await new Player(server.url.href, id, await logIn(n)).join();
    expect(p.latest!.table).toMatchObject({ you: null, me: { name: `Player ${n}` } });
    await p.sit((n - 1) as 0 | 1);
    players.push(p);
  }
  await players[1].until(() => players[1].latest!.table.seats[1].connected, 'both seats');
  expect(players[1].latest!.table.seats.slice(0, 2)).toMatchObject([
    { name: 'Player 1', avatar: 'https://cdn.discordapp.com/avatars/101/face.png?size=256' },
    { name: 'Player 2', avatar: null },
  ]);
  await begin(players);
  const sent = JSON.stringify(players.map((p) => p.log));
  for (const secret of ['test-secret', 'test-bot', 'access-', players[0].token, players[1].token]) expect(sent).not.toContain(secret);

  // The same person on a second device, and after an outage at Discord, still has their seat.
  discord.state.down = true;
  const phone = await new Player(server.url.href, id, players[0].token).join();
  expect(phone.latest!.table.you).toBe(0);
  await server.restart(id);
  await dropped(players[1]);
  await players[1].reconnect();
  expect(players[1].latest!.table.you).toBe(1);
  for (const p of [...players, phone]) p.close();
  // The test tool alone takes about three seconds to restart a table.
}, 20_000);

it('gives players their own Discord token only if they allowed Rich Presence', async () => {
  discord.state.scope = 'identify rpc.activities.write';
  const response = await post('{"code":"code-1"}');
  expect(response.headers.get('Cache-Control')).toBe('no-store');
  const { token, discordToken } = await response.json() as { token: string; discordToken: string };
  expect(discordToken).toBe('access-code-1');
  // The session token goes to the table, so the Discord one must not be inside it.
  expect(atob(token.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))).not.toContain(discordToken);
});

it('keeps out anyone who is not in the session', async () => {
  discord.sessions.set('i-elsewhere', ['101']);
  const token = await logIn(3);
  expect(await refusal('i-elsewhere', token)).toBe('not-in-session');
  expect(await refusal('i-made-up', token)).toBe('not-in-session');
  // Each refusal comes after a second and a half of looking again.
}, 20_000);

it('waits for Discord to list someone who has just arrived', async () => {
  discord.sessions.set('i-slow', []);
  const p = new Player(server.url.href, 'i-slow', await logIn(4));
  const joined = p.join();
  setTimeout(() => discord.sessions.set('i-slow', ['104']), 200);
  await joined;
  p.close();
});

it('does not add somebody whose connection closed while they were being checked', async () => {
  discord.sessions.set('i-gone', []);
  const gone = new Player(server.url.href, 'i-gone', await logIn(4));
  await gone.connect();
  await vi.waitFor(() => expect(discord.calls.some((c) => c.path.endsWith('/i-gone'))).toBe(true), 4_000);
  gone.close();
  discord.sessions.set('i-gone', ['101', '104']);
  await new Promise((r) => setTimeout(r, 2_500));
  const p = await new Player(server.url.href, 'i-gone', await logIn(1)).join();
  // Whoever is there first is the host.
  expect(p.latest!.table.youHost).toBe(true);
  p.close();
}, 20_000);

it('closes the connection when Discord does not answer, so the client tries again', async () => {
  discord.sessions.set('i-down', ['101']);
  const p = new Player(server.url.href, 'i-down', await logIn(1));
  discord.state.down = true;
  await p.connect();
  await dropped(p);
  expect(p.log).toEqual([]);
});

it('refuses guests, forged tokens and expired ones', async () => {
  discord.sessions.set('i-tokens', ['101', '102']);
  const token = await logIn(1);
  const [body, signature] = token.split('.');
  const player = { playerId: '102', name: 'Player 2', avatar: null };
  const swapped = `${btoa(JSON.stringify({ player, until: Date.now() + 1e9 })).replace(/=+$/, '')}.${signature}`;
  const bad = [
    crypto.randomUUID(), 'guess', '.', body, `${body}.`, `${token}.x`, `${body}.!!`, swapped,
    await signToken(player, 'another-secret'), await signToken(player, 'test-secret', Date.now() - 25 * 60 * 60 * 1000),
  ];
  for (const t of bad) expect(await refusal('i-tokens', t), t).toBe('bad-token');
});

it('refuses bad login requests', async () => {
  for (const body of ['', 'null', '{}', '{"code":1}', JSON.stringify({ code: 'x'.repeat(201) })]) {
    expect((await post(body)).status, body).toBe(400);
  }
  expect((await post('{"code":"wrong"}')).status).toBe(401);
  discord.state.down = true;
  expect((await post('{"code":"code-1"}')).status).toBe(502);
});

it('signs names in any language', async () => {
  const player = { playerId: '9', name: '陈大文 🀄', avatar: null };
  expect(await identify(await signToken(player, 's'), { DISCORD_CLIENT_SECRET: 's' })).toEqual(player);
});
