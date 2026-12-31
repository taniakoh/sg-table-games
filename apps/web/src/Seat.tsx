import { useEffect, useRef, useState } from 'react';
import type { Seat as SeatNumber } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { Avatar } from './Avatar.js';
import { Icon, IconButton } from './Icon.js';
import { seatNote } from './names.js';
import { Order } from './Order.js';

/** Round the table in the order of play, as in the game. A seat keeps its side when you sit down, so nothing jumps. */
const PLACES = ['near', 'right', 'far', 'left'] as const;

/** Grain across a stool's seat, 40 round (50, 49). It parts round a knot at the lower right. */
const GRAIN = Array.from({ length: 21 }, (_, i) => {
  const y = 12.5 + i * 3.6 + Math.sin(i * 2.4) * 0.9, half = Math.sqrt(38.5 ** 2 - (y - 49) ** 2);
  const off = y - 63, part = Math.sign(off) * 5.5 * Math.exp(-((off / 9) ** 2)), wave = Math.sin(i * 1.7) * 0.8;
  const [from, to] = [50 - half, 50 + half].map((x) => x.toFixed(1));
  return `M${from} ${y.toFixed(1)}Q40 ${(y - 2 + wave).toFixed(1)} 52 ${(y + part * 0.4).toFixed(1)}T66 ${(y + part).toFixed(1)}T${to} ${y.toFixed(1)}`;
});
const grain = (light: boolean) => GRAIN.filter((_, i) => (i % 4 === 2) === light).join('');

/** A round wooden kopitiam stool, seen from slightly above. Its seat is rubbed pale where people sit. */
const Stool = () => (
  <svg className="wood" viewBox="0 0 100 120" aria-hidden="true">
    <path d="M36 80L32 106M64 80L68 106" stroke="#21130c" strokeWidth={6} strokeLinecap="round" />
    <path d="M20 98Q50 112 80 98" fill="none" stroke="#38211a" strokeWidth={4} />
    <path d="M23 78L15 116M77 78L85 116" stroke="#38211a" strokeWidth={8} strokeLinecap="round" />
    <circle cx={50} cy={54} r={48} fill="#38211a" />
    <circle cx={50} cy={49} r={48} fill="#70402a" />
    <circle cx={50} cy={49} r={40} fill="#8d4b30" />
    <path d="M20 44Q23 27 42 24Q63 20 74 33Q83 46 72 59Q60 73 41 69Q21 63 20 44Z" fill="#b06a47" opacity={0.3} />
    <path d="M29 45Q31 33 46 32Q62 30 67 41Q70 53 57 59Q40 64 32 56Q28 51 29 45Z" fill="#c98a63" opacity={0.22} />
    <path d={grain(false)} fill="none" stroke="#5a2f1d" strokeWidth={0.9} opacity={0.42} />
    <path d={grain(true)} fill="none" stroke="#c08a63" strokeWidth={0.8} opacity={0.35} />
    <ellipse cx={66} cy={63} rx={3.4} ry={1.9} fill="#5a2f1d" opacity={0.75} />
    <path d="M27 77l7 3M73 20l5 4M20 36l1-5M60 82l6-2" stroke="#c08a63" strokeWidth={1.1} strokeLinecap="round" opacity={0.6} />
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
  /** Whether they sat down while you watched. Those already here when the lobby appears are just there. */
  const [sitter, setSitter] = useState({ name: info.name, sat: false });
  if (sitter.name !== info.name) setSitter({ name: info.name, sat: info.name !== null });
  const taken = info.bot || info.name !== null;
  // The host only picks the rules, which nobody can do during a game.
  const notes = [seat === you ? 'You' : null, info.host && !playing ? 'Host' : null, seat === waitingFor ? 'You are next' : seat === you ? null : seatNote(info)]
    .filter((n) => n !== null && n !== '') as string[];
  // Only the first starts with a capital, as in "Host, away". No name can come second, because nobody is next before a game.
  const note = notes.map((n, i) => (i ? n.toLowerCase() : n)).join(', ');
  const inside = (
    <>
      <Stool />
      {taken && <Avatar key={info.name} seat={seat} info={info} />}
      {sit && <span className="plus"><Icon icon="sit" /></span>}
      {sit && <span className="trying"><Avatar seat={seat} info={{ ...info, ...me, bot: false }} /></span>}
    </>
  );
  const label = playing ? `Take over from Bot ${seat + 1}` : `Sit in seat ${seat + 1}`;
  return (
    <li className={`${PLACES[seat]}${seat === you || seat === waitingFor ? ' yours' : ''}${taken ? '' : ' free'}${sitter.sat ? ' sat' : ''}`}>
      {sit ? <button className="stool" aria-label={label} title={label} onClick={sit}>{inside}</button> : <span className="stool">{inside}</span>}
      {taken && <span className="tag"><b>{info.bot ? `Bot ${seat + 1}` : info.name}</b>{note && <small>{note}</small>}</span>}
      {seat === you && !playing && <IconButton icon="leave" label="Leave seat" className="get-up" onClick={leave} />}
      {seat === waitingFor && <IconButton icon="close" label="Stop waiting" className="get-up" onClick={leave} />}
      {info.name !== null && <Order key={info.name} seat={seat} fresh={open.current} />}
    </li>
  );
}
