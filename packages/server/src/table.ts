import { DurableObject } from 'cloudflare:workers';
import * as game from './game.js';
import type { Action, GameEvent, GameState, Seat, Step } from './game.js';
import { inSession, type DiscordEnv } from './discord.js';
import { identify, isGuest, type Identity } from './identity.js';
import { parseMessage, type ClientMessage, type ErrorCode, type ServerMessage, type Snapshot } from './messages.js';
import { between, resumeDeadline, type Timings } from './timings.js';

export interface Env extends DiscordEnv {
  TABLES: DurableObjectNamespace<Table>;
  TIMINGS: Timings;
}

interface SeatRecord {
  /** null for a bot */
  player: Identity | null;
  ready: boolean;
  /** IDs of this player's latest accepted actions */
  recent: string[];
}

/** Everything that must survive a restart. */
interface Saved {
  seats: (SeatRecord | null)[];
  state: GameState | null;
  /** Oldest version an action may name. Older than the current one only while a claim is being answered. */
  oldestVersion: number;
  /** An update nobody has been sent yet. Until `at`, players still see the state before it. */
  held: { at: number; events: GameEvent[] } | null;
  deadline: number | null;
  botAt: number | null;
}

/** Kept on each socket, so it survives hibernation. */
interface Attachment { tableId: string; player: Identity | null }

const RECENT_IDS = 20;
const KEY = 'table';

export class Table extends DurableObject<Env> {
  private t: Saved;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.t = ctx.storage.kv.get<Saved>(KEY) ?? {
      seats: Array.from({ length: game.PLAYERS }, () => null),
      state: null, oldestVersion: 0, held: null, deadline: null, botAt: null,
    };
    // Lets clients check the connection without waking a sleeping table.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));

