/**
 * Runs the table: who holds a seat, when a bot steps in, what waits during a pause and when the clock stops. It has no
 * sockets, storage or clock of its own. `table.ts` tells it what happened and when, and does what it answers.
 */
import type { Chance } from './chance.js';
import * as game from './game.js';
import type { Action, GameEvent, GameState, Seat, Step } from './game.js';
import type { Identity } from './identity.js';
import type { ClientMessage, ErrorCode, SeatInfo, ServerMessage, Snapshot } from './messages.js';
import { levelFor, withDefaults, type Settings } from './settings.js';
import { resumeDeadline, type Timings } from './timings.js';

interface SeatRecord {
  /** null for a bot */
  player: Identity | null;
  ready: boolean;
  /** Agrees to show everyone's hands after this round */
  agreed?: boolean;
  /** What this player wants after the game */
  choice?: SeatInfo['choice'];
  /** IDs of this player's latest accepted actions */
  recent: string[];
  /** Who takes this bot's seat when the next hand starts */
  next?: Identity | null;
  /** The name of whoever gave up this seat during the game, until a person takes it */
  left?: string;
  /** They closed the game while its final result was up, so a bot takes this seat if the others play on */
  quit?: boolean;
  /** When a move was last made for this player, by a bot or because their time ran out */
  playedAt?: number;
  /** They came back to find that a move was made for them, and have not been told yet */
  tell?: boolean;
}

/** Someone at the table, seated or not. */
interface Person {
  player: Identity;
  /** When their last connection dropped, or null while connected. They stay listed until the hold runs out. */
  leftAt: number | null;
  /** They closed the game, rather than losing their connection, so they are not waited for as long and lose their seat. */
  exited?: boolean;
}

/** Everything that must survive a restart. */
export interface Saved {
  seats: (SeatRecord | null)[];
  /** Longest here first, so the first is the host */
  people: Person[];
  /** null until the host changes something */
  settings: Settings | null;
  /** When the last person dropped. The clock stops until somebody returns. */
  emptySince: number | null;
  state: GameState | null;
  /** Everyone agreed, so all hands of the finished round are shown */
  shown: boolean;
  /** Oldest version an action may name. Older than the current one only while a claim is being answered. */
  oldestVersion: number;
  /** An update nobody has been sent yet. Until `at`, players still see the state before it. */
  held: { at: number; events: GameEvent[] } | null;
  deadline: number | null;
  botAt: number | null;
  /** When the opening of this hand is over. No bot moves before then. */
  opensAt: number;
  /** The table's own ID and lobby code. A table joined by link exists only while it has these, and a Discord table never does. */
  link: { id: string; code: string } | null;
}

export type Happening =
  /** Someone made this table, to be joined by link or code. Nobody is here yet. */
  | { type: 'opened'; link: { id: string; code: string } }
  /** The table was read back after a restart or a sleep. `online` holds the player ID of everyone still connected. */
  | { type: 'loaded'; online: ReadonlySet<string> }
  /** Someone connected. `lastHeard` is when any other connection of theirs last said something, or null without one. */
  | { type: 'joined'; player: Identity; lastHeard: number | null }
  /** Someone's last connection closed. `exited` if they closed the game, rather than losing their signal. */
  | { type: 'gone'; playerId: string; exited: boolean }
  /** Someone connected sent this */
  | { type: 'sent'; player: Identity; message: Exclude<ClientMessage, { type: 'join' }> }
  /** The time asked for has come. `silent` lists people whose last connection turned out to be dead, and when each last said something. */
  | { type: 'woke'; silent: { playerId: string; lastHeard: number }[] };

/** What the table does not decide for itself */
export interface Given {
  /** Milliseconds */
  now: number;
  chance: Chance;
  timings: Timings;
}

export interface Letter {
  /** A player ID, for every connection that player has. Null for only the connection whose message this answers. */
  to: string | null;
  message: ServerMessage;
}

export interface Kept {
  /** The very table that was passed in if there is nothing to save, or null once it should be deleted */
  table: Saved | null;
  /** In the order to send them */
  letters: Letter[];
  /** When to say `woke`, or null for never. It means nothing if there is nothing to save. */
  wake: number | null;
}

const RECENT_IDS = 20;

