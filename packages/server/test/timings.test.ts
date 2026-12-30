import { expect, it } from 'vitest';
import { resumeDeadline } from '../src/timings.js';

it('gives time back only when the server was down past the deadline', () => {
  const now = 1_000_000;
  expect(resumeDeadline(now + 5_000, 20_000, now)).toBe(now + 5_000);
  expect(resumeDeadline(now - 100, 20_000, now)).toBe(now - 100);
  expect(resumeDeadline(now - 60_000, 20_000, now)).toBe(now + 20_000);
});
