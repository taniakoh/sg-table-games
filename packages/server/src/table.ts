import { DurableObject } from 'cloudflare:workers';
import { secure } from './chance.js';
import { inSession, type DiscordEnv } from './discord.js';
import { identify, isGuest, type Identity } from './identity.js';
import { emptyTable, keep, seatOf, type Happening, type Saved } from './keeper.js';
import { parseMessage, type ClientMessage, type ErrorCode, type ServerMessage } from './messages.js';
import type { Timings } from './timings.js';

export interface Env extends DiscordEnv {
  TABLES: DurableObjectNamespace<Table>;
  TIMINGS: Timings;
}

/** Kept on each socket, so it survives hibernation. */
interface Attachment {
  tableId: string;
  player: Identity | null;
  /** When this socket last sent a message. Pings are timed by the runtime. */
  heard: number;
}

/** What a browser sends when the page or frame closes. A lost connection has another code, or never closes at all. */
const GOING_AWAY = 1001;
const KEY = 'table';

/** Looks after one table's sockets, storage and alarm. The table keeper decides everything else. */
export class Table extends DurableObject<Env> {
  private t: Saved;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.t = { ...emptyTable(), ...ctx.storage.kv.get<Saved>(KEY) };
    // Lets clients check the connection without waking a sleeping table.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    this.tell({ type: 'loaded', online: this.online() });
  }

  override async fetch(request: Request): Promise<Response> {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    const tableId = new URL(request.url).pathname.split('/').at(-1)!;
    server.serializeAttachment({ tableId, player: null, heard: Date.now() } satisfies Attachment);
    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    ws.serializeAttachment({ ...attachment(ws), heard: Date.now() });
    const message = parseMessage(raw);
    if (!message) return this.reject(ws, 'bad-message');
    if (message.type === 'join') return this.join(ws, message);

    const player = attachment(ws).player;
    if (!player) return this.reject(ws, 'not-joined');
    this.tell({ type: 'sent', player, message }, ws);
  }

  override async webSocketClose(ws: WebSocket, code: number) {
    this.dropped(ws, code === GOING_AWAY);
  }

  override async webSocketError(ws: WebSocket) {
    this.dropped(ws, false);
  }

  override async alarm() {
    await this.tell({ type: 'woke', silent: this.dropSilent() });
  }

  private async join(ws: WebSocket, message: ClientMessage & { type: 'join' }) {
    const { tableId } = attachment(ws);
    if (message.instanceId !== tableId) return this.reject(ws, 'wrong-table');
    const player = await identify(message.token, this.env);
    if (!player) return this.reject(ws, 'bad-token');
    // Someone with a seat was checked when they first joined, so an outage at Discord cannot lock them out.
    if (!isGuest(message.token) && seatOf(this.t, player) === null) {
      const found = await inSession(this.env, tableId, player.playerId);
      // Closing makes the client try again.
      if (found === 'no answer') return ws.close(1013, 'Discord did not answer');
      if (!found) return this.reject(ws, 'not-in-session');
    }
    // They may have gone while they were being checked. Nothing would report it later.
    if (ws.readyState !== WebSocket.READY_STATE_OPEN) return;
    // The app never joins as somebody else on the same connection, but nothing else would say that the first person has gone.
    if (attachment(ws).player?.playerId !== player.playerId) this.dropped(ws, false);
    const others = this.socketsOf(player.playerId).map((other) => this.heard(other));
    ws.serializeAttachment({ tableId, player, heard: Date.now() } satisfies Attachment);
    this.tell({ type: 'joined', player, lastHeard: others.length ? Math.max(...others) : null });
  }

  private dropped(ws: WebSocket, exited: boolean) {
    const { player } = attachment(ws);
    if (!player) return;
    ws.serializeAttachment({ ...attachment(ws), player: null });
    if (!this.online().has(player.playerId)) this.tell({ type: 'gone', playerId: player.playerId, exited });
  }

  /** Closes connections that died without a word. Returns whoever has none left, and when their last one was heard from. */
  private dropSilent() {
    const silent: { playerId: string; lastHeard: number }[] = [];
    for (const ws of this.ctx.getWebSockets()) {
      const { player } = attachment(ws);
      const lastHeard = this.heard(ws);
      if (!player || Date.now() - lastHeard < this.env.TIMINGS.silent) continue;
      ws.serializeAttachment({ ...attachment(ws), player: null });
      ws.close(1001, 'No answer');
      if (!this.online().has(player.playerId)) silent.push({ playerId: player.playerId, lastHeard });
    }
    return silent;
  }

  /** When a socket last showed signs of life. */
  private heard(ws: WebSocket): number {
    return Math.max(attachment(ws).heard ?? 0, this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0);
  }

  private online(): Set<string> {
    return new Set(this.ctx.getWebSockets().flatMap((ws) => attachment(ws).player?.playerId ?? []));
  }

  private socketsOf(playerId: string): WebSocket[] {
    return this.ctx.getWebSockets().filter((ws) => attachment(ws).player?.playerId === playerId);
  }

  /** Tells the keeper what happened, then does what it answers. `from` is the connection to answer, if any. */
  private tell(what: Happening, from?: WebSocket): Promise<void> | void {
    const { table, letters, wake } = keep(this.t, what, { now: Date.now(), chance: secure, timings: this.env.TIMINGS });
    if (!table) {
      this.t = emptyTable();
      return this.ctx.storage.deleteAll();
    }
    if (table !== this.t) {
      this.t = table;
      // The runtime holds outgoing messages until this write is on disk.
      this.ctx.storage.kv.put(KEY, table);
      if (wake === null) this.ctx.storage.deleteAlarm();
      else this.ctx.storage.setAlarm(wake);
    }
    for (const { to, message } of letters) {
      for (const ws of to === null ? [from!] : this.socketsOf(to)) this.send(ws, message);
    }
  }

  private reject(ws: WebSocket, code: ErrorCode) {
    this.send(ws, { type: 'error', code });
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
