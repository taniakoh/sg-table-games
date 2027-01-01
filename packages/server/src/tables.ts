import { secure } from './chance.js';
import type { Code } from './code.js';
import { addressOf, freeCode, newCode, newTableId, readCode } from './links.js';
import type { Table } from './table.js';

export interface LinkEnv {
  /** "on" lets people make and join tables without Discord. */
  LINKS?: string;
  TABLES: DurableObjectNamespace<Table>;
  CODES: DurableObjectNamespace<Code>;
  /** How often one address may make a table, and how often it may try a code */
  NEW_TABLES: RateLimit;
  CODE_TRIES: RateLimit;
}

const answer = (value: unknown) => Response.json(value, { headers: { 'Cache-Control': 'no-store' } });
const notFound = () => new Response('Not found', { status: 404 });
const tooMany = () => new Response('Too many tries. Wait a minute.', { status: 429, headers: { 'Retry-After': '60' } });

/** POST /api/tables: makes a table that people can join by link or code. */
export async function makeTable(request: Request, env: LinkEnv): Promise<Response> {
  if (env.LINKS !== 'on') return notFound();
  if (!(await env.NEW_TABLES.limit({ key: addressOf(request) })).success) return tooMany();
  const id = newTableId();
  const code = await freeCode((c) => env.CODES.getByName(c).take(id), () => newCode(secure));
  if (!code) {
    console.error('Could not find a free code');
    return new Response('Could not make a table', { status: 503 });
  }
  await env.TABLES.getByName(id).open(id, code);
  return answer({ id, code });
}

/** POST /api/codes: finds the table that a code belongs to. */
export async function findTable(request: Request, env: LinkEnv): Promise<Response> {
  if (env.LINKS !== 'on') return notFound();
  // Before looking at the code, so that nothing about it is learnt for free.
  if (!(await env.CODE_TRIES.limit({ key: addressOf(request) })).success) return tooMany();
  const code = readCode(await request.json<{ code?: unknown }>().then((body) => body?.code, () => null));
  const id = code && await env.CODES.getByName(code).find();
  return id ? answer({ id }) : notFound();
}
