import { DurableObject } from 'cloudflare:workers';
import { secure, type Chance } from './chance.js';
import * as game from './game.js';
import type { Action, GameEvent, GameState, Seat, Step } from './game.js';
import { inSession, type DiscordEnv } from './discord.js';
import { identify, isGuest, type Identity } from './identity.js';
import { parseMessage, type ClientMessage, type ErrorCode, type ServerMessage, type Snapshot } from './messages.js';
import { levelFor, withDefaults, type Settings } from './settings.js';
import { resumeDeadline, type Timings } from './timings.js';

export interface Env extends DiscordEnv {
  TABLES: DurableObjectNamespace<Table>;
  TIMINGS: Timings;
}

interface SeatRecord {
  /** null for a bot */
  player: Identity | null;
  ready: boolean;
  /** Agrees to show everyone's hands after this round */
  agreed?: boolean;
  /** IDs of this player's latest accepted actions */
  recent: string[];
  /** Who takes this bot's seat when the next hand starts */
  next?: Identity | null;
  /** The name of whoever gave up this seat during the game, until a person takes it */
  left?: string;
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
interface Saved {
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
}

/** Kept on each socket, so it survives hibernation. */
interface Attachment {
  tableId: string;
  player: Identity | null;
  /** When this socket last sent a message. Pings are timed by the runtime. */
  heard: number;
}

const RECENT_IDS = 20;
/** What a browser sends when the page or frame closes. A lost connection has another code, or never closes at all. */
const GOING_AWAY = 1001;
const KEY = 'table';

const emptyTable = (): Saved => ({
  seats: Array.from({ length: game.PLAYERS }, () => null),
  people: [], settings: null, emptySince: null,
  state: null, shown: false, oldestVersion: 0, held: null, deadline: null, botAt: null, opensAt: 0,
});

export class Table extends DurableObject<Env> {
  private t: Saved;
  /** The time of what is being handled. Everything that follows from one message or alarm happens at one time. */
  private now = Date.now();
  private readonly chance: Chance = secure;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.t = { ...emptyTable(), ...ctx.storage.kv.get<Saved>(KEY) };
    // Lets clients check the connection without waking a sleeping table.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));

    const { deadline, emptySince } = this.t;
    const { now } = this;
    // While the table was empty its clock was stopped, so nothing can be late.
    if (deadline !== null && emptySince === null) {
      const limit = this.timeLimit();
      this.t.deadline = limit === null ? null : resumeDeadline(deadline, limit, now);
    }
    // A restart drops sockets without a word. Waking from hibernation keeps them.
    const changed = this.notePresence();
    // A game saved before people were recorded waits for them like any other.
    if (this.t.state && !this.t.people.length) this.t.emptySince ??= now;
    if (changed || this.t.deadline !== deadline) this.save();
  }

  // -------------------------------------------------------------- connections

  override async fetch(request: Request): Promise<Response> {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    const tableId = new URL(request.url).pathname.split('/').at(-1)!;
    server.serializeAttachment({ tableId, player: null, heard: Date.now() } satisfies Attachment);
    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    this.now = Date.now();
    ws.serializeAttachment({ ...attachment(ws), heard: this.now });
    const message = parseMessage(raw);
    if (!message) return this.reject(ws, 'bad-message');
    if (message.type === 'join') return this.join(ws, message);

    const player = attachment(ws).player;
    if (!player) return this.reject(ws, 'not-joined');
    if (message.type === 'action') this.action(ws, player, message);
    else this.lobby(ws, player, message);
  }

  override async webSocketClose(ws: WebSocket, code: number) {
    this.now = Date.now();
    this.dropped(ws, code === GOING_AWAY);
  }

  override async webSocketError(ws: WebSocket) {
    this.now = Date.now();
    this.dropped(ws);
  }

  private dropped(ws: WebSocket, exited = false) {
    const { player } = attachment(ws);
    if (!player) return;
    ws.serializeAttachment({ ...attachment(ws), player: null });
    if (!this.notePresence()) return;
    const person = this.t.people.find((p) => p.player.playerId === player.playerId);
    if (person && person.leftAt !== null) person.exited = exited;
    this.save();
    this.sendViews();
  }

