import { fileURLToPath } from 'node:url';
import { createTestHarness } from 'wrangler';
import type { Timings } from '../src/timings.js';
import { Player } from '../scripts/player.js';

const FAST: Timings = {
  turn: 60_000, claim: 60_000, ready: 60_000, look: 20_000, opening: 0, deal: 0, bot: [1, 5], pause: [1, 5],
  hold: 60_000, exit: 60_000, empty: 600_000, silent: 600_000,
};

/** Runs the real Worker locally. Timers are short unless a test changes them. */
export async function startServer(timings: Partial<Timings> = {}, vars: Record<string, string> = {}) {
  const harness = createTestHarness({
    workers: [{
      configPath: fileURLToPath(new URL('../wrangler.jsonc', import.meta.url)),
      vars: { TIMINGS: { ...FAST, ...timings }, GUESTS: 'on', ...vars },
    }],
  });
  const { url } = await harness.listen();
  let tables = 0;
  return {
    url,
    close: () => harness.close(),
    newTable: () => `test-${++tables}`,
    /** The tables and codes themselves, past every check on who may reach them */
    env: () => harness.getWorker<Storage>().getEnv(),
    /** Drops every socket and everything in memory, as a server restart does. */
    restart: (tableId: string) =>
      harness.getWorker().evictDurableObject('Table', { name: tableId, webSockets: 'close' }),
    /** Forgets everything in memory but keeps the sockets, as when a table sleeps between messages. */
    sleep: (tableId: string) =>
      harness.getWorker().evictDurableObject('Table', { name: tableId, webSockets: 'hibernate' }),
    /** People in seats 0 upwards. Nobody has pressed start. */
    async seated(tableId: string, people: number): Promise<Player[]> {
      const players: Player[] = [];
      for (let i = 0; i < people; i++) {
        const p = await new Player(url.href, tableId).join();
        await p.sit(i as 0 | 1 | 2 | 3);
        players.push(p);
      }
      return players;
    },
  };
}
/** What tests use of `src/table.ts` and `src/code.ts`, whose own types exist only in a Worker */
type Storage = {
  TABLES: { getByName(id: string): { open(id: string, code: string): Promise<void> } };
  CODES: { getByName(code: string): { take(id: string): Promise<boolean>; find(): Promise<string | null>; release(id: string): Promise<void> } };
};
export type Server = Awaited<ReturnType<typeof startServer>>;

export async function begin(players: Player[]) {
  players[0].send({ type: 'lobby', op: 'start' });
  await Promise.all(players.map((p) => p.until(() => !!p.latest?.game, 'the deal')));
}
