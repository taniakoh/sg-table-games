import type { ReactNode } from 'react';
import { CAT, RED as ZHONG } from '@sg-table-games/mahjong';
import { Picture } from './Art.js';
import { Card } from './Card.js';
import { Cup } from './Cup.js';
import { Die } from './Die.js';
import { PAPER, PrintTile, RED } from './Print.js';
import { Settings } from './Settings.js';
import './games.css';

const ONE_BAMBOO = 9;
const DICE: [string, string, string, string] = ['#e2563d', RED, '#ab2a18', PAPER];

const Tile = ({ x, y, turn, size, kind }: { x: number; y: number; turn: number; size: number; kind: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size}) translate(-112 -160)`}>
    <PrintTile><svg x={8} y={4} width={204} height={278}><Picture kind={kind} /></svg></PrintTile>
  </g>
);

export const MAHJONG = (
  <>
    <Tile x={92} y={176} turn={-15} size={0.62} kind={ONE_BAMBOO} />
    <Tile x={310} y={178} turn={14} size={0.62} kind={CAT} />
    <Tile x={200} y={152} turn={-2} size={0.8} kind={ZHONG} />
  </>
);
const CHUI_NIU = (
  <>
    <Cup x={184} y={126} scale={0.53} />
    <Die top={4} x={294} y={86} size={29} turn={[-38, -32, -22]} paint={DICE} lies />
    <Die top={5} x={216} y={236} size={32} turn={[32, -36, 6]} paint={DICE} lies />
    <Die top={1} x={316} y={204} size={31} turn={[130, -38, 10]} paint={DICE} lies />
  </>
);
/** The lowest card and the highest */
const DAI_DI = (
  <>
    <Card x={122} y={158} turn={-13} size={0.76} rank="3" suit="diamond" />
    <Card x={280} y={164} turn={10} size={0.76} rank="2" suit="spade" />
  </>
);

/** One game on a printed label. Without `open` it is not made yet: the keyboard still reaches it, so that it is read out, but pressing it does nothing. */
const Label = ({ name, chinese, art, open }: { name: string; chinese: string; art: ReactNode; open?: () => void }) => (
  <li>
    <button className={open ? 'game' : 'game soon'} aria-disabled={open ? undefined : true} onClick={open}>
      <span className="art"><svg viewBox="0 0 400 320" aria-hidden="true">{art}</svg></span>{' '}
      <span className="name">{name} <span lang="zh-Hans">{chinese}</span></span>{' '}
      {!open && <span className="stamp">Coming soon</span>}
    </button>
  </li>
);

/** Every game, before the lobby of one of them. room.ts decides who sees it. */
export const Games = ({ openMahjong }: { openMahjong: () => void }) => (
  <section className="games">
    <h1>Pick a game</h1>
    <div className="corner"><Settings /></div>
    <ul>
      <Label name="Mahjong" chinese="麻将" art={MAHJONG} open={openMahjong} />
      <Label name="Chui Niu" chinese="吹牛" art={CHUI_NIU} />
      <Label name="Dai Di" chinese="大弟" art={DAI_DI} />
    </ul>
  </section>
);
