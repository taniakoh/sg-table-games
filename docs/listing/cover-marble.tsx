/** @jsxRuntime automatic */
/**
 * An earlier cover, drawn with the game's own marble table and tiles. Not in use; `art.tsx` draws the current one. From the root:
 *   npx tsx --tsconfig apps/web/tsconfig.json docs/listing/cover-marble.tsx cover.html
 * then save cover.html as a 1920 x 1080 picture in a browser. Discord also crops it to 13:11, so everything that
 * matters stays between x = 322 and x = 1598.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { CAT, RED } from '../../packages/mahjong/src/tiles.js';
import { Picture } from '../../apps/web/src/Art.js';

const src = new URL('../../apps/web/src/', import.meta.url);
const data = (file: string, type: string) => `url(data:${type};base64,${readFileSync(new URL(file, src)).toString('base64')})`;
const svg = (file: string) => data(file, 'image/svg+xml');

const PIPS = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
const Side = ({ n, at }: { n: number; at: string }) => (
  <div className={`side ${at} n${n}`}>{Array.from({ length: 9 }, (_, i) => <i key={i} className={PIPS[n - 1].includes(i) ? 'pip' : ''} />)}</div>
);
/** Seen from above: its top, front and right sides */
const Die = ({ x, y, turn, sides }: { x: number; y: number; turn: number; sides: [number, number, number] }) => (
  <div className="die" style={{ left: x, top: y }}>
    <div className="shade" />
    <div className="cube" style={{ transform: `rotateX(-38deg) rotateY(${turn}deg)` }}>
      <Side n={sides[0]} at="up" /><Side n={sides[1]} at="front" /><Side n={sides[2]} at={turn < 0 ? 'right' : 'left'} />
    </div>
  </div>
);
const Tile = ({ kind, x, y, turn }: { kind: number; x: number; y: number; turn: number }) => (
  <div className="tile" style={{ left: x, top: y, transform: `rotate(${turn}deg)` }}><Picture kind={kind} /></div>
);

/** A dice cup, upside down on the table */
const Cup = () => (
  <svg className="cup" viewBox="0 0 300 380">
    <defs>
      <linearGradient id="c"><stop stopColor="#d9543a" /><stop offset=".3" stopColor="#c2412a" /><stop offset="1" stopColor="#7e2415" /></linearGradient>
      <linearGradient id="g"><stop stopColor="#ffdf8c" /><stop offset=".35" stopColor="#ffc84a" /><stop offset="1" stopColor="#b9801c" /></linearGradient>
      <linearGradient id="t" x2="1" y2="1"><stop stopColor="#ec7357" /><stop offset="1" stopColor="#b83b25" /></linearGradient>
    </defs>
    <path d="M62 46L22 318Q22 366 150 366Q278 366 278 318L238 46Z" fill="url(#c)" />
    <path d="M36.500 220Q44 258 150 258Q256 258 263.500 220L269.700 262Q258 302 150 302Q42 302 30.300 262Z" fill="url(#g)" />
    <path d="M22 318Q22 366 150 366Q278 366 278 318L280 330Q282 380 150 380Q18 380 20 330Z" fill="#5f1a0f" />
    <ellipse cx="150" cy="46" rx="88" ry="30" fill="url(#t)" />
    <path d="M88 96L66 214" stroke="#fff" strokeOpacity=".28" strokeWidth="13" strokeLinecap="round" />
  </svg>
);

const css = `
@font-face { font-family: Loud; src: ${data('fonts/mochiy-pop-one.woff2', 'font/woff2')}; }
* { box-sizing: border-box; margin: 0; }
body { position: relative; width: 1920px; height: 1080px; overflow: hidden;
  background: radial-gradient(ellipse at 50% 30%, transparent 45%, #06201ba6 110%), linear-gradient(#24564a90 0 0), ${svg('sun.svg')} center / cover, ${svg('floor.svg')} center / 480px; }
h1 { position: absolute; top: 44px; width: 100%; text-align: center; font: 400 212px/1.06 Loud; color: #fff6df; text-shadow: 0 5px 0 #c9b98f, 0 9px 0 #11332d, 8px 20px 26px #06201bb0; }
.base, .slab { position: absolute; border-radius: 190px; }
.base { inset: 640px 82px -60px; background: #7f4c2a; box-shadow: 0 0 60px 20px #06201b99; }
.slab { inset: 610px 70px -200px; background: radial-gradient(ellipse at 30% 10%, #fff4, #fff0 60%), linear-gradient(#bab09da0 0 0), ${svg('marble.svg')} center / cover;
  box-shadow: inset 3px 5px 3px #fffc, 0 0 50px 12px #06201bb0; }
.slab::after { content: ''; position: absolute; inset: 24px; border-radius: 166px; box-shadow: inset 3px 5px 5px #3a342966, 0 0 0 2px #fff4; }
.tile { position: absolute; width: 220px; height: 298px; padding: 8px 12px 24px; border-radius: 34px; background: linear-gradient(150deg, #fffef9 30%, #f3ecda);
  box-shadow: inset 0 -16px 0 #2f8a68, inset 0 -21px 0 #d8ceb6, inset 0 3px 0 #fff, 0 0 0 1.500px #06201b59, 8px 16px 22px #06201b80; }
.picture { width: 100%; height: 100%; }
.cup { position: absolute; left: 1018px; top: 588px; width: 290px; filter: drop-shadow(16px 14px 14px #06201b90); }
.die { --d: 108px; position: absolute; width: var(--d); height: var(--d); perspective: 1600px; }
.shade { position: absolute; left: 0; top: 62%; width: 150%; height: 62%; border-radius: 50%; background: #06201b; opacity: .5; filter: blur(14px); }
.cube { position: absolute; inset: 0; transform-style: preserve-3d; }
.side { position: absolute; inset: 0; display: grid; grid-template: repeat(3, 1fr) / repeat(3, 1fr); place-items: center; padding: 13%; border-radius: 15%; }
.side { box-shadow: 0 0 0 1px #d8ceb6, inset 0 0 12px #8a7a5a60; }
.up { background: #fffdf5; transform: rotateX(90deg) translateZ(calc(var(--d) / 2)); }
.front { background: #f3ecda; transform: translateZ(calc(var(--d) / 2)); }
.right { background: #d9ceb4; transform: rotateY(90deg) translateZ(calc(var(--d) / 2)); }
.left { background: #fbf5e6; transform: rotateY(-90deg) translateZ(calc(var(--d) / 2)); }
.pip { width: 80%; aspect-ratio: 1; border-radius: 50%; background: #22262a; }
.n1 .pip, .n4 .pip { background: #c2412a; }
.n1 .pip { width: 135%; }
`;

writeFileSync(process.argv[2], '<!doctype html><meta charset="utf-8">' + renderToStaticMarkup(
  <html><head><style dangerouslySetInnerHTML={{ __html: css }} /></head><body>
    <h1>SG Table<br />Games</h1>
    <div className="base" /><div className="slab" />
    <Tile kind={9} x={352} y={660} turn={-8} />
    <Tile kind={CAT} x={788} y={660} turn={8} />
    <Tile kind={RED} x={570} y={632} turn={0} />
    <Cup />
    <Die x={1366} y={706} turn={-28} sides={[4, 2, 6]} />
    <Die x={1290} y={866} turn={24} sides={[5, 3, 1]} />
    <Die x={1456} y={858} turn={-40} sides={[1, 5, 3]} />
  </body></html>,
));