export const emptyTable = (): Saved => ({
  seats: Array.from({ length: game.PLAYERS }, () => null),
  people: [], settings: null, emptySince: null,
  state: null, shown: false, oldestVersion: 0, held: null, deadline: null, botAt: null, opensAt: 0, link: null,
});

/** The names of everyone else here, or whose seat is still theirs */
export const namesBesides = (table: Saved, playerId: string): string[] =>
  [...table.people.map((p) => p.player), ...table.seats.flatMap((s) => s?.player ?? [])]
    .filter((p) => p.playerId !== playerId).map((p) => p.name);

/** The name somebody with a seat, or waiting for one, goes by in the game under way. In the lobby a name can still change. */
export const nameOf = (table: Saved, playerId: string): string | null =>
  (table.state && table.seats.flatMap((s) => [s?.player ?? [], s?.next ?? []].flat()).find((p) => p.playerId === playerId)?.name) ?? null;

export function seatOf(table: Saved, player: Identity): Seat | null {
  const i = table.seats.findIndex((s) => s?.player?.playerId === player.playerId);
  return i < 0 ? null : (i as Seat);
}

/** Works out what becomes of the table. It never changes the one it is given. */
export function keep(table: Saved, what: Happening, given: Given): Kept {
  const keeper = new Keeper(table, given);
  keeper.take(what);
  const { t, letters, closed } = keeper;
  if (closed) return { table: null, letters, wake: null };
  return { table: t, letters, wake: t === table ? null : keeper.wake() };
}

/** Works on a copy of the table for one happening. */
class Keeper {
  t: Saved;
  /** Everyone has been gone too long. */
  closed = false;
  readonly letters: Letter[] = [];
  private readonly now: number;
  private readonly chance: Chance;
  private readonly timings: Timings;

  constructor(private readonly before: Saved, { now, chance, timings }: Given) {
    // Deep enough for every change made here. The game's state and events are replaced, never changed.
    this.t = {
      ...before,
      seats: before.seats.map((s) => s && { ...s }),
      people: before.people.map((p) => ({ ...p })),
      held: before.held && { ...before.held },
    };
    this.now = now;
    this.chance = chance;
    this.timings = timings;
  }

  take(what: Happening) {
    switch (what.type) {
      case 'opened': return this.opened(what.link);
      case 'loaded': return this.loaded(what.online);
      case 'joined': return this.joined(what.player, what.lastHeard);
      case 'gone': return this.gone(what.playerId, what.exited);
      case 'woke': return this.woke(what.silent);
      case 'sent':
        if (what.message.type === 'action') this.action(what.player, what.message);
        else this.lobby(what.player, what.message);
    }
  }

  /** Leaves the table exactly as it was. */
  private nothing() {
    this.t = this.before;
  }

  // -------------------------------------------------------------- coming and going

  private opened(link: { id: string; code: string }) {
    this.t.link = link;
    // It counts as empty from the start, so one that nobody joins does not stay.
    this.t.emptySince = this.now;
  }

  private loaded(online: ReadonlySet<string>) {
    const { t, now } = this;
    const { deadline, emptySince } = t;
    // While the table was empty its clock was stopped, so nothing can be late.
    if (deadline !== null && emptySince === null) {
      const limit = this.timeLimit();
      t.deadline = limit === null ? null : resumeDeadline(deadline, limit, now);
    }
    // A restart drops sockets without a word. Waking from hibernation keeps them.
    for (const p of t.people) if (!online.has(p.player.playerId)) this.markGone(p, now);
    // A game saved before people were recorded waits for them like any other.
    if (t.state && !t.people.length) t.emptySince ??= now;
    const changed = t.deadline !== deadline || t.emptySince !== emptySince
      || t.people.some((p, i) => p.leftAt !== this.before.people[i].leftAt);
    if (!changed) this.nothing();
  }

  private joined(player: Identity, lastHeard: number | null) {
    this.noteMissed(player, lastHeard);
    this.arrived(player);
    this.sendViews();
  }

  private gone(playerId: string, exited: boolean) {
    const person = this.t.people.find((p) => p.player.playerId === playerId);
    if (!person || person.leftAt !== null) return this.nothing();
    this.markGone(person, this.now);
    person.exited = exited;
    this.sendViews();
  }

