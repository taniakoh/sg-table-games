import { useRef, type ReactNode } from 'react';
import type { Snapshot } from '@sg-table-games/server/messages';
import { IconButton } from './Icon.js';

interface Props { table: Snapshot['table']; leave: () => void }

/** Milliseconds for the question to fade in leaving.css, so that it is gone before the table goes */
const FADE = 150;

interface AskProps { /** What the button with the door is called */ label: string; question: string; yes: string; go: () => void; children: ReactNode }

/** The door. It asks first, because what it does cannot be undone. */
function Ask({ label, question, yes, go, children }: AskProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  return (
    <>
      <IconButton icon="leave" label={label} className="leave-game" onClick={() => dialog.current?.showModal()} />
      {/* Escape closes only this, not the menu behind it. */}
      <dialog ref={dialog} className="leaving" aria-labelledby="leaving" onKeyDown={(e) => { if (e.key === 'Escape') e.stopPropagation(); }}>
        <h2 id="leaving">{question}</h2>
        <p>{children}</p>
        <div className="actions">
          {/* First, so that it has the focus and a stray Enter changes nothing */}
          <button onClick={close}>Stay</button>
          <button className="main" onClick={() => { close(); setTimeout(go, FADE); }}>{yes}</button>
        </div>
      </dialog>
    </>
  );
}

/** Gives up your seat during a game. A bot takes over at once. */
export function LeaveGame({ table, leave }: Props) {
  /** Nobody else has a seat or is waiting for one, so the game cannot go on. */
  const last = table.seats.every((s, i) => i === table.you || (s.bot && !s.next));
  return (
    <Ask label="Leave game" question="Leave the game?" yes="Leave" go={leave}>
      {last ? 'Nobody else is playing, so the game will end.' : 'A bot will take your seat and your points. To come back, take over from a bot and play from the next hand.'}
    </Ask>
  );
}

/** Closes the final result for everyone. */
export const BackToLobby = ({ back }: { back: () => void }) => (
  <Ask label="Back to lobby" question="Back to the lobby?" yes="Go back" go={back}>Everyone goes back, and nobody can continue this game.</Ask>
);
