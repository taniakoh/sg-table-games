import { reseed, word } from './Print.js';

reseed(23);
// Drawn once, so that the letters keep their shape.
const ART = (
  <>
    {word({ text: 'TAKE A', x: 118, y: 16, width: 330, height: 84, slope: -8, depth: 14 })}
    {word({ text: 'SEAT!', x: 24, y: 128, width: 520, height: 176, slope: -14 })}
  </>
);

/** Painted on the table where the START tiles will lie, until you sit down. */
export const SeatSign = () => <svg className="seat-sign" viewBox="0 0 580 350" role="img" aria-label="Take a seat to play">{ART}</svg>;
