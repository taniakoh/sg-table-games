import { useRef } from 'react';
import type { Snapshot } from '@sg-table-games/server/messages';
import { IconButton } from './Icon.js';

interface Props { table: Snapshot['table']; leave: () => void }

/** Milliseconds for the question to fade in leaving.css, so that it is gone before the table goes */
const FADE = 150;

/** Gives up your seat during a game. It asks first, because a bot takes over at once. */
export function LeaveGame({ table, leave }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  /** Nobody else has a seat or is waiting for one, so the game cannot go on. */
  const last = table.seats.every((s, i) => i === table.you || (s.bot && !s.next));
  return (
    <>
      <IconButton icon="leave" label="Leave game" className="leave-game" onClick={() => dialog.current?.showModal()} />
      {/* Escape closes only this, not the menu behind it. */}
      <dialog ref={dialog} className="leaving" aria-labelledby="leaving" onKeyDown={(e) => { if (e.key === 'Escape') e.stopPropagation(); }}>
        <h2 id="leaving">Leave the game?</h2>
        <p>{last ? 'Nobody else is playing, so the game will end.' : 'A bot will take your seat and your points. To come back, take over from a bot and play from the next hand.'}</p>
        <div className="actions">
          {/* First, so that it has the focus and a stray Enter changes nothing */}
          <button onClick={close}>Stay</button>
          <button className="main" onClick={() => { close(); setTimeout(leave, FADE); }}>Leave</button>
        </div>
      </dialog>
    </>
  );
}