  private markGone(person: Person, leftAt: number) {
    person.leftAt ??= leftAt;
    if (this.t.people.every((p) => p.leftAt !== null)) this.t.emptySince ??= this.now;
  }

  /** Marks people whose connection died without closing, then gives up on those whose hold has run out. */
  private checkPeople(silent: { playerId: string; lastHeard: number }[]) {
    const { t, now } = this;
    let changed = false;
    for (const { playerId, lastHeard } of silent) {
      const person = t.people.find((p) => p.player.playerId === playerId);
      if (!person || person.leftAt !== null) continue;
      this.markGone(person, lastHeard);
      changed = true;
    }
    // With nobody left, holds stop along with everything else.
    if (t.emptySince === null) {
      const here = t.people.filter((p) => now < this.heldUntil(p));
      if (here.length < t.people.length) {
        changed = true;
        if (t.state) {
          for (const { player, exited } of t.people) {
            const seat = this.seatOf(player);
            if (!exited || seat === null || here.some((p) => p.player.playerId === player.playerId)) continue;
            // The final ranking still names everyone who played to the end.
            if (game.stage(t.state) === 'game-over') t.seats[seat]!.quit = true;
            else this.giveToBot(player, seat);
          }
        }
        // From here on nobody knows when they dropped, so a move made while they were still here must not count.
        for (const p of t.people) {
          const seat = here.includes(p) ? null : this.seatOf(p.player);
          if (seat !== null && (t.seats[seat]!.playedAt ?? 0) < p.leftAt!) delete t.seats[seat]!.playedAt;
        }
        t.people = here;
        if (!t.state) t.seats = t.seats.map((s) => (s?.player && this.isHere(s.player) ? s : null));
        for (const s of t.seats) if (s?.next && !this.isHere(s.next)) s.next = null;
        this.closeIfDeserted();
        // A bot now holds a seat somebody was waiting for, and bots agree.
        this.showIfAgreed();
      }
    }
    if (changed) this.sendViews();
  }

  /** When this person is given up on */
  private heldUntil({ leftAt, exited }: Person): number {
    const { hold, exit } = this.timings;
    return leftAt === null ? Infinity : leftAt + (exited ? exit : hold);
  }

  /** True until their hold runs out. */
  private isHere(player: Identity): boolean {
    return this.t.people.some((p) => p.player.playerId === player.playerId);
  }

  /**
   * Notes whether a move was made for someone while they were gone. Their old connection may still look open, if they
   * lost their signal, so then what counts is when it last said anything. Call this before `arrived`.
   */
  private noteMissed(player: Identity, lastHeard: number | null) {
    const { t } = this;
    const seat = this.seatOf(player);
    if (seat === null) return;
    const record = t.seats[seat]!;
    const known = t.people.find((p) => p.player.playerId === player.playerId);
    const goneAt = !known ? 0 : known.leftAt ?? lastHeard ?? 0;
    if (t.state && record.playedAt !== undefined && record.playedAt >= goneAt) record.tell = true;
    delete record.playedAt;
  }

  private arrived(player: Identity) {
    const { t } = this;
    const known = t.people.find((p) => p.player.playerId === player.playerId);
    if (known) Object.assign(known, { player, leftAt: null, exited: false });
    else t.people.push({ player, leftAt: null });
    // They may have put their name right. During a game it stays as it was.
    const seat = this.seatOf(player);
    if (seat !== null) {
      if (!t.state) t.seats[seat]!.player = player;
      delete t.seats[seat]!.quit;
    }
    if (t.emptySince === null) return;
    // Start the clock again where it stopped.
    const stopped = this.now - t.emptySince;
    t.emptySince = null;
    if (t.deadline !== null) t.deadline += stopped;
    if (t.botAt !== null) t.botAt += stopped;
    t.opensAt += stopped;
    if (t.held) t.held.at += stopped;
    for (const p of t.people) if (p.leftAt !== null) p.leftAt += stopped;
    for (const s of t.seats) if (s?.playedAt !== undefined) s.playedAt += stopped;
  }

