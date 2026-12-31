import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { readCode, readName } from '@sg-table-games/server/links';
import { MAHJONG } from './Games.js';
import { IconButton } from './Icon.js';
import { NO_CODE, findTable, keepName, myName, newTable, type Answer } from './link.js';
import { ERRORS } from './names.js';
import './door.css';

interface Props {
  /** The table whose link they opened */
  linked: string | null;
  /** Why they are back here, if they were turned away */
  refused: string | null;
  enter: (tableId: string, name: string) => void;
}

/** Where people without Discord come in: a name, then a new table or a friend's. */
export function Door({ linked, refused, enter }: Props) {
  const [typing, setTyping] = useState(false);
  const [name, setName] = useState(myName);
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState(refused);
  const [busy, setBusy] = useState(false);
  const nameBox = useRef<HTMLInputElement>(null);
  const codeBox = useRef<HTMLInputElement>(null);

  /** Their name, or null after asking for a better one */
  const named = (): string | null => {
    const good = readName(name);
    if (good) {
      keepName(good);
      return good;
    }
    setProblem(name.trim() ? ERRORS['bad-name'] : 'Type your name first.');
    nameBox.current?.focus();
    return null;
  };
  const go = async (find: () => Promise<Answer>) => {
    const as = named();
    if (!as) return;
    setBusy(true);
    setProblem(null);
    const answer = await find();
    if ('id' in answer) return enter(answer.id, as);
    setBusy(false);
    setProblem(answer.problem);
  };
  const submit = (what: () => void) => (e: FormEvent) => {
    e.preventDefault();
    if (!busy) what();
  };
  const tryCode = () => {
    // Not worth one of their tries
    if (readCode(code)) return void go(() => findTable(code));
    setProblem(code.trim() ? NO_CODE : 'Type the table code first.');
    codeBox.current?.focus();
  };

  const nameField = (
    <label>
      Your name
      <input ref={nameBox} value={name} maxLength={32} autoComplete="nickname" enterKeyHint={linked ? 'go' : 'done'} onChange={(e) => { setName(e.target.value); setProblem(null); }} />
    </label>
  );
  let form: ReactNode;
  if (linked) {
    form = (
      <form key="linked" onSubmit={submit(() => { const as = named(); if (as) enter(linked, as); })}>
        <div className="line">{nameField}<button className="main">Join table</button></div>
        {refused && <button type="button" disabled={busy} onClick={() => go(newTable)}>New table</button>}
      </form>
    );
  } else if (typing) {
    form = (
      <form key="code" onSubmit={submit(tryCode)}>
        <div className="line">
          <label>
            Table code
            <input ref={codeBox} className="code" value={code} autoFocus placeholder="K7M-4PX" autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} enterKeyHint="go" onChange={(e) => { setCode(e.target.value); setProblem(null); }} />
          </label>
          <button className="main" disabled={busy}>Join table</button>
        </div>
      </form>
    );
  } else {
    form = (
      // Enter only puts the keyboard away, so that nobody makes a table when they meant to join one.
      <form key="start" onSubmit={submit(() => nameBox.current?.blur())}>
        {nameField}
        <div className="choices">
          <button type="button" className="main" disabled={busy} onClick={() => go(newTable)}>New table</button>
          <button type="button" disabled={busy} onClick={() => { if (named()) { setProblem(null); setTyping(true); } }}>Join table</button>
        </div>
      </form>
    );
  }

  return (
    <main>
      <section className="door">
        {typing && !linked && <div className="corner to-games"><IconButton icon="back" label="Back" onClick={() => { setTyping(false); setProblem(null); }} /></div>}
        <svg className="picture-of-tiles" viewBox="0 0 400 320" aria-hidden="true">{MAHJONG}</svg>
        <div className="way-in">
          <h1>SG Table Games</h1>
          {form}
          {/* Always on the page, so that screen readers announce what appears in it */}
          <p className="problem" role="alert">{problem}</p>
        </div>
      </section>
    </main>
  );
}
