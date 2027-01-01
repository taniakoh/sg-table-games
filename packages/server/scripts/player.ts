import { botAction, type Action, type PlayerView } from '@sg-table-games/mahjong';
import type { ClientMessage, ErrorCode, ServerMessage, Snapshot } from '../src/messages.js';

export type Received = ServerMessage & { at: number };

/** Takes every kong it can, and otherwise plays like a bot. */
export const keenOnKongs = (view: PlayerView): Action | null =>
  view.legal.find((a) => a.type === 'hu') ?? view.legal.find((a) => a.type === 'kong') ?? botAction(view);

/** One browser tab's worth of player, talking to the server over a real WebSocket. */
export class Player {
  readonly log: Received[] = [];
  latest: Snapshot | null = null;
  /** Chooses moves automatically when set */
  brain: ((view: PlayerView) => Action | null) | null = null;
  autoReady = true;
  /** Used only at a table joined by link */
  name: string | undefined;
  onMessage: (m: Received) => void = () => {};

  private ws: WebSocket | null = null;
  /** Turn off to act like a phone that lost its signal */
  pinging = true;
  private pings: ReturnType<typeof setInterval> | undefined;
  private answered = -1;
  private readied = -1;
  private readonly watchers = new Set<() => void>();

  constructor(readonly base: string, readonly tableId: string, readonly token: string = crypto.randomUUID()) {}

  /** Opens a socket without joining. */
  async open(): Promise<void> {
    const ws = new WebSocket(`${this.base.replace(/^http/, 'ws').replace(/\/$/, '')}/ws/${this.tableId}`);
    ws.onmessage = (e) => { if (ws === this.ws && e.data !== 'pong') this.receive(JSON.parse(String(e.data))); };
    await new Promise<void>((resolve, reject) => {
      ws.onopen = () => resolve();
      ws.onerror = () => reject(new Error(`Cannot connect to ${ws.url}`));
    });
    this.ws = ws;
    clearInterval(this.pings);
    this.pings = setInterval(() => { if (!this.dropped && this.pinging) this.sendRaw('ping'); }, 10_000);
  }

  /** Opens a socket and joins, without waiting for the reply. */
  async connect(): Promise<void> {
    await this.open();
    this.send({ type: 'join', token: this.token, instanceId: this.tableId, name: this.name });
  }

  async join(): Promise<this> {
    const seen = this.log.length;
    await this.connect();
    await this.until(() => this.log.slice(seen).some((m) => m.type !== 'error'), 'the first view');
    return this;
  }

  /** Without a code this looks like a lost connection. The app sends 1000 when somebody leaves the table. */
  close(code?: number) {
    const ws = this.ws;
    this.ws = null;
    clearInterval(this.pings);
    ws?.close(code);
  }

  get dropped() { return this.ws?.readyState !== WebSocket.OPEN; }

  sendRaw(text: string) { this.ws!.send(text); }
  send(message: ClientMessage) { this.sendRaw(JSON.stringify(message)); }
  act(action: Action, version = this.latest!.game!.version, id: string = crypto.randomUUID()) {
    this.send({ type: 'action', id, version, action });
  }

  async sit(seat: 0 | 1 | 2 | 3): Promise<void> {
    this.send({ type: 'lobby', op: 'sit', seat });
    await this.until(() => this.latest?.table.you === seat, `seat ${seat}`);
  }

  /** Resolves once `done` is true, checking now and after every message. */
  until(done: () => boolean, what: string, ms = 10_000): Promise<void> {
    return new Promise((resolve, reject) => {
      const check = () => {
        if (!done()) return;
        clearTimeout(timer);
        this.watchers.delete(check);
        resolve();
      };
      const timer = setTimeout(() => {
        this.watchers.delete(check);
        reject(new Error(`Timed out waiting for ${what}`));
      }, ms);
      this.watchers.add(check);
      check();
    });
  }

  async nextError(send: () => void): Promise<ErrorCode> {
    const from = this.log.length;
    const find = () => this.log.slice(from).find((m) => m.type === 'error');
    send();
    await this.until(() => !!find(), 'an error');
    return (find() as ServerMessage & { type: 'error' }).code;
  }

  private receive(message: ServerMessage) {
    const received = { ...message, at: performance.now() };
    this.log.push(received);
    if (message.type !== 'error') this.latest = message;
    this.onMessage(received);
    if (message.type !== 'error') this.play();
    for (const check of [...this.watchers]) check();
  }

  /** Answers each version once. After a reconnect the same version may be answered again. */
  play() {
    const view = this.latest?.game;
    if (!view || !this.brain) return;
    if (view.phase === 'hand-over') {
      if (this.autoReady && this.readied !== view.handNumber) {
        this.readied = view.handNumber;
        this.send({ type: 'lobby', op: 'ready' });
      }
    } else if (this.answered !== view.version) {
      const action = this.brain(view);
      if (!action) return;
      this.answered = view.version;
      this.act(action);
    }
  }

  async reconnect(): Promise<void> {
    this.close();
    this.answered = -1;
    this.readied = -1;
    await this.join();
  }
}
