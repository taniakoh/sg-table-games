import { describe, expect, it } from 'vitest';
import { startsOn } from '../src/music.js';

describe('music', () => {
  it('starts on, but not for someone who already turned the sound off', () => {
    expect(startsOn(null, null)).toBe(true);
    expect(startsOn(null, 'on')).toBe(true);
    expect(startsOn(null, 'off')).toBe(false);
  });

  it('keeps the choice made with its own button, whatever the sound is set to', () => {
    expect(startsOn('off', 'on')).toBe(false);
    expect(startsOn('on', 'off')).toBe(true);
  });
});
