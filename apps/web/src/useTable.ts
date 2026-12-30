import { useEffect, useRef, useState } from 'react';
import type { Action } from '@sg-table-games/mahjong';
import type { ClientMessage, ErrorCode, Snapshot } from '@sg-table-games/server/messages';
import { Connection } from './connection.js';

export type LobbyMessage = ClientMessage & { type: 'lobby' };

/** The latest message from the server, and when its timer runs out on this computer's clock. */
export type Current = Snapshot & { endsAt: number | null };

export interface TableConnection {
  current: Current | null;
  /** `lost` covers every moment from a drop until the server has sent the current view again */
  status: 'joining' | 'live' | 'lost';
  error: ErrorCode | null;
  /** True from sending an action until the server answers it */
  waiting: boolean;
  act: (action: Action) => void;
  lobby: (message: LobbyMessage) => void;
}

/** sessionStorage keeps each tab a separate player. */
function sessionToken(): string {
  const token = sessionStorage.getItem('token') ?? crypto.randomUUID();
  sessionStorage.setItem('token', token);
  return token;
}

export function useTable(tableId: string): TableConnection {
  const connection = useRef<Connection | null>(null);
  const [current, setCurrent] = useState<Current | null>(null);
  const [status, setStatus] = useState<TableConnection['status']>('joining');
  const [error, setError] = useState<ErrorCode | null>(null);
  const [sent, setSent] = useState<{ id: string; version: number } | null>(null);

  useEffect(() => {
    const c = new Connection(
      `${location.origin.replace(/^http/, 'ws')}/ws/${tableId}`,
      { type: 'join', token: sessionToken(), instanceId: tableId },
      {
        onLive: (live) => {
          setStatus(live ? 'live' : 'lost');
          if (live) return;
          // The move may or may not have arrived. The next view shows which, and allows another try if not.
          setSent(null);
          setError(null);
          setCurrent((was) => was && { ...was, endsAt: null });
        },
        onMessage: (message) => {
          if (message.type === 'error') {
            setError(message.code);
            setSent((s) => (s?.id === message.id ? null : s));
            return;
          }
          const { table, game, deadline, now } = message;
          setCurrent({ table, game, deadline, now, endsAt: deadline === null ? null : Date.now() + deadline - now });
          setSent((s) => (s?.version === game?.version ? s : null));
          if (message.type === 'events') setError(null);
        },
      },
    );
    connection.current = c;
    const retry = () => { if (!document.hidden) c.retryNow(); };
    window.addEventListener('online', retry);
    document.addEventListener('visibilitychange', retry);
    return () => {
      window.removeEventListener('online', retry);
      document.removeEventListener('visibilitychange', retry);
      c.stop();
    };
  }, [tableId]);

  const send = (m: ClientMessage) => {
    const ok = connection.current?.send(m) ?? false;
    if (ok) setError(null);
    return ok;
  };

  const version = current?.game?.version;
  const act = (action: Action) => {
    if (version === undefined || sent) return;
    const id = crypto.randomUUID();
    if (send({ type: 'action', id, version, action })) setSent({ id, version });
  };

  return { current, status, error, waiting: sent !== null, act, lobby: send };
}
