import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES, SEATS, apply, botAction, createGame, viewFor, type GameState, type PlayerView } from '@sg-table-games/mahjong';
import type { Snapshot } from '@sg-table-games/server/messages';
import { askOf } from '../src/ask.js';
import { QUIET } from '../src/changes.js';
import { announcement, tileName } from '../src/names.js';
import { tablePlaces } from '../src/places.js';
import { Table } from '../src/Table.js';

const NAMES = ['Ann', 'Ben', 'Cat', 'Dan'];
const tableFor = (you: number) => ({
  you,
  settings: { rules: DEFAULT_RULES, turn: 20_000, claim: 15_000, bots: 'normal' },
  seats: NAMES.map((name) => ({ name, avatar: null, bot: false, connected: true, ready: false, agreed: false, choice: null, away: false, next: null, left: null, host: false })),
}) as unknown as Snapshot['table'];

/** The words on the sign in the middle */
function sign(game: PlayerView): string {
  const html = renderToStaticMarkup(createElement(Table, { table: tableFor(game.you), game, changes: QUIET, places: tablePlaces(), endsAt: null, waiting: false, act: () => {}, leave: () => {} }));
  const from = html.indexOf('<p class="prompt">');
  return html.slice(from, html.indexOf('</p>', from)).replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, '');
}
const heard = (game: PlayerView) => announcement(tableFor(game.you), game);

/** A whole hand played by bots that gang whenever they can: every state, and what all four players see in it */
function playedHand(seed: number): { state: GameState; views: PlayerView[] }[] {
  let { state } = createGame({}, seed.toString(16).padStart(64, '0'));
  const steps = [];
  while (!state.result) {
    const views = SEATS.map((s) => viewFor(state, s));
    steps.push({ state, views });
    const mover = views.find((v) => v.legal.length)!;
    state = apply(state, mover.you, mover.legal.find((a) => a.type === 'kong') ?? botAction(mover)!).state;
  }
  return steps;
}
// In hand 631 someone can win on a tile that Cat is adding to a gang.
const steps = [1, 2, 3, 4, 5, 631].flatMap(playedHand);
const views = steps.flatMap((s) => s.views);

const kindOfAsk = (v: PlayerView) => {
  const ask = askOf(v);
  return !ask ? `none, ${v.phase}` : `${ask.type}${ask.type === 'take' && ask.gang ? ' gang' : ''}${ask.hu ? ' hu' : ''}`;
};
/** Up to four views of each kind, because drawing the whole table for every view takes too long */
const some = [...new Set(views.map(kindOfAsk))].flatMap((kind) => views.filter((v) => kindOfAsk(v) === kind).slice(0, 4));

describe('what you are asked to do', () => {
  it('is nothing exactly when you have no move', () => {
    for (const v of views) expect(askOf(v) === null).toBe(!v.legal.length);
  });

  it('knows a gang from a discard, and when you can hu', () => {
    for (const { state, views } of steps) {
      for (const v of views) {
        const ask = askOf(v);
        if (!ask) continue;
        expect(ask.hu).toBe(v.winning !== null);
        if (ask.type === 'take') expect(ask.gang).toBe(state.claim!.type !== 'discard');
        else expect(state.claim).toBeNull();
      }
    }
    expect([...new Set(views.map(kindOfAsk))].sort()).toEqual(['none, claim', 'none, turn', 'take', 'take gang hu', 'take hu', 'turn', 'turn hu']);
  });

  it('is what a screen reader says', () => {
    for (const v of views) {
      const ask = askOf(v), said = heard(v);
      expect(said.includes('You can hu.'), said).toBe(!!ask?.hu);
      expect(said.includes('Your turn.'), said).toBe(ask?.type === 'turn');
      if (ask?.type === 'take') expect(said).toBe(`${NAMES[ask.from]} ${ask.gang ? 'wants to gang' : 'discarded'} ${tileName(ask.tile)}.${ask.hu ? ' You can hu.' : ''} Take it?`);
      else expect(said).not.toContain('Take it?');
    }
  });

  it('is what the sign says', () => {
    for (const v of some) {
      const ask = askOf(v), shown = sign(v);
      if (ask?.type === 'take') expect(shown).toMatch(new RegExp(`^${ask.gang ? 'Gang' : 'Discarded'} by .*${NAMES[ask.from]}$`));
      else if (ask) expect(shown).toBe(ask.hu ? 'You can hu!' : 'Your turn');
      else expect(shown).toMatch(/to\u00a0play$|^Waiting…$/);
    }
  });

  it('says Cat is making a gang, not discarding', () => {
    const v = views.find((v) => kindOfAsk(v) === 'take gang hu')!;
    expect(sign(v)).toMatch(/^Gang by .*Cat$/);
    expect(heard(v)).toBe('Cat wants to gang 8 bamboo. You can hu. Take it?');
  });
});
