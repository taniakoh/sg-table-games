import { useEffect, useRef, useState } from 'react';
import type { Action } from '@sg-table-games/mahjong';
import type { ClientMessage, ErrorCode, Snapshot } from '@sg-table-games/server/messages';
import { Connection } from './connection.js';
import type { Session } from './session.js';

/** How long you are told that a move was made for you, in milliseconds */
const NOTE = 5000;

export type LobbyMessage = ClientMessage & { type: 'lobby' };

/** The latest message from the server, and when its timer runs out on this computer's clock. */
export type Current = Snapshot & { endsAt: number | null };

export interface TableConnection {
  current: Current | null;
  /** `lost` covers every moment from a drop until the server has sent the current view again */
  status: 'joining' | 'live' | 'lost';
  error: ErrorCode | null;
  /** Why there is no way in to this table by link. It will not try again. */
  refused: ErrorCode | null;
  /** True from sending an action until the server answers it */
  waiting: boolean;
  /** You have just come back, and a move was made for you. Goes after a while, or when you do something. */
  playedForYou: boolean;
  act: (action: Action) => void;
  lobby: (message: LobbyMessage) => void;
}

export function useTable({ tableId, token, name }: Session): TableConnection {
  const connection = useRef<Connection | null>(null);
  const [current, setCurrent] = useState<Current | null>(null);
  const [status, setStatus] = useState<TableConnection['status']>('joining');
  const [error, setError] = useState<ErrorCode | null>(null);
  const [refused, setRefused] = useState<ErrorCode | null>(null);
  const [playedForYou, setPlayedForYou] = useState(false);
  const [sent, setSent] = useState<{ id: string; version: number } | null>(null);

  useEffect(() => {
    const c = new Connection(
      `${location.origin.replace(/^http/, 'ws')}/ws/${tableId}`,
      { type: 'join', token, instanceId: tableId, name },
      {
        onRefused: setRefused,
        onLive: (live) => {
          setStatus(live ? 'live' : 'lost');
          if (live) return;
          // The move may or may not have arrived. The next view shows which, and allows another try if not.
          setSent(null);
          setError(null);
          setPlayedForYou(false);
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
          if (table.playedForYou) setPlayedForYou(true);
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
  }, [tableId, token, name]);

  useEffect(() => {
    if (!playedForYou) return;
    const timer = setTimeout(() => setPlayedForYou(false), NOTE);
    return () => clearTimeout(timer);
  }, [playedForYou]);

  const send = (m: ClientMessage) => {
    const ok = connection.current?.send(m) ?? false;
    if (ok) {
      setError(null);
      setPlayedForYou(false);
    }
    return ok;
  };

  const version = current?.game?.version;
  const act = (action: Action) => {
    if (version === undefined || sent) return;
    const id = crypto.randomUUID();
    if (send({ type: 'action', id, version, action })) setSent({ id, version });
  };

  return { current, status, error, refused, waiting: sent !== null, playedForYou, act, lobby: send };
}
