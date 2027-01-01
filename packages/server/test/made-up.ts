import type { Action, PlayerView } from '@sg-table-games/mahjong';
import type { Seat } from '../src/game.js';
import type { Identity } from '../src/identity.js';
import { emptyTable, keep, type Happening, type Saved } from '../src/keeper.js';
import type { ClientMessage, ErrorCode, ServerMessage, Snapshot } from '../src/messages.js';
import type { Timings } from '../src/timings.js';
import { checkAlone } from './secrets.js';

export const TIMINGS: Timings = {
  turn: 20_000, claim: 15_000, ready: 30_000, opening: 9_000, deal: 2_000, bot: [1_000, 1_000], pause: [500, 500],
  hold: 5_000, exit: 1_000, empty: 600_000, silent: 75_000,
};
/** More than any whole game needs */
const MOST_WAKES = 20_000;
type Brain = (view: PlayerView) => Action | null;
/** Never claims, and otherwise discards the first tile it can. */
export const passive: Brain = (v) => v.legal.find((a) => a.type === 'pass') ?? v.legal.find((a) => a.type === 'discard') ?? null;

/** Fails a test that changes the table it was given. */
function freeze<T>(value: T): T {
  if (typeof value !== 'object' || value === null || Object.isFrozen(value)) return value;
  Object.values(value).forEach(freeze);
  return Object.freeze(value);
}

/** Somebody with one connection to a made-up table. Every message they get is checked for hidden tiles. */
export class Guest {
  readonly player: Identity;
  readonly log: (ServerMessage & { at: number })[] = [];
  latest: Snapshot | null = null;
  connected = false;
  /** Chooses moves automatically when set */
  brain: Brain | null = null;

  constructor(private readonly at: MadeUpTable, name: string) {
    this.player = { playerId: `id-${name}`, name, avatar: null };
  }

  get table() { return this.latest!.table; }
  get game() { return this.latest!.game!; }
  /** Which seats' hands they can see */
  get open() { return this.game.seats.map((s) => s.hand !== null); }

  join(lastHeard: number | null = null) {
    this.connected = true;
    this.at.tell({ type: 'joined', player: this.player, lastHeard });
    return this;
  }
  drop(exited = false) {
    this.connected = false;
    this.at.tell({ type: 'gone', playerId: this.player.playerId, exited });
  }
  send(message: Exclude<ClientMessage, { type: 'join' }>) { this.at.tell({ type: 'sent', player: this.player, message }, this); }
  sit(seat: Seat) { this.send({ type: 'lobby', op: 'sit', seat }); }
  lobby(op: 'leave' | 'start' | 'continue' | 'ready' | 'back') { this.send({ type: 'lobby', op }); }
  show(on = true) { this.send({ type: 'lobby', op: 'show', on }); }
  act(action: Action, version = this.game.version, id: string = crypto.randomUUID()) { this.send({ type: 'action', id, version, action }); }
  discard() { this.act(this.game.legal.find((a) => a.type === 'discard')!); }

  /** The one answer to this, which must be a refusal */
  refused(send: () => void): ErrorCode {
    const from = this.log.length;
    send();
    const [answer, ...more] = this.log.slice(from);
    if (answer?.type !== 'error' || more.length) throw new Error(`Expected one refusal, not ${this.log.length - from} messages`);
    return answer.code;
  }

  receive(message: ServerMessage) {
    checkAlone(message);
    this.log.push({ ...message, at: this.at.now });
    if (message.type !== 'error') this.latest = message;
  }
}

/** Runs the table keeper with a clock that moves only when told to, so nothing waits and every run is the same. */
export class MadeUpTable {
  now = 1_000_000_000_000;
  saved: Saved = emptyTable();
  wakeAt: number | null = null;
  readonly guests: Guest[] = [];
  private readonly timings: Timings;
  private busy = false;

  constructor(timings: Partial<Timings> = {}, private readonly seed = '1a'.repeat(32)) {
    this.timings = { ...TIMINGS, ...timings };
  }

