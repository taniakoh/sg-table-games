import { useEffect, useRef, useState } from 'react';
import type { Seat as SeatNumber } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { Guide, GuideButton } from './Guide.js';
import { IconButton } from './Icon.js';
import { MotionBlur } from './MotionBlur.js';
import { roundName } from './names.js';
import { Rules } from './Rules.js';
import { Seat } from './Seat.js';
import { SeatSign } from './SeatSign.js';
import { Settings } from './Settings.js';
import { StartButton } from './StartButton.js';
import { TableCode } from './TableCode.js';
import { TableTop } from './TableTop.js';
import type { LobbyMessage } from './useTable.js';

interface Props { title: string; table: Snapshot['table']; lobby: (m: LobbyMessage) => void; /** To the screen with every game, or out of a table joined by link. Gives up your seat. */ toGames: () => void }

/** Kept out here, so that it runs once when the button appears and not on every change to the table */
const focus = (button: HTMLButtonElement | null) => button?.focus();

/** Before a game, and for anyone who arrives during one. */
export function Lobby({ title, table, lobby, toGames }: Props) {
  const [open, setOpen] = useState<'rules' | 'guide' | null>(null);
  const close = () => setOpen(null);
  /** The button that opened the last panel, which takes the keyboard back when the panel closes */
  const opener = { rules: useRef<HTMLButtonElement>(null), guide: useRef<HTMLButtonElement>(null) };
  const lastOpen = useRef(open);
  useEffect(() => {
    if (!open && lastOpen.current) opener[lastOpen.current].current?.focus();
    lastOpen.current = open;
  }, [open]);
  const { you, seats, playing, waitingFor, youHost, youStart, host, progress } = table;
  const canSit = (i: number) => (playing ? you === null && seats[i].bot && !seats[i].next : !seats[i].name && !seats[i].bot);
  /** True until you can start, so that START makes its entrance then, and not when you come back from the rules */
  const standing = useRef(!youStart);
  useEffect(() => { standing.current = !youStart; }, [youStart]);
  const anyFree = seats.some((_, i) => canSit(i));

  /** Nothing before a game while you can sit or start: the painted sign and the START tiles say enough. */
  let hint: string | null = null;
  if (waitingFor !== null) hint = 'You play from the next hand.';
  else if (playing) hint = anyFree ? 'A game is on. Take over from a bot and play from the next hand.' : 'A game is on and every seat is taken.';
  else if (you === null && !anyFree) hint = 'This table is full.';
  else if (you !== null && !youStart) hint = `Waiting for ${host} to start.`;

  return (
    <section className={playing ? 'lobby playing' : 'lobby'}>
      <h1>{table.code ? <TableCode code={table.code} /> : title}</h1>
      {/* Not during a game: whoever is here then came for that one. A panel has its own Close button. */}
      {!playing && !open && (
        <div className="corner to-games">
          <IconButton icon="back" label={`${you === null ? '' : 'Give up your seat and '}${table.code ? 'leave this table' : 'go back to all games'}`.replace(/^./, (c) => c.toUpperCase())} onClick={toGames} />
        </div>
      )}
      <div className="corner">
        {!open && <GuideButton ref={opener.guide} onClick={() => setOpen('guide')} />}
        {!open && <IconButton ref={opener.rules} icon="rules" label="House rules" onClick={() => setOpen('rules')} />}
        <Settings />
      </div>
      {open === 'guide' ? <Guide settings={table.settings} close={close} /> : open === 'rules' ? (
        <section className="house" aria-labelledby="house" onKeyDown={(e) => { if (e.key === 'Escape') close(); }}>
          <header>
            <h2 id="house">House rules</h2>
            {/* The button that opened this has gone, so the keyboard starts here. */}
            <IconButton ref={focus} icon="close" label="Close" onClick={close} />
          </header>
          <p>{playing ? 'You can change these after the game.' : youHost ? 'You are the host. You can change these until the game starts.' : `${host} is the host and picks the rules.`}</p>
          <Rules settings={table.settings} change={youHost && !playing ? (settings) => lobby({ type: 'lobby', op: 'rules', settings }) : undefined} />
        </section>
      ) : (
        <>
          <MotionBlur />
          <div className="seating">
            <TableTop />
            <ol className="seats">
              {seats.map((_, i) => (
                <Seat key={i} seat={i as SeatNumber} table={table} sit={canSit(i) ? () => lobby({ type: 'lobby', op: 'sit', seat: i as SeatNumber }) : undefined} leave={() => lobby({ type: 'lobby', op: 'leave' })} />
              ))}
            </ol>
            <div className="middle">
              <div className="actions">
                {youStart && !playing && <StartButton fresh={standing.current} onClick={() => lobby({ type: 'lobby', op: 'start' })} />}
              </div>
              {playing && progress && <p className="progress">{roundName(progress)}</p>}
              {you === null && !playing && anyFree && <SeatSign />}
              {hint && <p>{hint}</p>}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