  /** When a socket last showed signs of life. */
  private heard(ws: WebSocket): number {
    return Math.max(attachment(ws).heard ?? 0, this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0);
  }

  /** Marks people whose last connection has gone. Returns true if anybody's was. */
  private notePresence(leftAt = this.now): boolean {
    const { t } = this;
    const online = this.online();
    let changed = false;
    for (const p of t.people) {
      if (p.leftAt !== null || online.has(p.player.playerId)) continue;
      p.leftAt = leftAt;
      changed = true;
    }
    if (changed && t.people.every((p) => p.leftAt !== null)) t.emptySince ??= this.now;
    return changed;
  }

  private online(): Set<string | undefined> {
    return new Set(this.ctx.getWebSockets().map((ws) => attachment(ws).player?.playerId));
  }

  /** Drops connections that died without closing, then gives up on people whose hold has run out. */
  private checkPeople() {
    const { t, now } = this;
    const { silent } = this.env.TIMINGS;
    let changed = false;
    for (const ws of this.ctx.getWebSockets()) {
      const heard = this.heard(ws);
      if (!attachment(ws).player || now - heard < silent) continue;
      ws.serializeAttachment({ ...attachment(ws), player: null });
      ws.close(1001, 'No answer');
      changed = this.notePresence(heard) || changed;
    }
    // With nobody left, holds stop along with everything else.
    if (t.emptySince === null) {
      const here = t.people.filter((p) => now < this.heldUntil(p));
      if (here.length < t.people.length) {
        changed = true;
        // The final ranking still names everyone who played to the end.
        if (t.state && game.stage(t.state) !== 'game-over') {
          for (const { player, exited } of t.people) {
            const seat = this.seatOf(player);
            if (exited && seat !== null && !here.some((p) => p.player.playerId === player.playerId)) this.giveToBot(player, seat);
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
    const { hold, exit } = this.env.TIMINGS;
    return leftAt === null ? Infinity : leftAt + (exited ? exit : hold);
  }

  /** True until their hold runs out. */
  private isHere(player: Identity): boolean {
    return this.t.people.some((p) => p.player.playerId === player.playerId);
  }

  /**
   * Notes whether a move was made for someone while they were gone. Their old connection may still look open, if they
   * lost their signal, so then what counts is when it last said anything. Call this before adding their new one.
   */
  private noteMissed(player: Identity) {
    const { t } = this;
    const seat = this.seatOf(player);
    if (seat === null) return;
    const record = t.seats[seat]!;
    const known = t.people.find((p) => p.player.playerId === player.playerId);
    const others = this.ctx.getWebSockets().filter((ws) => attachment(ws).player?.playerId === player.playerId);
    const goneAt = !known ? 0 : known.leftAt ?? Math.max(...others.map((ws) => this.heard(ws)));
    if (t.state && record.playedAt !== undefined && record.playedAt >= goneAt) record.tell = true;
    delete record.playedAt;
  }

  private arrived(player: Identity) {
    const { t } = this;
    const known = t.people.find((p) => p.player.playerId === player.playerId);
    if (known) Object.assign(known, { player, leftAt: null, exited: false });
    else t.people.push({ player, leftAt: null });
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

  private async join(ws: WebSocket, message: ClientMessage & { type: 'join' }) {
    const { tableId } = attachment(ws);
    if (message.instanceId !== tableId) return this.reject(ws, 'wrong-table');
    const player = await identify(message.token, this.env);
    if (!player) return this.reject(ws, 'bad-token');
    // Someone with a seat was checked when they first joined, so an outage at Discord cannot lock them out.
    if (!isGuest(message.token) && this.seatOf(player) === null) {
      const found = await inSession(this.env, tableId, player.playerId);
      // Closing makes the client try again.
      if (found === 'no answer') return ws.close(1013, 'Discord did not answer');
      if (!found) return this.reject(ws, 'not-in-session');
      if (ws.readyState !== WebSocket.READY_STATE_OPEN) return;
    }
    // Checking who they are took time.
    this.now = Date.now();
    this.noteMissed(player);
    ws.serializeAttachment({ tableId, player, heard: this.now } satisfies Attachment);
    this.arrived(player);
    this.save();
    this.sendViews();
  }

  // -------------------------------------------------------------- lobby

  private lobby(ws: WebSocket, player: Identity, message: ClientMessage & { type: 'lobby' }) {
    const { t } = this;
    const stage = t.state && game.stage(t.state);
    const playing = stage !== null && stage !== 'game-over';
    const seat = this.seatOf(player);
    if (t.held) {
      // Players have not been shown the result yet, so nothing may depend on it. Asking for a seat does not.
      if (message.op === 'sit' || message.op === 'leave') return this.askForSeat(ws, player, message);
      return this.reject(ws, 'not-now');
    }

    if (message.op === 'ready') {
      if (seat === null) return this.reject(ws, 'not-seated');
      if (stage !== 'round-over') return this.reject(ws, 'not-now');
      t.seats[seat]!.ready = true;
      if (this.allReady()) return this.nextRound();
      this.save();
      return this.sendViews();
    }

    if (message.op === 'show') {
      if (seat === null) return this.reject(ws, 'not-seated');
      if (stage !== 'round-over' && stage !== 'game-over') return this.reject(ws, 'not-now');
      // Everyone has seen the hands, so nothing can be taken back.
      if (t.shown) return;
      t.seats[seat]!.agreed = message.on;
      this.showIfAgreed();
      this.save();
      return this.sendViews();
    }

    if (message.op === 'rules') {
      if (player.playerId !== t.people[0]?.player.playerId) return this.reject(ws, 'not-host');
      if (t.state) return this.reject(ws, 'not-now');
      t.settings = message.settings;
      this.save();
      return this.sendViews();
    }

    if (playing) return this.askForSeat(ws, player, message);

    if (message.op === 'start') {
      if (seat === null) return this.reject(ws, 'not-seated');
      t.seats = this.swappedSeats().map((s) => ({ player: s?.player && this.isHere(s.player) ? s.player : null, ready: false, recent: [] }));
      return this.commit(game.start(this.settings().rules, this.chance.seed()));
    }

    if (message.op === 'back' && stage !== 'game-over') return this.reject(ws, 'not-now');
    if (message.op === 'back' && seat === null) return this.reject(ws, 'not-seated');

    // Changing seats after a game closes it, so nobody is shown another seat's final hand.
    const seats = this.swappedSeats().map((s) => (s?.player && this.isHere(s.player) ? s : null));
    if (message.op === 'sit') {
      const there = seats[message.seat];
      if (there && there.player!.playerId !== player.playerId) return this.reject(ws, 'seat-taken');
      if (seat !== null) seats[seat] = null;
      seats[message.seat] = { player, ready: false, recent: [] };
    } else if (message.op === 'leave') {
      if (seat === null) return this.reject(ws, 'not-seated');
      seats[seat] = null;
    }
    Object.assign(t, { seats, state: null, deadline: null, botAt: null });
    this.save();
    this.sendViews();
  }

  /** During a game, someone without a seat may ask for a bot's from the next hand, or change their mind. Someone with a seat may give it up. */
  private askForSeat(ws: WebSocket, player: Identity, message: ClientMessage & { type: 'lobby' }) {
    const { seats } = this.t;
    const seat = this.seatOf(player);
    if (message.op === 'leave' && seat !== null) return this.leaveGame(player, seat);
    const asked = seats.find((s) => s!.next?.playerId === player.playerId);
    if (message.op === 'sit' && seat === null) {
      const there = seats[message.seat]!;
      if (there.player || (there.next && there !== asked)) return this.reject(ws, 'seat-taken');
      if (asked) asked.next = null;
      there.next = player;
    } else if (message.op === 'leave' && asked) {
      asked.next = null;
      this.closeIfDeserted();
    } else {
      return this.reject(ws, 'not-now');
    }
    this.save();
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
    this.save();
    this.sendViews();
  }

  private giveToBot(player: Identity, seat: Seat) {
    this.t.seats[seat] = { player: null, ready: false, recent: [], left: player.name };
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
    if (t.botAt === null && this.waiting('bot').length) t.botAt = Math.max(this.now, t.opensAt) + this.chance.between(this.env.TIMINGS.bot);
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
   * Ready and leaves enough time to look, and can happen only once a round.
   */
  private showIfAgreed() {
    const { t } = this;
    const stage = t.state && !t.held && game.stage(t.state);
    if (t.shown || (stage !== 'round-over' && stage !== 'game-over')) return;
    const people = t.seats.filter((s) => this.isPlaying(s!));
    if (!people.length || !people.every((s) => s!.agreed)) return;
    t.shown = true;
    for (const s of t.seats) Object.assign(s!, { ready: false, agreed: true });
    if (t.deadline !== null) t.deadline = Math.max(t.deadline, this.now + this.env.TIMINGS.look);
  }

  private nextRound() {
    this.t.seats = this.swappedSeats();
    this.commit(game.nextRound(this.t.state!));
  }

  private settings(): Settings {
    const { turn, claim } = this.env.TIMINGS;
    return withDefaults(this.t.settings, { rules: game.DEFAULT_RULES, turn, claim, bots: 'normal' });
  }

  // -------------------------------------------------------------- playing

  private action(ws: WebSocket, player: Identity, { id, version, action }: ClientMessage & { type: 'action' }) {
    const { t } = this;
    const seat = this.seatOf(player);
    if (seat === null) return this.reject(ws, 'not-seated', id);
    if (!t.state) return this.reject(ws, 'not-now', id);
    const { recent } = t.seats[seat]!;
    if (recent.includes(id)) return;
    // Every action during a pause gets the same answer, so probing cannot reveal the hidden result.
    if (t.held || version < t.oldestVersion || version > game.versionOf(t.state)) return this.reject(ws, 'stale', id);

    const step = game.act(t.state, seat, action);
    if (!step) return this.reject(ws, 'illegal', id);
    t.seats[seat]!.recent = [...recent, id].slice(-RECENT_IDS);
    delete t.seats[seat]!.playedAt;
    this.commit(step, { seat, action });
  }

  /** Saves an accepted change and sets its timers, then shows it now or after a pause. */
  private commit(step: Step, by?: { seat: Seat; action: Action }) {
    const { t } = this;
    const { TIMINGS } = this.env;
    const before = t.state;
    t.state = step.state;

    if (by && before && game.samePrompt(before, step.state)) {
      // The claim is still open and its timers keep running. Only the player who answered is told.
      this.save();
      for (const ws of this.ctx.getWebSockets()) {
        const player = attachment(ws).player;
        if (player && this.seatOf(player) === by.seat) this.send(ws, { type: 'events', events: [], ...this.snapshot(player) });
      }
      return;
    }

    const pause = by && before && game.needsPause(before, by.action) ? this.chance.between(TIMINGS.pause) : 0;
    const shownAt = this.now + pause;
    const limit = this.timeLimit();
    // Timers start after the opening, but a person who has seen enough may already move.
    const opening = game.openingOf(step);
    const from = shownAt + (opening ? TIMINGS[opening] : 0);
    t.opensAt = from;
    t.oldestVersion = game.versionOf(step.state);
    t.deadline = limit === null ? null : from + limit;
    t.botAt = this.waiting('bot').length ? from + this.chance.between(TIMINGS.bot) : null;
    t.held = pause ? { at: shownAt, events: step.events } : null;
    t.shown = false;
    for (const s of t.seats) Object.assign(s!, { ready: false, agreed: false });
    this.save();
    if (!pause) this.sendEvents(step.events);
  }

  /** How long players have at this point in the game, or null if nothing is timed. */
  private timeLimit(): number | null {
    const stage = this.t.state && game.stage(this.t.state);
    if (stage === null || stage === 'game-over') return null;
    return stage === 'round-over' ? this.env.TIMINGS.ready : this.settings()[stage];
  }

  /** Runs whichever timers are due. An alarm that arrives twice does nothing the second time. */
  override async alarm() {
    const { t } = this;
    this.now = Date.now();
    const { now } = this;
    if (t.emptySince !== null) {
      if (now - t.emptySince < this.env.TIMINGS.empty) return this.save();
      this.t = emptyTable();
      await this.ctx.storage.deleteAll();
      return;
    }
    this.checkPeople();
    if (t.emptySince !== null) return this.save();
    if (t.held && t.held.at <= now) {
      const { events } = t.held;
      t.held = null;
      this.save();
      this.sendEvents(events);
    }
    if (!t.held && t.botAt !== null && t.botAt <= now) {
      t.botAt = null;
      this.playFor('bot', (state, seat) => game.bot(state, seat, levelFor(t.seats[seat]!.player !== null, this.settings())));
    } else if (!t.held && t.deadline !== null && t.deadline <= now) {
      if (game.stage(t.state!) === 'round-over') this.nextRound();
      else this.playFor('anyone', game.timeout);
    }
    if (!t.held && t.state) {
      if (game.stage(t.state) === 'round-over' && this.allReady()) this.nextRound();
      // Somebody's hold may have run out on their own turn.
      this.wakeBots();
    }
    this.save();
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
    const i = this.t.seats.findIndex((s) => s?.player?.playerId === player.playerId);
    return i < 0 ? null : (i as Seat);
  }

  // -------------------------------------------------------------- saving and sending

  /** The runtime holds outgoing messages until this write is on disk. */
  private save() {
    const { t } = this;
    this.ctx.storage.kv.put(KEY, t);
    const next = this.nextAlarm();
    if (next === Infinity) this.ctx.storage.deleteAlarm();
    else this.ctx.storage.setAlarm(next);
  }

  private nextAlarm(): number {
    const { t } = this;
    const { empty, silent } = this.env.TIMINGS;
    if (t.emptySince !== null) return t.emptySince + empty;
    const holds = t.people.map((p) => this.heldUntil(p));
    // Looks for dead connections only during a game, so an idle lobby can sleep.
    const look = t.state && game.stage(t.state) !== 'game-over' ? this.now + silent / 3 : Infinity;
    const play = t.held ? t.held.at : Math.min(t.botAt ?? Infinity, t.deadline ?? Infinity);
    return Math.min(play, look, ...holds);
  }

  private snapshot(player: Identity): Snapshot {
    const { t } = this;
    const seat = this.seatOf(player);
    const waitingFor = t.seats.findIndex((s) => s?.next?.playerId === player.playerId);
    const online = this.online();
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
          away: !!s?.player && !!t.state && !this.isHere(s.player),
          next: s?.next?.name ?? null,
          left: s?.left ?? null,
          host: !!s?.player && s.player.playerId === t.people[0]?.player.playerId,
        })),
        host: t.people[0]?.player.name ?? null,
        youHost: t.people[0]?.player.playerId === player.playerId,
        waitingFor: waitingFor < 0 ? null : (waitingFor as Seat),
        playing: !!t.state && game.stage(t.state) !== 'game-over',
        progress: t.state && game.progress(t.state),
        playedForYou: seat !== null && !!t.seats[seat]!.tell,
        settings: this.settings(),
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
    for (const ws of this.ctx.getWebSockets()) {
      const player = attachment(ws).player;
      if (player) this.send(ws, messageFor(player));
    }
    const { t } = this;
    const told = t.seats.filter((s) => s?.tell);
    if (!told.length) return;
    for (const s of told) delete s!.tell;
    this.save();
  }

  private reject(ws: WebSocket, code: ErrorCode, id?: string) {
    this.send(ws, { type: 'error', code, id });
  }

  private send(ws: WebSocket, message: ServerMessage) {
    try {
      ws.send(JSON.stringify(message));
    } catch {
      // The socket is closing. The player gets the current view when they rejoin.
    }
  }
}

const attachment = (ws: WebSocket): Attachment => ws.deserializeAttachment();
