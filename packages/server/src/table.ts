import { DurableObject } from 'cloudflare:workers';
import { secure } from './chance.js';
import { inSession, type DiscordEnv } from './discord.js';
import { asGuest, identify, isGuest, type Identity } from './identity.js';
import { emptyTable, keep, nameOf, namesBesides, seatOf, type Happening, type Saved } from './keeper.js';
import { freeName, isLinkTable, readName } from './links.js';
import { parseMessage, type ClientMessage, type ErrorCode, type ServerMessage } from './messages.js';
import type { LinkEnv } from './tables.js';
import type { Timings } from './timings.js';

export interface Env extends DiscordEnv, LinkEnv {
  TIMINGS: Timings;
}

/** Kept on each socket, so it survives hibernation. */
interface Attachment {
  tableId: string;
  player: Identity | null;
  /** When this socket last sent a message. Pings are timed by the runtime. */
  heard: number;
}

/**
 * Somebody closed the game: the app sends the first when they leave the table, and a browser sends the second when the page
 * or frame closes. A lost connection has another code, or never closes at all.
 */
const ON_PURPOSE = [1000, 1001];
const KEY = 'table';
/** Connections to one table joined by link: four players on two devices each, and a few people watching */
const MOST_SOCKETS = 12;
/** Connections that have not joined yet. They get none of the places above, and the oldest makes way for a new one. */
const MOST_WAITING = 12;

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

  /** Makes this a table that people can join by link or code. */
  open(id: string, code: string): void {
    this.tell({ type: 'opened', link: { id, code } });
  }

  override async fetch(request: Request): Promise<Response> {
    const { 0: client, 1: server } = new WebSocketPair();
    const tableId = new URL(request.url).pathname.split('/').at(-1)!;
    if (isLinkTable(tableId)) this.limitWaiting();
    this.ctx.acceptWebSocket(server);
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
    this.dropped(ws, ON_PURPOSE.includes(code));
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
    if (isLinkTable(tableId)) return this.joinByLink(ws, message);
    const player = await identify(message.token, this.env);
    if (!player) return this.reject(ws, 'bad-token');
    // Someone with a seat was checked when they first joined, so an outage at Discord cannot lock them out.
    if (!isGuest(message.token) && seatOf(this.t, player) === null) {
      const found = await inSession(this.env, tableId, player.playerId);
      // Closing makes the client try again.
      if (found === 'no answer') return ws.close(1013, 'Discord did not answer');
      if (!found) return this.reject(ws, 'not-in-session');
    }
    this.welcome(ws, player);
  }

  /** The link is the only key, so anyone may join a table that exists, under any name. Discord players have their own tables. */
  private async joinByLink(ws: WebSocket, { token, name: typed }: ClientMessage & { type: 'join' }) {
    const guest = isGuest(token) ? await asGuest(token) : null;
    if (this.env.LINKS !== 'on' || this.t.link === null) return this.reject(ws, 'no-table');
    if (!guest) return this.reject(ws, 'bad-token');
    const { playerId } = guest;
    // During a game, whoever comes back to their seat keeps the name that everyone knows.
    const known = nameOf(this.t, playerId);
    const name = known ?? readName(typed);
    if (!name) return this.reject(ws, 'bad-name');
    const room = this.roomFor(ws, guest);
    if (!room) {
      this.reject(ws, 'table-full');
      return ws.close(1008, 'Table full');
    }
    this.welcome(ws, { ...guest, name: known ?? freeName(name, namesBesides(this.t, playerId)) });
    // Only now, because when it last said anything tells what they missed.
    if (room.instead) this.hangUp(room.instead, 'Replaced');
  }

  /** Whether one more connection may join, and which one it takes the place of, if any. Null if the table is full. */
  private roomFor(ws: WebSocket, player: Identity): { instead?: WebSocket } | null {
    const others = () => this.joined().filter((other) => other !== ws);
    if (others().length < MOST_SOCKETS) return {};
    // A lobby does not look for dead connections until somebody needs their place.
    this.tell({ type: 'woke', silent: this.dropSilent() });
    if (others().length < MOST_SOCKETS) return {};
    // A phone that lost its signal is often back before anyone can tell that its last connection died.
    const own = others().filter((other) => attachment(other).player!.playerId === player.playerId);
    const instead = own.find((other) => Date.now() - this.heard(other) > this.env.TIMINGS.silent / 5);
    if (instead) return { instead };
    // Strangers with the link cannot keep a player from their seat.
    return seatOf(this.t, player) !== null && own.length < 2 ? {} : null;
  }

  /** Keeps connections that never join from piling up. */
  private limitWaiting() {
    const waiting = this.ctx.getWebSockets().filter((ws) => ws.readyState === WebSocket.READY_STATE_OPEN && !attachment(ws).player);
    if (waiting.length < MOST_WAITING) return;
    waiting.reduce((a, b) => (this.heard(b) < this.heard(a) ? b : a)).close(1008, 'Never joined');
  }

  private welcome(ws: WebSocket, player: Identity) {
    const { tableId } = attachment(ws);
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
      this.hangUp(ws, 'No answer');
      if (!this.online().has(player.playerId)) silent.push({ playerId: player.playerId, lastHeard });
    }
    return silent;
  }

  /** Closes a connection that its player no longer uses. Nothing more is heard from it. */
  private hangUp(ws: WebSocket, why: string) {
    ws.serializeAttachment({ ...attachment(ws), player: null });
    ws.close(1001, why);
  }

  /** When a socket last showed signs of life. */
  private heard(ws: WebSocket): number {
    return Math.max(attachment(ws).heard ?? 0, this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0);
  }

  private online(): Set<string> {
    return new Set(this.joined().map((ws) => attachment(ws).player!.playerId));
  }

  private joined(): WebSocket[] {
    return this.ctx.getWebSockets().filter((ws) => attachment(ws).player);
  }

  private socketsOf(playerId: string): WebSocket[] {
    return this.joined().filter((ws) => attachment(ws).player!.playerId === playerId);
  }

  /** Tells the keeper what happened, then does what it answers. `from` is the connection to answer, if any. */
  private tell(what: Happening, from?: WebSocket): Promise<void> | void {
    const { table, letters, wake } = keep(this.t, what, { now: Date.now(), chance: secure, timings: this.env.TIMINGS });
    if (!table) {
      const { link } = this.t;
      this.t = emptyTable();
      return this.ctx.storage.deleteAll().then(() => this.release(link));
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

  /** Lets another table have the code. If this fails the code still leads only here, where there is no table. */
  private async release(link: Saved['link']) {
    if (!link) return;
    await this.env.CODES.getByName(link.code).release(link.id).catch((error) => console.error('Could not release a code:', String(error)));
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