  /** Does whatever is due. Being woken twice does nothing the second time. */
  private woke(silent: { playerId: string; lastHeard: number }[]) {
    const { t, now } = this;
    if (t.emptySince !== null) {
      if (now - t.emptySince >= this.timings.empty) this.closed = true;
      return;
    }
    this.checkPeople(silent);
    if (t.emptySince !== null) return;
    if (t.held && t.held.at <= now) {
      const { events } = t.held;
      t.held = null;
      this.sendEvents(events);
    }
    if (!t.held && t.botAt !== null && t.botAt <= now) {
      t.botAt = null;
      this.playFor('bot', (state, seat) => this.botMove(state, seat));
    } else if (!t.held && t.deadline !== null && t.deadline <= now) {
      if (game.stage(t.state!) === 'round-over') this.nextRound();
      else this.playFor('anyone', game.timeout);
    }
    if (!t.held && t.state) {
      if (game.stage(t.state) === 'round-over' && this.allReady()) this.nextRound();
      // Whoever had not chosen may be gone.
      this.goOnIfAgreed();
      // Somebody's hold may have run out on their own turn.
      this.wakeBots();
    }
  }

  // -------------------------------------------------------------- lobby

  private lobby(player: Identity, message: ClientMessage & { type: 'lobby' }) {
    const { t } = this;
    const stage = t.state && game.stage(t.state);
    const playing = stage !== null && stage !== 'game-over';
    const seat = this.seatOf(player);
    if (t.held) {
      // Players have not been shown the result yet, so nothing may depend on it. Asking for a seat does not.
      if (message.op === 'sit' || message.op === 'leave') return this.askForSeat(player, message);
      return this.reject('not-now');
    }

    if (message.op === 'ready') {
      if (seat === null) return this.reject('not-seated');
      if (stage !== 'round-over') return this.reject('not-now');
      t.seats[seat]!.ready = true;
      if (this.allReady()) return this.nextRound();
      this.timeNextRound();
      return this.sendViews();
    }

    if (message.op === 'show') {
      if (seat === null) return this.reject('not-seated');
      if (stage !== 'round-over' && stage !== 'game-over') return this.reject('not-now');
      // Everyone has seen the hands, so nothing can be taken back.
      if (t.shown) return this.nothing();
      t.seats[seat]!.agreed = message.on;
      this.showIfAgreed();
      return this.sendViews();
    }

    if (message.op === 'rules') {
      if (player.playerId !== t.people[0]?.player.playerId) return this.reject('not-host');
      if (t.state) return this.reject('not-now');
      t.settings = message.settings;
      return this.sendViews();
    }

    // Someone still waiting when the game ends may stop. That is not leaving, so the result stays up for everyone else.
    const stopping = message.op === 'leave' && t.seats.some((s) => s?.next?.playerId === player.playerId);
    if (playing || stopping) return this.askForSeat(player, message);

    if (message.op === 'start' || message.op === 'continue') {
      if (seat === null) return this.reject('not-seated');
      if (stage === 'game-over') {
        t.seats[seat]!.choice = message.op === 'start' ? 'again' : 'continue';
        return this.goOnIfAgreed() ? undefined : this.sendViews();
      }
      if (message.op === 'continue') return this.reject('not-now');
      if (!this.mayStart(player)) return this.reject('not-host');
      return this.newGame();
    }

    if (message.op === 'back' && stage !== 'game-over') return this.reject('not-now');
    if (message.op === 'back' && seat === null) return this.reject('not-seated');

    // Changing seats after a game closes it, so nobody is shown another seat's final hand.
    let seats = this.swappedSeats().map((s) => (s?.player && this.isHere(s.player) ? s : null));
    if (message.op === 'sit') {
      const there = seats[message.seat];
      if (there && there.player!.playerId !== player.playerId) return this.reject('seat-taken');
      // They may also have just been given the seat they were waiting for.
      seats = seats.map((s) => (s?.player?.playerId === player.playerId ? null : s));
      seats[message.seat] = { player, ready: false, recent: [] };
    } else if (message.op === 'leave') {
      if (seat === null) return this.reject('not-seated');
      seats[seat] = null;
    }
    Object.assign(t, { seats, state: null, deadline: null, botAt: null });
    this.sendViews();
  }

  /** Bots take every seat without a person who is here. */
  private newGame() {
    this.t.seats = this.swappedSeats().map((s) => ({ player: s?.player && this.isHere(s.player) ? s.player : null, ready: false, recent: [] }));
    this.commit(game.start(this.settings().rules, this.chance.seed()));
  }