    const { deadline } = this.t;
    if (deadline === null) return;
    const resumed = resumeDeadline(deadline, this.timeLimit()!, Date.now());
    if (resumed !== deadline) {
      this.t.deadline = resumed;
      this.save();
    }
  }

  // -------------------------------------------------------------- connections

  override async fetch(request: Request): Promise<Response> {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    const tableId = new URL(request.url).pathname.split('/').at(-1)!;
    server.serializeAttachment({ tableId, player: null } satisfies Attachment);
    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const message = parseMessage(raw);
    if (!message) return this.reject(ws, 'bad-message');
    if (message.type === 'join') return this.join(ws, message);

    const player = attachment(ws).player;
    if (!player) return this.reject(ws, 'not-joined');
    if (message.type === 'action') this.action(ws, player, message);
    else this.lobby(ws, player, message);
  }

  override async webSocketClose(ws: WebSocket) {
    this.dropped(ws);
  }

  override async webSocketError(ws: WebSocket) {
    this.dropped(ws);
  }

  private dropped(ws: WebSocket) {
    if (!attachment(ws).player) return;
    ws.serializeAttachment({ ...attachment(ws), player: null });
    this.sendViews();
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
    ws.serializeAttachment({ tableId, player } satisfies Attachment);
    this.sendViews();
  }

  // -------------------------------------------------------------- lobby

  private lobby(ws: WebSocket, player: Identity, message: ClientMessage & { type: 'lobby' }) {
    const { t } = this;
    const stage = t.state && game.stage(t.state);
    const playing = stage !== null && stage !== 'game-over';
    const seat = this.seatOf(player);
    // Players have not been shown the result yet, so nothing may depend on it.
    if (t.held) return this.reject(ws, 'not-now');

    if (message.op === 'ready') {
      if (seat === null) return this.reject(ws, 'not-seated');
      if (stage !== 'round-over') return this.reject(ws, 'not-now');
      t.seats[seat]!.ready = true;
      if (t.seats.every((s) => !s!.player || s!.ready)) return this.commit(game.nextRound(t.state!));
      this.save();
      return this.sendViews();
    }

    if (playing) return this.reject(ws, 'not-now');

    if (message.op === 'start') {
      if (seat === null) return this.reject(ws, 'not-seated');
      t.seats = t.seats.map((s) => ({ player: s?.player ?? null, ready: false, recent: [] }));
      return this.commit(game.start());
    }

    // Changing seats after a game closes it, so nobody is shown another seat's final hand.
    const seats = t.seats.map((s) => (s?.player ? s : null));
    if (message.op === 'sit') {
      const there = seats[message.seat];
      if (there && there.player!.playerId !== player.playerId) return this.reject(ws, 'seat-taken');
      if (seat !== null) seats[seat] = null;
      seats[message.seat] = { player, ready: false, recent: [] };
    } else {
      if (seat === null) return this.reject(ws, 'not-seated');
      seats[seat] = null;
    }
    Object.assign(t, { seats, state: null, deadline: null, botAt: null });
    this.save();
    this.sendViews();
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
        if (player && this.seatOf(player) === by.seat) this.send(ws, { type: 'events', events: [], ...this.snapshot(by.seat) });
      }
      return;
    }

    const now = Date.now();
    const pause = by && before && game.needsPause(before, by.action) ? between(TIMINGS.pause) : 0;
    const shownAt = now + pause;
    const limit = this.timeLimit();
    t.oldestVersion = game.versionOf(step.state);
    t.deadline = limit === null ? null : shownAt + limit;
    t.botAt = this.waiting('bot').length ? shownAt + between(TIMINGS.bot) : null;
    t.held = pause ? { at: shownAt, events: step.events } : null;
    for (const s of t.seats) s!.ready = false;
    this.save();
    if (!pause) this.sendEvents(step.events);
  }

  /** How long players have at this point in the game, or null if nothing is timed. */
  private timeLimit(): number | null {
    const { TIMINGS } = this.env;
    const stage = this.t.state && game.stage(this.t.state);
    if (stage === null || stage === 'game-over') return null;
    return stage === 'round-over' ? TIMINGS.ready : TIMINGS[stage];
  }

  /** Runs whichever timers are due. An alarm that arrives twice does nothing the second time. */
  override async alarm() {
    const { t } = this;
    const now = Date.now();
    if (t.held && t.held.at <= now) {
      const { events } = t.held;
      t.held = null;
      this.save();
      this.sendEvents(events);
    }
    if (!t.held && t.botAt !== null && t.botAt <= now) {
      t.botAt = null;
      this.playFor('bot', game.bot);
    } else if (!t.held && t.deadline !== null && t.deadline <= now) {
      if (game.stage(t.state!) === 'round-over') this.commit(game.nextRound(t.state!));
      else this.playFor('anyone', game.timeout);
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
      if (step) this.commit(step, { seat, action });
    }
  }

  private waiting(who: 'bot' | 'anyone'): Seat[] {
    const { seats, state } = this.t;
    return seats
      .map((_, i) => i as Seat)
      .filter((i) => state && game.canAct(state, i) && (who === 'anyone' || !seats[i]!.player));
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
    const next = t.held ? t.held.at : Math.min(t.botAt ?? Infinity, t.deadline ?? Infinity);
    if (next === Infinity) this.ctx.storage.deleteAlarm();
    else this.ctx.storage.setAlarm(next);
  }

  private snapshot(seat: Seat | null): Snapshot {
    const { t } = this;
    const online = new Set(this.ctx.getWebSockets().map((ws) => attachment(ws).player?.playerId));
    return {
      table: {
        you: seat,
        seats: t.seats.map((s) => ({
          name: s?.player?.name ?? null,
          avatar: s?.player?.avatar ?? null,
          bot: !!s && !s.player,
          connected: !!s?.player && online.has(s.player.playerId),
          ready: !!s?.ready,
        })),
      },
      game: t.state && seat !== null ? game.view(t.state, seat) : null,
      deadline: t.deadline,
      now: Date.now(),
    };
  }

  /** For joins and lobby changes. During a pause this waits: the held update carries the same information. */
  private sendViews() {
    if (this.t.held) return;
    this.broadcast((seat) => ({ type: 'view', ...this.snapshot(seat) }));
  }

  private sendEvents(events: GameEvent[]) {
    this.broadcast((seat) => ({
      type: 'events',
      events: seat === null ? [] : events.map((e) => game.filterEvent(e, seat)),
      ...this.snapshot(seat),
    }));
  }

  private broadcast(messageFor: (seat: Seat | null) => ServerMessage) {
    for (const ws of this.ctx.getWebSockets()) {
      const player = attachment(ws).player;
      if (player) this.send(ws, messageFor(this.seatOf(player)));
    }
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
