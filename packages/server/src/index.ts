import { logIn } from './discord.js';
import type { Env } from './table.js';
import { findTable, makeTable } from './tables.js';

export { Code } from './code.js';
export { Table } from './table.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/login' && request.method === 'POST') return logIn(request, env);
    if (pathname === '/api/tables' && request.method === 'POST') return makeTable(request, env);
    if (pathname === '/api/codes' && request.method === 'POST') return findTable(request, env);
    const tableId = /^\/ws\/([A-Za-z0-9_-]{1,100})$/.exec(pathname)?.[1];
    if (!tableId || request.method !== 'GET') return new Response('Not found', { status: 404 });
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected a WebSocket', { status: 426 });
    }
    return env.TABLES.get(env.TABLES.idFromName(tableId)).fetch(request);
  },
} satisfies ExportedHandler<Env>;
