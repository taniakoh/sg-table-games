import type { Ref } from 'react';

const LENGTH = 6;

/** What to keep of what was typed or pasted. From a whole shared message, only its code. */
export function codeIn(typed: string): string {
  const shared = /(?:^|[^a-z0-9])([a-z0-9]{3})-([a-z0-9]{3})(?![a-z0-9-])/i.exec(typed);
  return (shared ? shared[1] + shared[2] : typed.replace(/[^a-z0-9]/gi, '')).slice(0, LENGTH);
}

/** The code after the box changes. A whole code pasted after another takes its place, so nobody has to rub out a wrong one. */
export function codeAfter(before: string, typed: string): string {
  const added = typed.startsWith(before) ? codeIn(typed.slice(before.length)) : '';
  return added.length === LENGTH ? added : codeIn(typed);
}

interface Props { ref: Ref<HTMLInputElement>; code: string; wrong: boolean; change: (code: string) => void }

/** Six tiles that turn face up as you type. The real text box lies invisibly over them, so pasting, phone keyboards and screen readers work as usual. */
export function CodeTiles({ ref, code, wrong, change }: Props) {
  return (
    <span className={wrong ? 'code-tiles wrong' : 'code-tiles'}>
      {Array.from({ length: LENGTH }, (_, i) => (
        // A new key turns the tile over.
        <i key={`${i}${code[i] ?? ''}`} className={code[i] ? 'up' : i === code.length ? 'next' : undefined} aria-hidden="true">{code[i]}</i>
      ))}
      <input
        ref={ref} value={code} autoFocus aria-label="Table code" aria-invalid={wrong} autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} enterKeyHint="go"
        onChange={(e) => change(codeAfter(code, e.target.value))}
        // The next letter always goes on the next tile, wherever they tapped.
        onSelect={(e) => { const box = e.currentTarget, end = box.value.length; if (box.selectionStart === box.selectionEnd && box.selectionEnd !== end) box.setSelectionRange(end, end); }}
      />
    </span>
  );
}
