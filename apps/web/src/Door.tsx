import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { readCode, readName } from '@sg-table-games/server/links';
import { CodeTiles } from './CodeTiles.js';
import { MAHJONG } from './Games.js';
import { IconButton } from './Icon.js';
import { NO_CODE, findTable, keepName, myName, newTable, type Answer } from './link.js';
import { ERRORS } from './names.js';
import { useAboveKeyboard } from './phone.js';
import { fetchSounds } from './sound.js';
import './door.css';

interface Props {
  /** The table whose link they opened */
  linked: string | null;
  /** Why they are back here, if they were turned away */
  refused: string | null;
  enter: (tableId: string, name: string) => void;
}

/** Whether to start in the name box. Not on touch screens, where the keyboard would cover the page before they have seen it. */
const typeAtOnce = () => !matchMedia('(pointer: coarse)').matches;

/** Where people without Discord come in: a name, then a new table or a friend's. */
export function Door({ linked, refused, enter }: Props) {
  const [typing, setTyping] = useState(false);
  const [name, setName] = useState(myName);
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState(refused);
  const [busy, setBusy] = useState(false);
  const nameBox = useRef<HTMLInputElement>(null);
  const codeBox = useRef<HTMLInputElement>(null);
  const page = useRef<HTMLElement>(null);
  useAboveKeyboard(page);
  /** Counts what they have asked the server for, so that an answer they no longer wait for is ignored */
  const asked = useRef(0);
  useEffect(() => () => { asked.current++; }, []);
  useEffect(fetchSounds, []);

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
    const mine = ++asked.current;
    const answer = await find();
    if (mine !== asked.current) return;
    if ('id' in answer) return enter(answer.id, as);
    setBusy(false);
    setProblem(answer.problem);
  };
  const back = () => {
    asked.current++;
    setBusy(false);
    setTyping(false);
    setProblem(null);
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
      <input ref={nameBox} value={name} autoFocus={typeAtOnce()} maxLength={32} autoComplete="nickname" enterKeyHint={linked ? 'go' : 'done'} onChange={(e) => { setName(e.target.value); setProblem(null); }} />
    </label>
  );
  const atCode = typing && !linked;
  /** Always on the page, so that screen readers announce what appears in it */
  const trouble = <p className="problem" role="alert">{problem}</p>;
  let form: ReactNode;
  if (linked) {
    form = (
      <form key="linked" onSubmit={submit(() => { const as = named(); if (as) enter(linked, as); })}>
        <div className="line">{nameField}<button className="main">Join Table</button></div>
        {refused && <button type="button" disabled={busy} onClick={() => go(newTable)}>New Table</button>}
      </form>
    );
  } else if (typing) {
    form = (
      <form key="code" onSubmit={submit(tryCode)}>
        <div className="line">
          <CodeTiles ref={codeBox} code={code} wrong={problem !== null} change={(typed) => { setCode(typed); setProblem(null); }} />
          {trouble}
          <button className="main" disabled={busy}>Join Table</button>
        </div>
      </form>
    );
  } else {
    form = (
      // Enter only puts the keyboard away, so that nobody makes a table when they meant to join one.
      <form key="start" onSubmit={submit(() => nameBox.current?.blur())}>
        {nameField}
        <div className="choices">
          <button type="button" className="main" disabled={busy} onClick={() => go(newTable)}>New Table</button>
          <button type="button" disabled={busy} onClick={() => { if (named()) { setProblem(null); setTyping(true); } }}>Join Table</button>
        </div>
      </form>
    );
  }

  return (
    <main ref={page} className="doorway">
      <section className={atCode ? 'door at-code' : 'door'}>
        {atCode && <div className="corner to-games"><IconButton icon="back" label="Back" onClick={back} /></div>}
        {!atCode && <svg className="picture-of-tiles" viewBox="0 0 400 320" aria-hidden="true">{MAHJONG}</svg>}
        <div className="way-in">
          <h1>{atCode ? 'Type the table code' : 'SG Table Games'}</h1>
          {form}
          {!atCode && trouble}
        </div>
        {!atCode && <p className="small-print"><a href="/privacy" target="_blank">Privacy</a><a href="/terms" target="_blank">Terms</a></p>}
      </section>
    </main>
  );
}