  guest(name = `Guest ${this.guests.length}`): Guest {
    const guest = new Guest(this, name);
    this.guests.push(guest);
    return guest.join();
  }

  /** People in seats 0 upwards. Nobody has pressed start. */
  seated(people: number): Guest[] {
    return Array.from({ length: people }, (_, i) => {
      const guest = this.guest();
      guest.sit(i as Seat);
      return guest;
    });
  }

  /** The same, in a game that has just begun */
  playing(people: number): Guest[] {
    const guests = this.seated(people);
    guests[0].lobby('start');
    return guests;
  }

  tell(what: Happening, from?: Guest) {
    const { now, timings } = this;
    const chance = { between: ([min]: [number, number]) => min, seed: () => this.seed };
    const { table, letters, wake } = keep(freeze(this.saved), what, { now, chance, timings });
    if (table !== this.saved) {
      this.saved = table ?? emptyTable();
      this.wakeAt = wake;
    }
    for (const { to, message } of letters) {
      for (const g of to === null ? [from!] : this.guests.filter((x) => x.connected && x.player.playerId === to)) g.receive(message);
    }
    this.think();
  }

  /** Lets time pass, waking the table whenever it asked to be. */
  pass(ms: number) {
    const until = this.now + ms;
    for (let i = 0; this.wakeAt !== null && this.wakeAt <= until; i++) {
      if (i > MOST_WAKES) throw new Error('The table keeps asking to be woken');
      this.wake();
    }
    this.now = until;
  }

  /** Wakes the table until this is true. */
  until(done: () => boolean, what: string) {
    for (let i = 0; !done(); i++) {
      if (this.wakeAt === null || i > MOST_WAKES) throw new Error(`Never got to ${what}`);
      this.wake();
    }
  }

  private wake() {
    this.now = Math.max(this.now, this.wakeAt!);
    this.wakeAt = null;
    this.tell({ type: 'woke', silent: [] });
  }

  /** Loses every connection and everything in memory, as a server restart does. */
  restart() {
    for (const g of this.guests) g.connected = false;
    this.saved = structuredClone(this.saved);
    this.tell({ type: 'loaded', online: new Set() });
  }

  /** Moves for everyone with a brain until they are all waiting. */
  private think() {
    if (this.busy) return;
    this.busy = true;
    const answered = new Map<Guest, string>();
    for (let moved = true; moved;) {
      moved = false;
      for (const g of this.guests) {
        const view = g.connected && g.brain ? g.latest?.game : null;
        if (!view || answered.get(g) === `${view.handNumber}/${view.version}`) continue;
        const action = g.brain!(view);
        if (!action || !view.legal.length) continue;
        answered.set(g, `${view.handNumber}/${view.version}`);
        g.act(action);
        moved = true;
      }
    }
    this.busy = false;
  }
}

/** Four people in a game, with whoever moves first apart */
export function four(at: MadeUpTable) {
  const guests = at.playing(4);
  const mover = guests[guests[0].game.turn];
  return { guests, mover, others: guests.filter((g) => g !== mover) };
}

/** People who have just played a hand without claiming anything */
export function played(at: MadeUpTable, people: number): Guest[] {
  const guests = at.playing(people);
  playHand(at, guests);
  return guests;
}

/** Plays to the end of this hand, then stops. */
export function playHand(at: MadeUpTable, guests: Guest[]) {
  for (const g of guests) g.brain = passive;
  at.until(() => ['hand-over', 'game-over'].includes(guests[0].game.phase), 'the end of the hand');
  for (const g of guests) g.brain = null;
}
/** Lets the game run to its end. This player gets ready after every hand, since nothing else starts the clock. */
export const finish = (at: MadeUpTable, g: Guest) => at.until(() => {
  if (g.latest?.game?.phase === 'hand-over' && !g.table.seats[g.table.you!].ready) g.lobby('ready');
  return g.latest?.game?.phase === 'game-over';
}, 'the end of the game');