  /** After a game, plays what everyone has chosen, if they all want the same. Nobody waits for bots, or for people who are gone. */
  private goOnIfAgreed(): boolean {
    const { t } = this;
    if (!t.state || t.held || game.stage(t.state) !== 'game-over') return false;
    const [first, ...others] = t.seats.filter((s) => this.isPlaying(s!)).map((s) => s!.choice);
    if (!first || others.some((choice) => choice !== first)) return false;
    if (first === 'again') this.newGame();
    else {
      // It is the same game, so whoever only lost their connection keeps their seat.
      t.seats = this.swappedSeats().map((s) => (s!.quit ? { player: null, ready: false, recent: [], left: s!.player!.name } : s));
      this.commit(game.continued(t.state));
    }
    return true;
  }

  /** The host starts from the lobby, or anyone seated if the host has no seat. After a game, anyone seated has a say. */
  private mayStart(player: Identity): boolean {
    const { state, people } = this.t;
    if (this.seatOf(player) === null) return false;
    if (state) return game.stage(state) === 'game-over';
    const host = people[0]?.player;
    return !host || host.playerId === player.playerId || this.seatOf(host) === null;
  }

  /** During a game, someone without a seat may ask for a bot's from the next hand, or change their mind. Someone with a seat may give it up. */
  private askForSeat(player: Identity, message: ClientMessage & { type: 'lobby' }) {
    const { seats } = this.t;
    const seat = this.seatOf(player);
    if (message.op === 'leave' && seat !== null) return this.leaveGame(player, seat);
    const asked = seats.find((s) => s!.next?.playerId === player.playerId);
    if (message.op === 'sit' && seat === null) {
      const there = seats[message.seat]!;
      if (there.player || (there.next && there !== asked)) return this.reject('seat-taken');
      if (asked) asked.next = null;
      there.next = player;
    } else if (message.op === 'leave' && asked) {
      asked.next = null;
      this.closeIfDeserted();
    } else {
      return this.reject('not-now');
    }
    this.sendViews();
  }

  /**
   * Gives a player's seat to a bot at once, along with its hand and points. During a pause nobody is told until it
   * ends, not even the player who left, because an answer could give away the hidden result.
   */
  private leaveGame(player: Identity, seat: Seat) {
    const { t } = this;
    this.giveToBot(player, seat);
    this.closeIfDeserted();
    if (t.state && !t.held) {
      // They may have been the only one who had not agreed, or was not ready.
      this.showIfAgreed();
      if (game.stage(t.state) === 'round-over' && this.allReady()) return this.nextRound();
      this.wakeBots();
    }
    this.sendViews();
  }

  private giveToBot(player: Identity, seat: Seat) {
    this.t.seats[seat] = { player: null, ready: false, recent: [], left: player.name };
    this.timeNextRound();
  }

  /** Ends a game that nobody has a seat in or is waiting to join. Someone who dropped still has theirs. */
  private closeIfDeserted() {
    const { t } = this;
    if (!t.state || t.seats.some((s) => s?.player || s?.next)) return;
    Object.assign(t, { seats: emptyTable().seats, state: null, held: null, deadline: null, botAt: null });
  }

  /** Sets a time for bots to move, if one has become due to since the last move. */
  private wakeBots() {
    const { t } = this;
    if (t.botAt === null && this.waiting('bot').length) t.botAt = Math.max(this.now, t.opensAt) + this.chance.between(this.timings.bot);
  }

  /** The seats once bots' have gone to the people who asked for them */
  private swappedSeats(): Saved['seats'] {
    return this.t.seats.map((s) =>
      s?.next && this.isHere(s.next) ? { player: s.next, ready: false, recent: [] } : s && { ...s, next: null });
  }

  /** Nobody waits for bots, or for people whose seat a bot is playing. */
  private allReady(): boolean {
    return this.t.seats.every((s) => !s!.player || s!.ready || !this.isHere(s!.player));
  }

  /**
   * Shows everyone's hands once every person has agreed. A bot agrees, also for someone it is playing for. This clears
   * Ready, which stops the clock so that there is time to look, and can happen only once a round.
   */
  private showIfAgreed() {
    const { t } = this;
    const stage = t.state && !t.held && game.stage(t.state);
    if (t.shown || (stage !== 'round-over' && stage !== 'game-over')) return;
    const people = t.seats.filter((s) => this.isPlaying(s!));
    if (!people.length || !people.every((s) => s!.agreed)) return;
    t.shown = true;
    for (const s of t.seats) Object.assign(s!, { ready: false, agreed: true });
    this.timeNextRound();
  }

