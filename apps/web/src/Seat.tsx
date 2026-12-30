import { useEffect, useRef } from 'react';
import type { Seat as SeatNumber } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { Avatar } from './Avatar.js';
import { Icon, IconButton } from './Icon.js';
import { seatNote } from './names.js';
import { Order } from './Order.js';

/** Round the table in the order of play, as in the game. A seat keeps its side when you sit down, so nothing jumps. */
const PLACES = ['near', 'right', 'far', 'left'] as const;

/** A round wooden kopitiam stool, seen from slightly above */
const Stool = () => (
  <svg className="wood" viewBox="0 0 100 120" aria-hidden="true">
    <path d="M36 80L32 106M64 80L68 106" stroke="#21130c" strokeWidth={6} strokeLinecap="round" />
    <path d="M20 98Q50 112 80 98" fill="none" stroke="#38211a" strokeWidth={4} />
    <path d="M23 78L15 116M77 78L85 116" stroke="#38211a" strokeWidth={8} strokeLinecap="round" />
    <circle cx={50} cy={54} r={48} fill="#38211a" />
    <circle cx={50} cy={49} r={48} fill="#70402a" />
    <circle cx={50} cy={49} r={40} fill="#8d4b30" />
    <path d="M18 34Q50 26 82 34M11 50Q50 42 89 50M17 67Q50 60 83 67" fill="none" stroke="#70402a" strokeWidth={1.5} opacity={0.7} />
    <path d="M7 39A44 44 0 0 1 50 4.5" fill="none" stroke="#c08a63" strokeWidth={2} strokeLinecap="round" />
  </svg>
);

interface Props { seat: SeatNumber; table: Snapshot['table']; /** Missing when the seat cannot be taken */ sit?: () => void; leave: () => void }

/** One side of the table: a stool, and whoever is on it. You click a free stool to sit. */
export function Seat({ seat, table, sit, leave }: Props) {
  const { you, me, waitingFor, playing } = table;
  const info = table.seats[seat];
  /** False while the lobby first appears, when nobody has only just sat down */
  const open = useRef(false);
  useEffect(() => { open.current = true; }, []);
  const taken = info.bot || info.name !== null;
  // The host only picks the rules, which nobody can do during a game.
  const notes = [seat === you ? 'You' : null, info.host && !playing ? 'Host' : null, seat === waitingFor ? 'You are next' : seat === you ? null : seatNote(info)]
    .filter((n) => n !== null && n !== '') as string[];
  // Only the first starts with a capital, as in "Host, away". No name can come second, because nobody is next before a game.
  const note = notes.map((n, i) => (i ? n.toLowerCase() : n)).join(', ');
  const inside = (
    <>
      <Stool />
      {taken && <Avatar seat={seat} info={info} />}
      {sit && <span className="plus"><Icon icon="sit" /></span>}
      {sit && <span className="trying"><Avatar seat={seat} info={{ ...info, ...me, bot: false }} /></span>}
    </>
  );
  const label = playing ? `Take over from Bot ${seat + 1}` : `Sit in seat ${seat + 1}`;
  return (
    <li className={`${PLACES[seat]}${seat === you || seat === waitingFor ? ' yours' : ''}${taken ? '' : ' free'}`}>
      {sit ? <button className="stool" aria-label={label} title={label} onClick={sit}>{inside}</button> : <span className="stool">{inside}</span>}
      {taken && <span className="tag"><b>{info.bot ? `Bot ${seat + 1}` : info.name}</b>{note && <small>{note}</small>}</span>}
      {seat === you && !playing && <IconButton icon="leave" label="Leave seat" className="get-up" onClick={leave} />}
      {seat === waitingFor && <IconButton icon="close" label="Stop waiting" className="get-up" onClick={leave} />}
      {info.name !== null && <Order key={info.name} seat={seat} fresh={open.current} />}
    </li>
  );
}
