import { expect } from 'vitest';
import { Player } from '../scripts/player.js';
import type { Server } from './server.js';

/** People at tables joined by link, for the tests of those */

let addresses = 0;
/** Each test comes from its own address, because the limits last a minute. */
export const newAddress = () => `203.0.113.${++addresses}`;
export const post = (at: Server, path: string, body: unknown, address: string) =>
  fetch(new URL(path, at.url), { method: 'POST', body: JSON.stringify(body), headers: { 'CF-Connecting-IP': address } });
export async function newTable(at: Server): Promise<{ id: string; code: string }> {
  const response = await post(at, '/api/tables', {}, newAddress());
  expect(response.status).toBe(200);
  return response.json() as Promise<{ id: string; code: string }>;
}
export const find = async (at: Server, code: unknown, address = newAddress()) => {
  const response = await post(at, '/api/codes', { code }, address);
  return response.ok ? ((await response.json()) as { id: string }).id : response.status;
};
export function guest(at: Server, id: string, name?: string, token?: string) {
  const p = new Player(at.url.href, id, token);
  p.name = name;
  return p;
}
export async function refusal(at: Server, id: string, name?: string, token?: string) {
  const p = guest(at, id, name, token);
  const code = await p.nextError(() => p.connect());
  expect(p.latest).toBeNull();
  p.close();
  return code;
}
export const nameOf = (p: Player) => p.latest!.table.me.name;
