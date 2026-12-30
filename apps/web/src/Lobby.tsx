import { useState } from 'react';
import type { Seat as SeatNumber } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { Guide, GuideButton } from './Guide.js';
import { IconButton } from './Icon.js';
import { MusicButton } from './MusicButton.js';
import { Rules } from './Rules.js';
import { Seat } from './Seat.js';
import { SoundButton } from './SoundButton.js';
import { StartButton } from './StartButton.js';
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
  else if (you !== null) hint = anyFree ? 'Empty seats will be filled by bots.' : 'Everyone is here.';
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
              {seats.map((_, i) => (
                <Seat key={i} seat={i as SeatNumber} table={table} sit={canSit(i) ? () => lobby({ type: 'lobby', op: 'sit', seat: i as SeatNumber }) : undefined} />
              ))}
            </ol>
            <div className="middle">
              <div className="actions">
                {you !== null && !playing && <StartButton onClick={() => lobby({ type: 'lobby', op: 'start' })} />}
                {you !== null && !playing && <IconButton icon="leave" label="Leave seat" onClick={() => lobby({ type: 'lobby', op: 'leave' })} />}
                {waitingFor !== null && <IconButton icon="close" label="Stop waiting" onClick={() => lobby({ type: 'lobby', op: 'leave' })} />}
              </div>
              <p>{hint}</p>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
