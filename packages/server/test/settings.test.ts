import { DEFAULT_RULES } from '@sg-table-games/mahjong';
import { expect, it } from 'vitest';
import { parseMessage } from '../src/messages.js';
import { levelFor, withDefaults, type Settings } from '../src/settings.js';

const usual: Settings = { rules: DEFAULT_RULES, turn: 20_000, claim: 15_000, bots: 'normal' };

it('plays at the table\'s level in empty seats, and at Normal for someone who dropped', () => {
  for (const bots of ['easy', 'normal', 'hard'] as const) {
    expect(levelFor(false, { ...usual, bots })).toBe(bots);
    expect(levelFor(true, { ...usual, bots })).toBe('normal');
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
