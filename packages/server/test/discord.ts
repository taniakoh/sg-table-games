import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

/** A stand-in for the three Discord API calls the server makes. */
export async function fakeDiscord() {
  /** Login code to user */
  const users = new Map<string, { id: string; username: string; global_name: string | null; avatar: string | null }>();
  /** Session to the users in it */
  const sessions = new Map<string, string[]>();
  const calls: { path: string; authorization?: string; body: string }[] = [];
  const state = { down: false, scope: 'identify' };

  const server = createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    const path = request.url!;
    const { authorization } = request.headers;
    calls.push({ path, authorization, body });
    const reply = (status: number, value: unknown) =>
      response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(value));

    if (state.down) return reply(503, {});
    if (path === '/oauth2/token') {
      const form = new URLSearchParams(body);
      const ok = form.get('client_id') === 'app' && form.get('client_secret') === 'test-secret'
        && form.get('grant_type') === 'authorization_code' && users.has(form.get('code')!);
      return ok ? reply(200, { access_token: `access-${form.get('code')}`, scope: state.scope }) : reply(400, { error: 'invalid_grant' });
    }
    if (path === '/users/@me') {
      const user = users.get(authorization?.replace('Bearer access-', '') ?? '');
      return user ? reply(200, user) : reply(401, {});
    }
    const session = /^\/applications\/app\/activity-instances\/(.+)$/.exec(path)?.[1];
    if (!session || authorization !== 'Bot test-bot') return reply(401, {});
    const found = sessions.get(session);
    return found ? reply(200, { users: found }) : reply(404, { code: 0 });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    users, sessions, calls, state,
    close: () => new Promise((resolve) => { server.closeAllConnections(); server.close(resolve); }),
  };
}
