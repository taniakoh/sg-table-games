import { useState } from 'react';
import type { Seat } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { Avatar } from './Avatar.js';
import { Guide, GuideButton } from './Guide.js';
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
  if (waitingFor !== null) hint = 'You take over that seat when the next hand starts.';
  else if (playing) hint = anyFree ? 'A game is under way. Take a bot’s seat from the next hand.' : 'A game is under way and every seat is taken.';
  else if (you !== null) hint = 'Bots take any empty seats.';
  else if (!anyFree) hint = 'This table is full.';

  return (
    <section className="lobby">
      <header>
        <h1>{title}</h1>
        <button aria-expanded={showRules} onClick={() => toggle('rules')}>{showRules ? 'Back to seats' : 'House rules'}</button>
        <GuideButton open={open === 'guide'} toggle={() => toggle('guide')} />
        <SoundButton />
      </header>
      {open === 'guide' ? <Guide settings={table.settings} /> : showRules ? (
        <>
          <Rules settings={table.settings} change={youHost && !playing ? (settings) => lobby({ type: 'lobby', op: 'rules', settings }) : undefined} />
          <p>{playing ? 'Rules are locked during a game.' : youHost ? 'You are the host. Rules lock when the game starts.' : `${host} is the host and picks the rules.`}</p>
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
                    <button onClick={() => lobby({ type: 'lobby', op: 'sit', seat: i as Seat })}>{playing ? 'Take over' : 'Sit'}</button>
                  )}
                </li>
              ))}
            </ol>
          </div>
          <div className="actions">
            {you !== null && !playing && <button className="main" onClick={() => lobby({ type: 'lobby', op: 'start' })}>Start</button>}
            {you !== null && !playing && <button onClick={() => lobby({ type: 'lobby', op: 'leave' })}>Leave seat</button>}
            {waitingFor !== null && <button onClick={() => lobby({ type: 'lobby', op: 'leave' })}>Stop waiting</button>}
          </div>
          <p>{hint}</p>
        </>
      )}
    </section>
  );
}
