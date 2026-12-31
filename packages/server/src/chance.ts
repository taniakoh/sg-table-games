import { newSeed } from './game.js';
import type { Range } from './timings.js';

/** Everything the table leaves to chance. Tests pass in their own. */
export interface Chance {
  /** A whole number from the first to the second, both included */
  between(range: Range): number;
  /** Decides the dice and every shuffle of a new game. Nobody may ever be sent it. */
  seed(): string;
}

/** The secure source that the live server uses */
export const secure: Chance = {
  between([min, max]) {
    const [r] = crypto.getRandomValues(new Uint32Array(1));
    return min + Math.floor((r / 2 ** 32) * (max - min + 1));
  },
  seed: newSeed,
};
