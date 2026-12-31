import { DEFAULT_RULES } from '@sg-table-games/mahjong';
import { expect, it } from 'vitest';
import { parseMessage } from '../src/messages.js';
import { levelFor, withDefaults, type Settings } from '../src/settings.js';

const usual: Settings = { rules: DEFAULT_RULES, turn: 20_000, claim: 15_000, bots: 'normal' };

it('plays at the table\'s level in empty seats, and at Steady for someone who dropped', () => {
  for (const bots of ['easy', 'normal', 'hard'] as const) {
    expect(levelFor(false, { ...usual, bots })).toBe(bots);
    expect(levelFor(true, { ...usual, bots })).toBe('steady');
  }
});

it('gives a table saved before bots had levels Normal ones, and keeps its other choices', () => {
  const { bots: _, ...saved } = { ...usual, turn: null, claim: 5_000 };
  expect(withDefaults(saved, usual)).toEqual({ ...saved, bots: 'normal' });
  expect(withDefaults(null, usual)).toEqual(usual);
});

it('accepts rules from a page opened before bots had levels', () => {
  const { bots: _, ...old } = usual;
  expect(parseMessage(JSON.stringify({ type: 'lobby', op: 'rules', settings: old }))).toEqual({ type: 'lobby', op: 'rules', settings: usual });
});

it('refuses rules that are not among the options, and drops anything extra', () => {
  const parse = (settings: unknown) => parseMessage(JSON.stringify({ type: 'lobby', op: 'rules', settings }));
  for (const bad of [
    null, {}, { ...usual, turn: 1 }, { ...usual, claim: null }, { ...usual, rules: { ...usual.rules, minTai: 9 } },
    { ...usual, rules: { minTai: 1 } }, { ...usual, rules: { ...usual.rules, winds: '1' } }, { ...usual, bots: 'expert' }, { ...usual, bots: null },
  ]) expect(parse(bad), JSON.stringify(bad)).toBeNull();
  expect(parse({ ...usual, extra: 1, rules: { ...usual.rules, extra: 1 } })).toEqual({ type: 'lobby', op: 'rules', settings: usual });
});