  /** Between rounds the clock runs only while somebody is ready. More people getting ready does not start it again. */
  private timeNextRound() {
    const { t } = this;
    if (!t.state || game.stage(t.state) !== 'round-over') return;
    t.deadline = t.seats.some((s) => s!.ready) ? t.deadline ?? this.now + this.timings.ready : null;
  }

  private nextRound() {
    this.t.seats = this.swappedSeats();
    this.commit(game.nextRound(this.t.state!));
  }

  private settings(): Settings {
    const { turn, claim } = this.timings;
    return withDefaults(this.t.settings, { rules: game.DEFAULT_RULES, turn, claim, bots: 'normal' });
  }

  // -------------------------------------------------------------- playing

  private action(player: Identity, { id, version, action }: ClientMessage & { type: 'action' }) {
    const { t } = this;
    const seat = this.seatOf(player);
    if (seat === null) return this.reject('not-seated', id);
    if (!t.state) return this.reject('not-now', id);
    const { recent } = t.seats[seat]!;
    if (recent.includes(id)) return this.nothing();
    // Every action during a pause gets the same answer, so probing cannot reveal the hidden result.
    if (t.held || version < t.oldestVersion || version > game.versionOf(t.state)) return this.reject('stale', id);

    const step = game.act(t.state, seat, action);
    if (!step) return this.reject('illegal', id);
    t.seats[seat]!.recent = [...recent, id].slice(-RECENT_IDS);
    delete t.seats[seat]!.playedAt;
    this.commit(step, { seat, action });
  }

  /** Takes an accepted change and sets its timers, then shows it now or after a pause. */
  private commit(step: Step, by?: { seat: Seat; action: Action }) {
    const { t, timings } = this;
    const before = t.state;
    t.state = step.state;

    if (by && before && game.samePrompt(before, step.state)) {
      // The claim is still open and its timers keep running. Only the player who answered is told.
      const answered = this.here().find((p) => this.seatOf(p) === by.seat);
      if (answered) this.send(answered, { type: 'events', events: [], ...this.snapshot(answered) });
      return;
    }

    const pause = by && before && game.needsPause(before, by.action) ? this.chance.between(timings.pause) : 0;
    const shownAt = this.now + pause;
    const limit = this.timeLimit();
    // Timers start after the opening, but a person who has seen enough may already move.
    const opening = game.openingOf(step);
    const from = shownAt + (opening ? timings[opening] : 0);
    t.opensAt = from;
    t.oldestVersion = game.versionOf(step.state);
    // After a round the clock waits for the first person to be ready.
    t.deadline = limit === null || game.stage(step.state) === 'round-over' ? null : from + limit;
    t.botAt = this.waiting('bot').length ? from + this.chance.between(timings.bot) : null;
    t.held = pause ? { at: shownAt, events: step.events } : null;
    t.shown = false;
    for (const s of t.seats) Object.assign(s!, { ready: false, agreed: false, choice: null });
    if (!pause) this.sendEvents(step.events);
  }

  /** How long players have at this point in the game, or null if nothing is timed. */
  private timeLimit(): number | null {
    const stage = this.t.state && game.stage(this.t.state);
    if (stage === null || stage === 'game-over') return null;
    return stage === 'round-over' ? this.timings.ready : this.settings()[stage];
  }

  /** Moves once for each waiting seat, stopping as soon as the game moves on. */
  private playFor(who: 'bot' | 'anyone', choose: (state: GameState, seat: Seat) => Action | null) {
    const { t } = this;
    const prompt = t.oldestVersion;
    for (const seat of this.waiting(who)) {
      if (t.oldestVersion !== prompt) return;
      const action = choose(t.state!, seat);
      const step = action && game.act(t.state!, seat, action);
      if (!step) continue;
      if (t.seats[seat]!.player) t.seats[seat]!.playedAt = this.now;
      this.commit(step, { seat, action });
    }
  }

