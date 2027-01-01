import type { ClientMessage, ErrorCode, ServerMessage } from '@sg-table-games/server/messages';

/** Milliseconds */
const PING_EVERY = 10_000;
const JOIN_LIMIT = 10_000;
const FIRST_RETRY = 500;
const SLOWEST_RETRY = 5_000;
/** Tells the server that they left on purpose, so that it does not wait for them as it does after a lost signal. */
const DONE = 1000;

interface Handlers {
  onMessage: (message: ServerMessage) => void;
  /** True once the server has sent the current view, false as soon as the connection is lost */
  onLive: (live: boolean) => void;
  /** There is no way in to this table by link, so it has stopped trying */
  onRefused: (code: ErrorCode) => void;
}

/** A WebSocket that joins the table, notices when it has died, and keeps trying until it is back. */
export class Connection {
  private ws: WebSocket | null = null;
  private live = false;
  private wasLive = false;
  private failures = 0;
  private pingUnanswered = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private pings: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly url: string,
    private readonly join: ClientMessage & { type: 'join' },
    private readonly handlers: Handlers,
  ) {
    this.open();
  }

  /** Returns false, sending nothing, unless the connection is live. */
  send(message: ClientMessage): boolean {
    if (!this.live || this.ws?.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(message));
    return true;
  }

  /** Skips the wait before the next attempt, for when the network or the tab comes back. */
  retryNow() {
    if (!this.ws) this.open();
  }

  stop() {
    const { ws } = this;
    this.ws = null;
    this.clearTimers();
    ws?.close(DONE);
  }

  private open() {
    this.clearTimers();
    const ws = new WebSocket(this.url);
    this.ws = ws;
    this.timer = setTimeout(() => this.lost(ws), JOIN_LIMIT);
    ws.onopen = () => { if (ws === this.ws) ws.send(JSON.stringify(this.join)); };
    ws.onclose = () => this.lost(ws);
    ws.onmessage = (e) => {
      if (ws !== this.ws) return;
      this.pingUnanswered = false;
      if (e.data === 'pong') return;
      const message: ServerMessage = JSON.parse(e.data);
      if (!this.live) {
        clearTimeout(this.timer);
        // An error here means the server refused the join, so trying again would not help.
        if (message.type !== 'error') this.joined(ws);
        // Except that a table can be full only because it has not noticed yet that your last connection died.
        else if (message.code === 'no-table' || message.code === 'bad-name' || (message.code === 'table-full' && !this.wasLive)) {
          this.stop();
          this.handlers.onRefused(message.code);
          return;
        }
      }
      this.handlers.onMessage(message);
    };
  }

  private joined(ws: WebSocket) {
    this.live = true;
    this.wasLive = true;
    this.failures = 0;
    this.pings = setInterval(() => {
      // A dropped network can leave a socket that looks open but answers nothing.
      if (this.pingUnanswered) return this.lost(ws);
      this.pingUnanswered = true;
      ws.send('ping');
    }, PING_EVERY);
    this.handlers.onLive(true);
  }

  private lost(ws: WebSocket) {
    if (ws !== this.ws) return;
    this.ws = null;
    this.live = false;
    this.clearTimers();
    ws.close();
    // The random part stops a whole table from reconnecting at the same moment.
    const wait = Math.min(FIRST_RETRY * 2 ** this.failures++, SLOWEST_RETRY) * (0.5 + Math.random() / 2);
    this.timer = setTimeout(() => this.open(), wait);
    this.handlers.onLive(false);
  }

  private clearTimers() {
    clearTimeout(this.timer);
    clearInterval(this.pings);
    this.pingUnanswered = false;
  }
}
