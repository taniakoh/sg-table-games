/** @jsxRuntime automatic */
/**
 * The four screenshots on the Discord listing: pieces of the real game, cut out like stickers, with a few big words in the
 * cover's style. Everything inside a `Cut` is the game as it looks, only cropped and enlarged. `game/` holds those pictures,
 * each 3840 x 2160, and `crop` counts as if they were 1280 x 720. The guide is from an 800 x 450 window, so that its tiles are larger.
 */
import { createContext, useContext, type ReactNode } from 'react';
import { INK, RED } from '../../apps/web/src/Print.js';
import { CAT, GREEN as FA, RED as ZHONG } from '../../packages/mahjong/src/tiles.js';
import { Die } from './die.js';
import { DICE, Specks, Tile, Title, WHITE, type Speck } from './flying.js';

const JADE = '#2a7d64', DARK = '#1f6350', MINT = '#93cfb5';
const PALE: [string, string, string] = [WHITE, '#c5e3d5', RED];
const FIVE_CIRCLES = 4, ONE_BAMBOO = 9, THREE_CHARACTERS = 20;

/** The address of the folder with the pictures of the game */
export const Game = createContext('game');

/** Drawn things get the cover's rough edges. The game keeps its own, so that its small words stay clear. */
const Rough = ({ children }: { children: ReactNode }) => <g filter="url(#rough)">{children}</g>;

function Sheet({ colour, children }: { colour: string; children: ReactNode }) {
  const all = { filterUnits: 'userSpaceOnUse', x: 0, y: 0, width: 1920, height: 1080 } as const;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={1920} height={1080} viewBox="0 0 1920 1080">
      <style>{"@import url('https://fonts.googleapis.com/css2?family=Londrina+Solid:wght@900&display=block');"}</style>
      <filter id="rough" {...all}><feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves={3} seed={4} /><feDisplacementMap in="SourceGraphic" scale={5} xChannelSelector="R" yChannelSelector="G" /></filter>
      <filter id="grain" {...all}><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves={2} seed={2} /><feColorMatrix values="0 0 0 0 .1  0 0 0 0 .08  0 0 0 0 .04  0 0 0 .9 -.36" /></filter>
      <rect width={1920} height={1080} fill={colour} />
      <rect width={1920} height={1080} filter="url(#grain)" opacity={0.3} />
      {children}
    </svg>
  );
}

interface CutProps {
  file: string;
  /** Left, top, width and height */
  crop: [number, number, number, number];
  /** Its middle and width on the sheet */
  x: number; y: number; width: number;
  turn?: number;
  /** How round its corners are, before it is enlarged */
  round?: number;
  /** For something that lies at an angle: its corners, in place of a rectangle */
  corners?: [number, number][];
}

/** A piece of the game with a white edge and a hard shadow */
function Cut({ file, crop: [left, top, w, h], x, y, width, turn = 0, round = 14, corners }: CutProps) {
  const size = width / w, id = `${file}-${left}-${top}`;
  const shape = corners ? <polygon points={corners.map((c) => c.join()).join(' ')} /> : <rect x={left} y={top} width={w} height={h} rx={round} />;
  const edge = (colour: string, thick: number, down = 0) => <g fill={colour} stroke={colour} strokeWidth={(thick * 2) / size} strokeLinejoin="round" transform={`translate(${down / size} ${down / size})`}>{shape}</g>;
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size}) translate(${-left - w / 2} ${-top - h / 2})`}>
      <clipPath id={id}>{shape}</clipPath>
      {edge(INK, 17, 14)}{edge(INK, 17)}{edge(WHITE, 10)}
      <image href={`${useContext(Game)}/${file}.jpg`} width={1280} height={720} clipPath={`url(#${id})`} />
    </g>
  );
}

