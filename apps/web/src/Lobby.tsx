import { useState } from 'react';
import type { Seat } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { Avatar } from './Avatar.js';
import { Guide, GuideButton } from './Guide.js';
import { IconButton } from './Icon.js';
import { MusicButton } from './MusicButton.js';
import { Rules } from './Rules.js';
import { SoundButton } from './SoundButton.js';
import { TableTop } from './TableTop.js';
import type { LobbyMessage } from './useTable.js';

interface Props { title: string; table: Snapshot['table']; lobby: (m: LobbyMessage) => void }

/** Before a game, and for anyone who arrives during one. */
export function Lobby({ title, table, lobby }: Props) {
  const [open, setOpen] = useState<'rules' | 'guide' | null>(null);
  const showRules = open === 'rules';
  const toggle = (panel: 'rules' | 'guide') => setOpen(open === panel ? null : panel);
  const { you, seats, playing, waitingFor, youHost, host } = table;
  const canSit = (i: number) => (playing ? you === null && seats[i].bot && !seats[i].next : !seats[i].name && !seats[i].bot);
  const anyFree = seats.some((_, i) => canSit(i));

  let hint = 'Take a seat to play.';
  if (waitingFor !== null) hint = 'You play from the next hand.';
  else if (playing) hint = anyFree ? 'A game is on. Take over from a bot and play from the next hand.' : 'A game is on and every seat is taken.';
  else if (you !== null) hint = 'Bots will fill the empty seats.';
  else if (!anyFree) hint = 'This table is full.';

  return (
    <section className="lobby">
      <h1>{title}</h1>
      <div className="corner">
        <GuideButton open={open === 'guide'} toggle={() => toggle('guide')} />
        <IconButton icon={showRules ? 'back' : 'rules'} label={showRules ? 'Back to seats' : 'House rules'} onClick={() => toggle('rules')} />
        <MusicButton />
        <SoundButton />
      </div>
      {open === 'guide' ? <Guide settings={table.settings} /> : showRules ? (
        <>
          <Rules settings={table.settings} change={youHost && !playing ? (settings) => lobby({ type: 'lobby', op: 'rules', settings }) : undefined} />
          <p>{playing ? 'You can change these after the game.' : youHost ? 'You are the host. You can change these until the game starts.' : `${host} is the host and picks the rules.`}</p>
        </>
      ) : (
        <>
          <div className="seating">
            <TableTop />
            <ol className="seats">
              {seats.map((s, i) => (
                <li key={i} className={i === you || i === waitingFor ? 'yours' : undefined}>
                  <Avatar seat={i as Seat} info={s} />
                  <span className="who">{s.bot ? `Bot ${i + 1}` : s.name ?? 'Empty'}</span>
                  {s.name && <small>{i === you ? 'You' : s.away ? 'Away, bot playing' : s.connected ? 'Here' : 'Away'}</small>}
                  {s.next && <small className="who">{i === waitingFor ? 'You are next' : `${s.next} is next`}</small>}
                  {canSit(i) && (
                    <IconButton icon="sit" label={playing ? `Take over from Bot ${i + 1}` : `Sit in seat ${i + 1}`} onClick={() => lobby({ type: 'lobby', op: 'sit', seat: i as Seat })} />
                  )}
                </li>
              ))}
            </ol>
          </div>
          <div className="actions">
            {you !== null && !playing && <IconButton icon="start" label="Start" className="main" onClick={() => lobby({ type: 'lobby', op: 'start' })} />}
            {you !== null && !playing && <IconButton icon="leave" label="Leave seat" onClick={() => lobby({ type: 'lobby', op: 'leave' })} />}
            {waitingFor !== null && <IconButton icon="close" label="Stop waiting" onClick={() => lobby({ type: 'lobby', op: 'leave' })} />}
          </div>
          <p>{hint}</p>
        </>
      )}
    </section>
  );
}
