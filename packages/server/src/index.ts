import type { Env } from './table.js';

export { Table } from './table.js';

export default {
  async fetch(request, env) {
    const tableId = /^\/ws\/([A-Za-z0-9_-]{1,100})$/.exec(new URL(request.url).pathname)?.[1];
    if (!tableId || request.method !== 'GET') return new Response('Not found', { status: 404 });
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected a WebSocket', { status: 426 });
    }
    return env.TABLES.get(env.TABLES.idFromName(tableId)).fetch(request);
  },
} satisfies ExportedHandler<Env>;