/** One line on a painted strip. `width` is of the strip, because the words cannot be measured here. */
const Strip = ({ children, x, y, width, turn = -2, size = 62, colour = INK }: { children: string; x: number; y: number; width: number; turn?: number; size?: number; colour?: string }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn})`}>
    <path d={`M${-width / 2} ${-size * 0.72}L${width / 2 - 8} ${-size * 0.8}L${width / 2 + 10} ${size * 0.68}L${-width / 2 + 12} ${size * 0.78}Z`} fill={colour} />
    <text textAnchor="middle" y={size * 0.34} fontFamily="'Londrina Solid'" fontWeight={900} fontSize={size} letterSpacing={1.5} fill={WHITE}>{children}</text>
  </g>
);

const FAR: Speck[] = [[60, 560, 50, 0.24], [330, 1010, -16, 0.3], [860, 60, 70, 0.22], [1880, 420, -28, 0.4], [1700, 60, 20, 0.24]];

/** The whole table */
export const ShotTable = () => (
  <Sheet colour={MINT}>
    <Rough><Specks at={FAR} /><Tile x={1800} y={110} turn={22} size={0.7} kind={ZHONG} /></Rough>
    <Cut file="table" crop={[0, 0, 1280, 720]} x={1146} y={648} width={1420} turn={-1.5} round={20} />
    <Rough>
      <Tile x={176} y={870} turn={-14} size={1.04} kind={CAT} />
      <Die top={5} x={170} y={590} size={48} turn={[32, -36, 6]} paint={DICE} />
      <Title lines={['MAHJONG', 'JIO!']} x={392} y={48} size={174} tilt={-5} />
      <Strip x={1220} y={120} width={760}>Right in your Discord call</Strip>
    </Rough>
  </Sheet>
);

/** The choices when somebody throws a tile you can take */
export const ShotClaim = () => (
  <Sheet colour={JADE}>
    <Rough><g opacity={0.5}><g style={{ mixBlendMode: 'multiply' }}><Specks at={FAR} /></g></g></Rough>
    <Cut file="claim" crop={[300, 100, 680, 340]} x={1400} y={300} width={900} turn={2} round={16} />
    <Cut file="claim" crop={[703, 444, 130, 94]} x={318} y={800} width={470} turn={-4} round={16} />
    <Cut file="claim" crop={[838, 444, 166, 94]} x={932} y={822} width={590} turn={1} round={16} />
    <Cut file="claim" crop={[1009, 444, 130, 94]} x={1548} y={800} width={470} turn={5} round={16} />
    <Rough>
      <Title lines={['CHI? PONG?', 'OR GANG?']} x={470} y={50} size={180} tilt={-4} grow={1.3} />
      <Strip x={480} y={540} width={800} colour={RED}>See the set before you take it</Strip>
    </Rough>
  </Sheet>
);

/** Rays from behind the bill, as on old firecracker labels */
const Rays = ({ x, y, colour }: { x: number; y: number; colour: string }) => (
  <g fill={colour}>{Array.from({ length: 18 }, (_, i) => {
    const at = (a: number) => `${x + 2400 * Math.cos((a * Math.PI) / 18)} ${y + 2400 * Math.sin((a * Math.PI) / 18)}`;
    return <path key={i} d={`M${x} ${y}L${at(i * 2)}L${at(i * 2 + 1)}Z`} />;
  })}</g>
);

/** A win, and the bill that adds it up */
export const ShotHu = () => (
  <Sheet colour={RED}>
    <Rays x={900} y={620} colour="#b92f1a" />
    <Cut file="hu" crop={[54, 363, 786, 230]} x={650} y={780} width={1130} turn={-2} round={48} />
    <Cut file="hu" crop={[872, 166, 358, 387]} x={1560} y={610} width={620} turn={2} corners={[[879.5, 166.5], [1229.8, 174], [1222.4, 552.5], [872.4, 545.5]]} />
    <Rough>
      <Title lines={['HUAT AH!']} x={640} y={72} size={325} tilt={-4} paint={PALE} />
      <Strip x={630} y={506} width={1070}>No need to count tai. The game does it.</Strip>
      <Tile x={1810} y={128} turn={24} size={0.62} kind={FA} />
      <Die top={4} x={1130} y={960} size={50} turn={[-38, -32, -22]} paint={[MINT, '#6fb398', DARK, WHITE]} />
    </Rough>
  </Sheet>
);

/** Three hands from the cheat sheet. The whole sheet is too small to read here. */
export const ShotGuide = () => (
  <Sheet colour={MINT}>
    <Rough><Specks at={FAR} /><Tile x={90} y={640} turn={-24} size={0.6} kind={THREE_CHARACTERS} /></Rough>
    <Cut file="guide" crop={[212, 287, 620, 385]} x={1346} y={560} width={1040} turn={2} round={12} />
    <Rough>
      <Tile x={300} y={860} turn={-9} size={1.12} kind={ONE_BAMBOO} />
      <Tile x={600} y={900} turn={14} size={0.86} kind={FIVE_CIRCLES} />
      <Title lines={['NEW TO', 'MAHJONG?']} x={400} y={80} size={170} tilt={-5} grow={1.05} />
      <Strip x={430} y={560} width={620} colour={RED}>Cheat sheet inside</Strip>
    </Rough>
  </Sheet>
);