  /** A bot that fails would fail again at every wake, and nobody could play on. */
  private botMove(state: GameState, seat: Seat): Action | null {
    try {
      return game.bot(state, seat, levelFor(this.t.seats[seat]!.player !== null, this.settings()));
    } catch (error) {
      console.error('A bot could not choose a move:', String(error));
      return game.timeout(state, seat);
    }
  }

  private waiting(who: 'bot' | 'anyone'): Seat[] {
    const { seats, state } = this.t;
    return seats
      .map((_, i) => i as Seat)
      .filter((i) => state && game.canAct(state, i) && (who === 'anyone' || !this.isPlaying(seats[i]!)));
  }

  /** False for bots, and for people who have been gone so long that a bot plays for them. */
  private isPlaying(seat: SeatRecord): boolean {
    return seat.player !== null && this.isHere(seat.player);
  }

  private seatOf(player: Identity): Seat | null {
    return seatOf(this.t, player);
  }

  // -------------------------------------------------------------- what is due, and who is told

  /** When something is next due, or null if nothing is */
  wake(): number | null {
    const { t } = this;
    const { empty, silent } = this.timings;
    if (t.emptySince !== null) return t.emptySince + empty;
    const holds = t.people.map((p) => this.heldUntil(p));
    // Looks for dead connections only during a game, so an idle lobby can sleep.
    const look = t.state && game.stage(t.state) !== 'game-over' ? this.now + silent / 3 : Infinity;
    const play = t.held ? t.held.at : Math.min(t.botAt ?? Infinity, t.deadline ?? Infinity);
    const next = Math.min(play, look, ...holds);
    return next === Infinity ? null : next;
  }

  private snapshot(player: Identity): Snapshot {
    const { t } = this;
    const seat = this.seatOf(player);
    const waitingFor = t.seats.findIndex((s) => s?.next?.playerId === player.playerId);
    const online = new Set(this.here().map((p) => p.playerId));
    return {
      table: {
        you: seat,
        me: { name: player.name, avatar: player.avatar },
        seats: t.seats.map((s) => ({
          name: s?.player?.name ?? null,
          avatar: s?.player?.avatar ?? null,
          bot: !!s && !s.player,
          connected: !!s?.player && online.has(s.player.playerId),
          ready: !!s?.ready,
          agreed: !!s?.agreed,
          choice: s?.choice ?? null,
          away: !!s?.player && !!t.state && !this.isHere(s.player),
          next: s?.next?.name ?? null,
          left: s?.left ?? null,
          host: !!s?.player && s.player.playerId === t.people[0]?.player.playerId,
        })),
        host: t.people[0]?.player.name ?? null,
        youHost: t.people[0]?.player.playerId === player.playerId,
        youStart: this.mayStart(player),
        waitingFor: waitingFor < 0 ? null : (waitingFor as Seat),
        playing: !!t.state && game.stage(t.state) !== 'game-over',
        progress: t.state && game.progress(t.state),
        playedForYou: seat !== null && !!t.seats[seat]!.tell,
        settings: this.settings(),
        code: t.link?.code ?? null,
      },
      game: t.state && seat !== null ? game.view(t.state, seat, t.shown) : null,
      deadline: t.deadline,
      now: this.now,
    };
  }

  /** For joins and lobby changes. During a pause this waits: the held update carries the same information. */
  private sendViews() {
    if (this.t.held) return;
    this.broadcast((player) => ({ type: 'view', ...this.snapshot(player) }));
  }

  private sendEvents(events: GameEvent[]) {
    this.broadcast((player) => {
      const seat = this.seatOf(player);
      return {
        type: 'events',
        events: seat === null ? [] : events.map((e) => game.filterEvent(e, seat)),
        ...this.snapshot(player),
      };
    });
  }

  private broadcast(messageFor: (player: Identity) => ServerMessage) {
    for (const player of this.here()) this.send(player, messageFor(player));
    for (const s of this.t.seats) delete s?.tell;
  }

  /** Everyone connected */
  private here(): Identity[] {
    return this.t.people.filter((p) => p.leftAt === null).map((p) => p.player);
  }

  private send(player: Identity, message: ServerMessage) {
    this.letters.push({ to: player.playerId, message });
  }

  /** Only the one who asked is told, and nothing changes. */
  private reject(code: ErrorCode, id?: string) {
    this.letters.push({ to: null, message: { type: 'error', code, id } });
    this.nothing();
  }
}
