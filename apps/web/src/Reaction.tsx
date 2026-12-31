import type { PlayerView } from '@sg-table-games/mahjong';
import { GREEN, RED, reseed, word } from './Print.js';

/** This much won or lost in one hand is a lot: 4 tai for a shooter, or a zimo at 5. */
const A_LOT = 320;

const said = (text: string, colour: string) => {
  // Far enough apart that the thick side of one letter stays clear of the next
  const width = text.length * 104;
  return { text, width: width + 46, art: word({ text: text.toUpperCase(), x: 10, y: 18, width, height: 128, slope: -12, colour, apart: 22, depth: 17 }) };
};
// Drawn once, so that the letters keep their shape. Red for what you win or pay, green when it is not your money.
reseed(41);
const WORDS = {
  huat: said('Huat ah!', RED), shiok: said('Shiok!', RED), alamak: said('Alamak!', RED), aiyo: said('Aiyo!', RED),
  heng: said('Heng ah!', GREEN), sian: said('Sian!', GREEN), can: said('Can lah!', GREEN),
};
export type Said = keyof typeof WORDS;

/** What you would say at the table now. Once the game is over it goes by where you came, not by the last hand. */
export function reactionTo({ result, phase, seats, you }: Pick<PlayerView, 'result' | 'phase' | 'seats' | 'you'>): Said {
  if (phase === 'game-over') {
    const mine = seats[you].points;
    if (seats.every((s) => s.points <= mine)) return 'huat';
    return seats.every((s) => s.points >= mine) ? 'alamak' : 'can';
  }
  if (result?.type !== 'win') return 'sian';
  const change = result.payments[you];
  if (change > 0) return change >= A_LOT ? 'huat' : 'shiok';
  // Lucky: somebody else shot
  if (change === 0) return 'heng';
  return change <= -A_LOT ? 'alamak' : 'aiyo';
}

/** The word, painted like the call-outs. It waits for the Hu cut-in to go and then slams down. */
export function Reaction({ word: which, hold }: { word: Said; hold: boolean }) {
  const { text, width, art } = WORDS[which];
  return <svg className={`reaction ${which}${hold ? ' soon' : ''}`} viewBox={`0 0 ${width} 176`} preserveAspectRatio="xMinYMid" role="img" aria-label={text}>{art}</svg>;
}
