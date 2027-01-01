import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Player } from '../scripts/player.js';
import { guest, nameOf, newTable, refusal } from './link-guests.js';
import { startServer, type Server } from './server.js';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('connections that died without a word', () => {
  const SILENT = 2_500;
  let at: Server;
  beforeAll(async () => { at = await startServer({ silent: SILENT }, { GUESTS: '', LINKS: 'on' }); }, 60_000);
  afterAll(() => at?.close());
  /** The first is the host. The rest arrive together, in any order. */
  const crowd = async (id: string, count: number) => {
    const [host, ...rest] = Array.from({ length: count }, (_, i) => guest(at, id, `Guest ${i}`));
    await host.join();
    await Promise.all(rest.map((p) => p.join()));
    return [host, ...rest];
  };
  const keepAlive = (players: Player[]) => {
    const pings = setInterval(() => { for (const p of players) if (!p.dropped) p.sendRaw('ping'); }, 200);
    return () => clearInterval(pings);
  };

  it('do not keep friends out of a lobby', async () => {
    const { id } = await newTable(at);
    const [host, ...dead] = await crowd(id, 12);
    const stop = keepAlive([host]);
    expect(await refusal(at, id, 'Mei')).toBe('table-full');
    await wait(SILENT + 200);
    const mei = await guest(at, id, 'Mei').join();
    expect(mei.latest!.table.host).toBe(nameOf(host));
    await vi.waitFor(() => expect(dead.every((p) => p.dropped)).toBe(true), 4_000);
    stop();
    for (const p of [host, mei]) p.close();
  }, 30_000);

  it('make way at once for the same player', async () => {
    const { id } = await newTable(at);
    const [lost, ...others] = await crowd(id, 12);
    const stop = keepAlive(others);
    await wait(SILENT / 5 + 200);
    const back = await guest(at, id, 'Guest 0', lost.token).join();
    await vi.waitFor(() => expect(lost.dropped).toBe(true), 4_000);
    expect(nameOf(back)).toBe('Guest 0');
    // Nobody else gained a place.
    expect(await refusal(at, id, 'Mei')).toBe('table-full');
    stop();
    for (const p of [back, ...others]) p.close();
  }, 30_000);

  it('never keep a player from their seat, however many others are connected', async () => {
    const { id } = await newTable(at);
    const all = await crowd(id, 12);
    const stop = keepAlive(all);
    await all[0].sit(0);
    const second = await guest(at, id, 'Guest 0', all[0].token).join();
    expect(second.latest!.table.you).toBe(0);
    // But not without end
    const stopSecond = keepAlive([second]);
    expect(await refusal(at, id, 'Guest 0', all[0].token)).toBe('table-full');
    stopSecond();
    stop();
    for (const p of [second, ...all]) p.close();
  }, 30_000);

  it('do not use up places if they never joined, and never keep anyone from joining', async () => {
    const { id } = await newTable(at);
    const idle: Player[] = [];
    for (let i = 0; i < 30; i++) {
      const p = guest(at, id, 'Mei');
      await p.open();
      idle.push(p);
    }
    await vi.waitFor(() => expect(idle.filter((p) => !p.dropped)).toHaveLength(12), 4_000);
    const all = await crowd(id, 12);
    for (const p of [...all, ...idle]) p.close();
  }, 30_000);
});

describe('leaving and coming back', () => {
  const EXIT = 400;
  let at: Server;
  beforeAll(async () => { at = await startServer({ exit: EXIT }, { GUESTS: '', LINKS: 'on' }); }, 60_000);
  afterAll(() => at?.close());

  it('hands the lobby to the next person soon after the host leaves the table', async () => {
    const { id } = await newTable(at);
    const host = await guest(at, id, 'Mei').join();
    const friend = await guest(at, id, 'Ann').join();
    await host.sit(0);
    host.close(1000);
    await friend.until(() => friend.latest!.table.youHost && friend.latest!.table.seats[0].name === null, 'the host to go', 5_000);
    friend.close();
  }, 30_000);

  it('lets somebody put their name right in the lobby, also in their seat', async () => {
    const { id } = await newTable(at);
    const friend = await guest(at, id, 'Ann').join();
    const p = await guest(at, id, 'Mie').join();
    await p.sit(0);
    p.close();
    p.name = 'Mei';
    await p.join();
    expect(p.latest!.table).toMatchObject({ you: 0, me: { name: 'Mei' } });
    await friend.until(() => friend.latest!.table.seats[0].name === 'Mei', 'the new name');
    for (const x of [p, friend]) x.close();
  }, 30_000);

  it('does so for someone who was alone', async () => {
    const { id } = await newTable(at);
    const p = await guest(at, id, 'Mie').join();
    p.close(1000);
    p.name = 'Mei';
    await p.join();
    expect(nameOf(p)).toBe('Mei');
    p.close();
  });
});
