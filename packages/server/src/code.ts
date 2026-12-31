import { DurableObject } from 'cloudflare:workers';

const KEY = 'table';

/** Remembers which table one lobby code belongs to. There is one of these for each code, so no two tables can take the same. */
export class Code extends DurableObject {
  /** Returns false if another table has it. */
  take(tableId: string): boolean {
    if (this.find() !== null) return false;
    this.ctx.storage.kv.put(KEY, tableId);
    return true;
  }

  find(): string | null {
    return this.ctx.storage.kv.get<string>(KEY) ?? null;
  }

  /** Does nothing if the code has gone to another table since. */
  async release(tableId: string): Promise<void> {
    if (this.find() === tableId) await this.ctx.storage.deleteAll();
  }
}
