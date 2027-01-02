import { createContext, use, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from 'react';
import {
  CAT, CENTIPEDE, DEAD_WALL, EAST, FLOWER, GREEN, RAT, RED, ROOSTER, SEASON, WHITE, kindName, winPayments,
  type HouseRules, type Kind, type Tile,
} from '@sg-table-games/mahjong';
import type { Settings } from '@sg-table-games/server/settings';
import { Icon, IconButton } from './Icon.js';
import { rowsFor } from './Rules.js';
import { SmallTile } from './Tile.js';
import './guide.css';

// ---------------------------------------------------------------- example tiles

const [SOUTH, WEST, NORTH] = [EAST + 1, EAST + 2, EAST + 3];
const circles = (...ranks: number[]): Kind[] => ranks.map((r) => r - 1);
const bamboo = (...ranks: number[]): Kind[] => ranks.map((r) => r + 8);
const characters = (...ranks: number[]): Kind[] => ranks.map((r) => r + 17);
const pong = (k: Kind): Kind[] => [k, k, k];

/** Winning hands shown in the guide. The last tile is the one won on. `test/guide.test.ts` checks each with the engine. */
export const EXAMPLES = {
  first: { tai: 3, sets: [pong(RED), circles(5, 5), circles(1, 2, 3), circles(4, 5, 6), circles(7, 8, 9)] },
  nothing: { tai: 0, sets: [circles(1, 2, 3), bamboo(4, 5, 6), characters(3, 4, 5), bamboo(9, 9), pong(characters(7)[0])] },
  pongPongHu: { tai: 2, sets: [circles(1, 1, 1), bamboo(3, 3, 3), characters(5, 5, 5), bamboo(9, 9), circles(7, 7, 7)] },
  mixedSuit: { tai: 2, sets: [pong(WEST), circles(2, 2), circles(1, 2, 3), circles(4, 5, 6), circles(7, 8, 9)] },
  smallDragons: { tai: 3, sets: [pong(RED), pong(GREEN), [WHITE, WHITE], circles(1, 2, 3), bamboo(4, 5, 6)] },
  pingHu: { tai: 4, sets: [circles(1, 2, 3), bamboo(4, 5, 6), characters(3, 4, 5), bamboo(9, 9), characters(6, 7, 8)] },
  pureSuit: { tai: 4, sets: [bamboo(1, 2, 3), bamboo(4, 5, 6), bamboo(7, 8, 9), bamboo(2, 2), bamboo(7, 7, 7)] },
  mixedTerminals: { tai: 4, sets: [circles(1, 1, 1), bamboo(9, 9, 9), pong(WEST), [NORTH, NORTH], characters(1, 1, 1)] },
  // Its fifth set can only be a suit, so it is always a mixed suit as well: 4 + 2.
  smallWinds: { tai: 6, sets: [pong(EAST), pong(SOUTH), pong(WEST), [NORTH, NORTH], circles(4, 5, 6)] },
} satisfies Record<string, { tai: number; sets: Kind[][] }>;

/** Hands always worth the table's limit, checked by the same test */
export const LIMIT_HANDS = {
  bigDragons: [pong(RED), pong(GREEN), pong(WHITE), circles(2, 2), bamboo(4, 5, 6)],
  bigWinds: [pong(EAST), pong(SOUTH), pong(WEST), pong(NORTH), circles(5, 5)],
  allHonours: [pong(EAST), pong(SOUTH), pong(RED), pong(GREEN), [WHITE, WHITE]],
  pureTerminals: [circles(1, 1, 1), circles(9, 9, 9), bamboo(1, 1, 1), bamboo(9, 9, 9), characters(1, 1)],
  pureGreen: [bamboo(2, 3, 4), bamboo(6, 6, 6), bamboo(8, 8, 8), pong(GREEN), bamboo(3, 3)],
  concealedTriplets: [circles(2, 2, 2), bamboo(5, 5, 5), characters(3, 3, 3), characters(8, 8, 8), circles(6, 6)],
  nineGates: [characters(1, 1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 9), characters(5)],
  thirteenWonders: [[...circles(1, 9), ...bamboo(1, 9), ...characters(1, 9), EAST, SOUTH, WEST, NORTH, RED, GREEN, WHITE], [EAST]],
} satisfies Record<string, Kind[][]>;

/** Sets of tiles, side by side. Every tile is a different copy, as at a real table. */
function Tiles({ sets }: { sets: Kind[][] }) {
  const used = new Map<Kind, number>();
  const tile = (k: Kind): Tile => {
    const copy = used.get(k) ?? 0;
    used.set(k, copy + 1);
    return k < FLOWER ? k * 4 + copy : k - FLOWER + FLOWER * 4;
  };
  return (
    <div className="shown">
      {sets.map((set, i) => <span key={i} className="meld">{set.map(tile).map((t) => <SmallTile key={t} tile={t} />)}</span>)}
    </div>
  );
}

/** Tiles with their names written below, for those that show no number */
const Named = ({ tiles }: { tiles: [Kind, string][] }) => (
  <ul className="labelled">
    {tiles.map(([k, chinese]) => <li key={k}><Tiles sets={[[k]]} />{kindName(k)} <Zh>{chinese}</Zh></li>)}
  </ul>
);

// ---------------------------------------------------------------- text

const Zh = ({ children }: { children: string }) => <span lang="zh-Hans">{children}</span>;

const Show = createContext<(topic: string) => void>(() => {});

/** The name of another topic, which opens it */
const To = ({ topic }: { topic: string }) => {
  const show = use(Show);
  return <button className="to" onClick={() => show(topic)}>{topic}</button>;
};

/** What this table has chosen */
const Here = ({ children }: { children: ReactNode }) => <p className="here"><b>This table:</b> {children}</p>;

const points = (n: number) => n.toLocaleString('en');
const seconds = (ms: number) => `${ms / 1000} seconds`;

type Topic = (props: { settings: Settings }) => ReactNode;

interface Combination { name: string; chinese?: string; /** Left out where the heading says it for every line */ tai?: number | string; sets: Kind[][]; note?: string }

/** One line for each combination: its name, how it looks and what it is worth */
const Combinations = ({ rows }: { rows: Combination[] }) => (
  <ul className="patterns combinations">
    {rows.map(({ name, chinese, tai, sets, note }) => (
      <li key={name}>
        <div><b>{name}</b> <small>{chinese && <Zh>{chinese}</Zh>} {note}</small></div>
        {tai !== undefined && <b className="worth">{typeof tai === 'number' ? `${tai} tai` : tai}</b>}
        <Tiles sets={sets} />
      </li>
    ))}
  </ul>
);

const CheatSheet: Topic = ({ settings: { rules } }) => (
  <>
    <p className="beginner">A hand is four sets and a pair. Add up its tai. If you are new, start with <To topic="Goal" />.</p>
    <Here>you need at least {rules.minTai} tai to hu, and {rules.taiLimit} is the maximum.</Here>
    <Combinations rows={[
      { name: 'Pong pong hu', chinese: '碰碰胡', tai: 2, sets: EXAMPLES.pongPongHu.sets, note: 'All pongs or gangs' },
      { name: 'Mixed suit', chinese: '混一色', tai: 2, sets: EXAMPLES.mixedSuit.sets, note: 'One suit and honours' },
      { name: 'Small three dragons', chinese: '小三元', tai: 3, sets: EXAMPLES.smallDragons.sets },
      { name: 'Ping hu', chinese: '平胡', tai: 4, sets: EXAMPLES.pingHu.sets, note: 'All chi. Rules in Tai' },
      { name: 'Chou ping hu', chinese: '臭平胡', tai: 1, sets: [...EXAMPLES.pingHu.sets, [FLOWER]], note: 'With any bonus tile' },
      { name: 'Pure suit', chinese: '清一色', tai: 4, sets: EXAMPLES.pureSuit.sets, note: 'One suit only' },
      { name: 'Mixed terminals', chinese: '混么九', tai: 4, sets: EXAMPLES.mixedTerminals.sets, note: 'Pongs of 1s, 9s, honours' },
      { name: 'Small four winds', chinese: '小四喜', tai: EXAMPLES.smallWinds.tai, sets: EXAMPLES.smallWinds.sets, note: '4, plus 2 for mixed suit' },
    ]} />
    <p>Honours are the winds and dragons.</p>
    <h4>Extra tai for any hand</h4>
    <Combinations rows={[
      { name: 'Dragon pong', tai: '1 each', sets: [pong(RED), pong(GREEN), pong(WHITE)] },
      { name: 'Wind pong', tai: '1 each', sets: [pong(EAST)], note: 'Your own wind or the round wind. 2 if both' },
      { name: 'Animals', tai: '1 each', sets: [[CAT, RAT, ROOSTER, CENTIPEDE]], note: '1 more for all four' },
      { name: 'Own flower', tai: '1 each', sets: [[FLOWER, SEASON]], note: '1 East, 2 South, 3 West, 4 North' },
    ]} />
    {rules.concealedHandTai > 0 && <p>Men qing <Zh>门清</Zh>, with no chi, pong or open gang: {rules.concealedHandTai} tai.</p>}
    <h4>Always the maximum, {rules.taiLimit} tai</h4>
    <Combinations rows={[
      { name: 'Big three dragons', chinese: '大三元', sets: LIMIT_HANDS.bigDragons },
      { name: 'Big four winds', chinese: '大四喜', sets: LIMIT_HANDS.bigWinds },
      { name: 'All honours', chinese: '字一色', sets: LIMIT_HANDS.allHonours, note: 'Only winds and dragons' },
      { name: 'Pure terminals', chinese: '清么九', sets: LIMIT_HANDS.pureTerminals, note: 'Only 1s and 9s' },
      { name: 'Pure green', chinese: '绿一色', sets: LIMIT_HANDS.pureGreen },
      { name: 'Four concealed triplets', chinese: '四暗刻', sets: LIMIT_HANDS.concealedTriplets, note: 'Zimo, or hu on the pair' },
      { name: 'Nine gates', chinese: '九莲宝灯', sets: LIMIT_HANDS.nineGates, note: 'Plus any tile of the suit' },
      { name: 'Thirteen Wonders', chinese: '十三幺', sets: LIMIT_HANDS.thirteenWonders, note: 'Plus a second of any' },
      { name: 'Eight flowers', sets: [[0, 1, 2, 3].map((n) => FLOWER + n), [0, 1, 2, 3].map((n) => SEASON + n)], note: 'Whatever is in your hand' },
    ]} />
    <p>See <To topic="Tai" /> for the full rules and the extra tai for how you win.</p>
  </>
);

const Goal: Topic = ({ settings: { rules } }) => (
  <>
    <p>Finish a hand before anyone else. A hand is <b>four sets and a pair</b>, 14 tiles in all. Winning is called <b>hu</b> <Zh>胡</Zh>.</p>
    <p><b>Tai</b> <Zh>台</Zh> are what a hand scores. You need a minimum number to win.</p>
    <Here>a hand needs at least {rules.minTai} tai.</Here>
    <dl className="terms">
      <div><dt>Chi <Zh>吃</Zh></dt><dd>Three in a row of one suit <Tiles sets={[bamboo(3, 4, 5)]} /></dd></div>
      <div><dt>Pong <Zh>碰</Zh></dt><dd>Three the same <Tiles sets={[characters(6, 6, 6)]} /></dd></div>
      <div><dt>Gang <Zh>杠</Zh></dt><dd>Four the same. It counts as one set, and you draw an extra tile <Tiles sets={[circles(8, 8, 8, 8)]} /></dd></div>
      <div><dt>Pair</dt><dd>Two the same <Tiles sets={[[SOUTH, SOUTH]]} /></dd></div>
    </dl>
    <h4>A winning hand</h4>
    <Tiles sets={EXAMPLES.first.sets} />
    <p>{EXAMPLES.first.tai} tai: 1 for the pong of Hong Zhong and 2 for using only one suit with winds or dragons.</p>
    <h4>Complete, but not enough</h4>
    <Tiles sets={EXAMPLES.nothing.sets} />
    <p>This is four sets and a pair, but nothing in it scores{rules.concealedHandTai ? ' if you took a tile for one of its sets' : ''}. You cannot hu with 0 tai.</p>
    <p>Thirteen Wonders and eight flowers win without four sets and a pair. See <To topic="Tai" /> for both.</p>
  </>
);

const TilesTopic: Topic = () => (
  <>
    <p>There are 148 tiles. You build your hand from the suits, winds and dragons. There are four of each of those tiles.</p>
    <h4>Suits, 1 to 9</h4>
    <dl className="terms">
      <div><dt>Circles <Zh>筒</Zh></dt><dd><Tiles sets={[circles(1, 2, 3, 4, 5, 6, 7, 8, 9)]} /></dd></div>
      <div><dt>Bamboo <Zh>索</Zh></dt><dd><Tiles sets={[bamboo(1, 2, 3, 4, 5, 6, 7, 8, 9)]} /></dd></div>
      <div><dt>Characters <Zh>万</Zh></dt><dd><Tiles sets={[characters(1, 2, 3, 4, 5, 6, 7, 8, 9)]} /></dd></div>
    </dl>
    <h4>Winds and dragons</h4>
    <p>These have no order, so they make pongs, gangs and pairs but never a chi.</p>
    <Named tiles={[[EAST, '东'], [SOUTH, '南'], [WEST, '西'], [NORTH, '北'], [RED, '红中'], [GREEN, '发财'], [WHITE, '白板']]} />
    <h4>Bonus tiles</h4>
    <p>There is one of each. They never stay in your hand. The game puts them aside for you and draws another tile. They can add tai, and some earn points at once.</p>
    <dl className="terms">
      <div><dt>Flowers <Zh>花</Zh></dt><dd><Tiles sets={[[0, 1, 2, 3].map((n) => FLOWER + n)]} /></dd></div>
      <div><dt>Seasons <Zh>季</Zh></dt><dd><Tiles sets={[[0, 1, 2, 3].map((n) => SEASON + n)]} /></dd></div>
    </dl>
    <p>A flower or season is yours when its number matches your own wind: 1 East, 2 South, 3 West, 4 North. The letter on your picture is your wind.</p>
    <Named tiles={[[CAT, '猫'], [RAT, '老鼠'], [ROOSTER, '公鸡'], [CENTIPEDE, '蜈蚣']]} />
    <p>An animal adds 1 tai for any player.</p>
  </>
);

const Turns: Topic = ({ settings: { rules } }) => (
  <>
    <h4>Starting</h4>
    <p>Two dice pick the first dealer. Add them up and count round the table in playing order. The dealer <Zh>庄</Zh> is East and starts with 14 tiles. Everyone else gets 13.</p>
    <h4>Your turn</h4>
    <ol>
      <li><b>Draw</b> a tile. The game does this for you.</li>
      <li><b>Hu</b> if your hand is complete, or <b>gang</b> if you hold four the same or the fourth tile of a pong you have shown.</li>
      <li><b>Discard</b> one tile. Then the player on your right goes.</li>
    </ol>
    <h4>Taking a discard</h4>
    <p>When somebody discards, you may take that tile instead of drawing. If a few players want it, the highest in this list gets it.</p>
    <table>
      <thead><tr><th scope="col">Take it for</th><th scope="col">Who can</th></tr></thead>
      <tbody>
        <tr><th scope="row">1. Hu <Zh>胡</Zh></th><td>Anyone who completes a hand of at least {rules.minTai} tai with it</td></tr>
        <tr><th scope="row">2. Pong <Zh>碰</Zh> or gang <Zh>杠</Zh></th><td>Anyone holding two of it for a pong, or three for a gang</td></tr>
        <tr><th scope="row">3. Chi <Zh>吃</Zh></th><td>Only the next player, so you can chi only from the player on your left</td></tr>
      </tbody>
    </table>
    <p>If two players call hu, the one whose turn would come first wins. Only one player wins a hand.</p>
    <p>Everyone sees a set you make this way, and you cannot change it. You then discard, and play goes on from you, so players in between miss a turn. After a gang you draw a tile before you discard.</p>
    <h4>Easy to miss</h4>
    <ul>
      <li>If you discard a tile or pass on it, you cannot hu, pong or gang on the same tile again until after your next turn. You can still win by drawing it yourself.</li>
      <li>When you add the fourth tile to a pong you have shown, others can hu on that tile. This is qiang gang <Zh>抢杠</Zh>. Four tiles from your own hand make a concealed gang, and only Thirteen Wonders can hu on that.</li>
      <li>Straight after a chi or pong you must discard. You cannot gang from your hand.</li>
    </ul>
    <h4>The end of a hand</h4>
    <p>A hand ends when somebody wins. It is a draw if nobody has won when {DEAD_WALL} tiles are left. Whoever draws the last tile can hu with it but does not discard.</p>
    <p>The dealer stays after winning or after a draw. Otherwise the deal passes to the right. Once all four players have lost the deal, the next wind's round starts.</p>
    <Here>the game ends after {rules.winds === 1 ? 'the East round' : `${rules.winds} rounds, one for each wind`}. After that you can continue with the next wind and keep your points, or play again from the start.</Here>
  </>
);

interface Pattern { name: ReactNode; tai: ReactNode; note: ReactNode; sets?: Kind[][] }

const Patterns = ({ rows }: { rows: Pattern[] }) => (
  <ul className="patterns">
    {rows.map(({ name, tai, note, sets }, i) => (
      <li key={i}>
        <b>{name}</b> <b className="worth">{tai}</b>
        <p>{note}</p>
        {sets && <Tiles sets={sets} />}
      </li>
    ))}
  </ul>
);

const Tai: Topic = ({ settings: { rules } }) => (
  <>
    <p>Add up the tai for everything below that your hand has. To see them as tiles, open the <To topic="Cheat sheet" />.</p>
    <Here>you need at least {rules.minTai} tai to hu, and {rules.taiLimit} is the maximum.</Here>
    <h4>From single sets and bonus tiles</h4>
    <Patterns rows={[
      { name: 'Dragon', tai: '1 each', note: 'A pong or gang of Hong Zhong, Fa Cai or Bai Ban.' },
      { name: 'Own wind', tai: '1', note: 'A pong or gang of your own wind.' },
      { name: 'Round wind', tai: '1', note: 'The first round is East, so a pong or gang of East scores for everyone. The next round is South, then West and North. If the round wind is also your own wind, the pong is worth 2. Menu shows the round.' },
      { name: 'Animal', tai: '1 each', note: 'And 1 more for having all four.' },
      { name: 'Own flower', tai: '1 each', note: 'A flower or season with the number of your own wind.' },
      { name: 'All four flowers, or all four seasons', tai: '1 extra', note: 'On top of your own flower.' },
    ]} />
    <h4>From the whole hand</h4>
    <Patterns rows={[
      { name: <>Ping hu <Zh>平胡</Zh></>, tai: '4', sets: EXAMPLES.pingHu.sets,
        note: 'Four chi and no bonus tiles at all. The winning tile must finish a chi that could be finished at either end. Here 6 and 7 waited for a 5 or an 8. The pair cannot be a dragon, your own wind or the round wind.' },
      { name: <>Chou ping hu <Zh>臭平胡</Zh></>, tai: '1', note: 'A ping hu with any bonus tile, even one that adds no tai.' },
      { name: <>Pong pong hu <Zh>碰碰胡</Zh></>, tai: '2', note: 'Every set is a pong or gang.' },
      { name: <>Mixed suit <Zh>混一色</Zh></>, tai: '2', note: 'One suit, with winds or dragons.' },
      { name: <>Pure suit <Zh>清一色</Zh></>, tai: '4', note: 'One suit and nothing else.' },
      { name: <>Small three dragons <Zh>小三元</Zh></>, tai: '3 in total', note: 'Pongs of two dragons and a pair of the third. The 3 tai include the two pongs.' },
      { name: <>Mixed terminals <Zh>混么九</Zh></>, tai: '4 in total', note: 'All pongs, using only 1s, 9s, winds and dragons. The 4 tai include pong pong hu.' },
      { name: <>Small four winds <Zh>小四喜</Zh></>, tai: '4 in total', note: 'Pongs of three winds and a pair of the fourth. The 4 tai include the wind pongs. The other set makes it a mixed suit too, for 2 more.' },
      { name: <>Men qing <Zh>门清</Zh></>, tai: rules.concealedHandTai ? String(rules.concealedHandTai) : 'Off', note: 'No chi, pong or open gang. You may have concealed gangs, and you may win on a discard. This is a house rule.' },
    ]} />
    <h4>From how you win</h4>
    <Patterns rows={[
      { name: 'Hu after a flower or gang', tai: '1', note: 'You win on the extra tile you draw after a gang or a bonus tile.' },
      { name: <>Hu on the last tile <Zh>海底捞月</Zh></>, tai: '1', note: 'You draw the last tile of the hand and win with it.' },
      { name: <>Qiang gang <Zh>抢杠</Zh></>, tai: '1', note: 'You win on the tile somebody was adding to a pong.' },
    ]} />
    <p>Zimo <Zh>自摸</Zh> is winning on a tile you drew. It adds no tai, but all three others pay.</p>
    <h4>Always the maximum</h4>
    <p>Each of these is worth this table's maximum of {rules.taiLimit} tai, whatever else is in the hand.</p>
    <Patterns rows={[
      { name: <>Big three dragons <Zh>大三元</Zh></>, tai: rules.taiLimit, note: 'Pongs of all three dragons.' },
      { name: <>Big four winds <Zh>大四喜</Zh></>, tai: rules.taiLimit, note: 'Pongs of all four winds.' },
      { name: <>All honours <Zh>字一色</Zh></>, tai: rules.taiLimit, note: 'Only winds and dragons.' },
      { name: <>Pure terminals <Zh>清么九</Zh></>, tai: rules.taiLimit, note: 'Only 1s and 9s.' },
      { name: <>Pure green <Zh>绿一色</Zh></>, tai: rules.taiLimit, note: 'Only 2, 3, 4, 6 and 8 bamboo and Fa Cai.' },
      { name: <>Four concealed triplets <Zh>四暗刻</Zh></>, tai: rules.taiLimit, note: 'Four pongs or gangs, all from your own draws. You must win by zimo, or on the pair.' },
      { name: <>Nine gates <Zh>九莲宝灯</Zh></>, tai: rules.taiLimit, note: '1112345678999 of one suit and one more tile of it, with no chi, pong or gang.' },
      { name: <>Thirteen Wonders <Zh>十三幺</Zh></>, tai: rules.taiLimit, note: 'One of every 1, 9, wind and dragon, and a second of any of them.' },
      { name: 'Eight flowers', tai: rules.taiLimit, note: 'All the flowers and seasons. You win at once, whatever is in your hand, and everyone pays as for a zimo.' },
      { name: <>Heavenly hand <Zh>天胡</Zh></>, tai: rules.taiLimit, note: 'You are the dealer and your first 14 tiles are a complete hand.' },
      { name: <>Earthly hand <Zh>地胡</Zh></>, tai: rules.taiLimit, note: 'You win on the first tile the dealer discards.' },
    ]} />
  </>
);

/** What each losing player pays, worked out by the engine so that it always matches the result screen */
function Payments({ rules }: { rules: HouseRules }) {
  const rows = Array.from({ length: rules.taiLimit - rules.minTai + 1 }, (_, i) => rules.minTai + i);
  return (
    <table className="numbers">
      <thead>
        <tr>
          <th scope="col">Tai</th><th scope="col">Shooter pays</th>
          {!rules.shooterPaysAll && <th scope="col">The other two pay</th>}
          <th scope="col">Zimo, all three pay</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((tai) => {
          const [, shooter, other] = winPayments(0, 1, tai, rules.shooterPaysAll);
          const [, zimo] = winPayments(0, null, tai, rules.shooterPaysAll);
          return (
            <tr key={tai}>
              <th scope="row">{tai}</th><td>{points(-shooter)}</td>
              {!rules.shooterPaysAll && <td>{points(-other)} each</td>}
              <td>{points(-zimo)} each</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

const Paying: Topic = ({ settings: { rules } }) => (
  <>
    <p>Each extra tai doubles what a win pays. You play for points only, not money.</p>
    <ul>
      <li><b>Zimo</b> <Zh>自摸</Zh>: the winner drew the tile, so all three others pay.</li>
      <li><b>Shooter</b> <Zh>放炮</Zh>: the player who discarded the winning tile. In a qiang gang, the player making the gang is the shooter.</li>
    </ul>
    <Here>
      shooter pays all is {rules.shooterPaysAll ? 'on, so on a discard the shooter pays for everyone and the other two pay nothing' : 'off, so on a discard all three pay, and the shooter pays twice what each of the other two pays'}. The winner gets the same total either way.
    </Here>
    <Payments rules={rules} />
    <h4>Instant payouts</h4>
    {rules.instantPayouts
      ? <Here>instant payouts are on. All three others pay you at once, even if you do not win the hand.</Here>
      : <Here>instant payouts are off, so nobody pays for these. Where they are on, all three others pay at once.</Here>}
    <table className="numbers">
      <thead><tr><th scope="col">You get</th><th scope="col">Each player pays</th></tr></thead>
      <tbody>
        <tr><th scope="row">Cat and rat, or rooster and centipede</th><td>20, or 40 if you were dealt both</td></tr>
        <tr><th scope="row">Both your own flowers</th><td>20, or 40 if you were dealt both</td></tr>
        <tr><th scope="row">All four animals</th><td>40 more, on top of the two pairs</td></tr>
        <tr><th scope="row">All four flowers, or all four seasons</th><td>40</td></tr>
        <tr><th scope="row">Gang that others can see</th><td>20</td></tr>
        <tr><th scope="row">Concealed gang</th><td>40</td></tr>
      </tbody>
    </table>
    <p>Nobody pays for a gang that somebody hu on.</p>
  </>
);

/** Keyed by setting, so that a new house rule cannot be added without explaining it */
const MEANINGS: Record<ReturnType<typeof rowsFor>[number]['key'], string> = {
  minTai: 'The least a hand must be worth before you can hu. A higher minimum makes winning harder.',
  taiLimit: 'The most a hand can count for. Each extra tai here doubles the biggest win.',
  shooterPaysAll: 'On: whoever discards the winning tile pays for all three losers. Off: all three pay, and the shooter pays twice what each of the other two pays.',
  instantPayouts: 'On: players pay for gangs, animal pairs and sets of flowers as soon as they appear. Off: only winning a hand earns points.',
  concealedHandTai: 'Extra tai for winning with no chi, pong or open gang.',
  winds: 'One wind ends when all four players have lost the deal once. A game of four winds does that four times. When it ends you can continue for one more wind at a time.',
  startingPoints: 'What everyone begins with. You keep playing if you drop below zero.',
  turn: 'How long you have to discard. If it runs out, the tile you just drew is discarded for you.',
  claim: 'How long you have to take a discard. If it runs out, you pass.',
  bots: 'How well bots play in empty seats. Easy ones make many mistakes and often forget they need tai. Normal ones slip up now and then. Hard ones try not to throw what you need. If you lose your connection, a careful bot plays for you.',
};

const HouseRulesTopic: Topic = ({ settings }) => (
  <>
    <p>The host picks these in the lobby. They lock when the game starts.</p>
    <dl className="meanings">
      {rowsFor(settings).map(({ key, name, value, label }) => (
        <div key={key}>
          <dt>{name} <b>{(label as (v: unknown) => string)(value)}</b></dt>
          <dd>{MEANINGS[key]}</dd>
        </div>
      ))}
    </dl>
  </>
);

const Controls: Topic = ({ settings }) => (
  <>
    <h4>Tapping or clicking</h4>
    <ul>
      <li><b>Discard:</b> tap a tile to lift it, then tap it again. A double-click does the same. You can lift one before your turn, then tap it once when your turn comes.</li>
      <li><b>Chi, pong, gang, hu:</b> the buttons above your hand show every set you could make. The tile you would take has a red outline. Hu shows how many tai you would win with.</li>
      <li><b>Tile names:</b> tap a tile on the table to see its name.</li>
      <li><b>Bonus tiles:</b> everyone's lie face up beside them. Yours are above your hand.</li>
      <li><b>Points:</b> everyone's are under their name.</li>
      <li><b>Menu:</b> everyone's points, the house rules, this guide, settings for music and sound, and the way out. If you leave, a bot takes your seat.</li>
    </ul>
    <h4>Keyboard</h4>
    <table className="keys">
      <tbody>
        <tr><th scope="row"><kbd>Tab</kbd> or <kbd>Shift</kbd> + <kbd>Tab</kbd></th><td>Move between your tiles and the buttons</td></tr>
        <tr><th scope="row"><kbd>Enter</kbd> or <kbd>Space</kbd></th><td>Press a button. On a tile, once to lift it and again to discard it</td></tr>
        <tr><th scope="row"><kbd>Esc</kbd></th><td>Close the menu or this guide</td></tr>
        <tr><th scope="row"><kbd>↑</kbd> <kbd>↓</kbd></th><td>Change topic in this guide, or scroll once you <kbd>Tab</kbd> into the text</td></tr>
      </tbody>
    </table>
    <h4>Time</h4>
    <p>A pale green ring marks whose turn it is. Red marks the tile you can take and the main buttons. The calendar in the middle counts down your seconds.</p>
    <Here>
      {settings.turn === null ? 'there is no limit on a turn' : `you have ${seconds(settings.turn)} for a turn`}, and {seconds(settings.claim)} to take a tile.
    </Here>
    <p>The game goes on while you read this. If you lose your connection, a bot plays for you after 30 seconds until you come back. If you close the game, you give up your seat.</p>
  </>
);

export const TOPICS: { name: string; Body: Topic }[] = [
  { name: 'Cheat sheet', Body: CheatSheet },
  { name: 'Goal', Body: Goal },
  { name: 'Tiles', Body: TilesTopic },
  { name: 'Turns', Body: Turns },
  { name: 'Tai', Body: Tai },
  { name: 'Paying', Body: Paying },
  { name: 'House rules', Body: HouseRulesTopic },
  { name: 'Controls', Body: Controls },
];

// ---------------------------------------------------------------- the guide

/** Where the reader was, so that looking something up again during a hand starts there. Nothing until the guide is first opened. */
let last: { topic: number; scrolled: number } | null = null;
/** New players start with what the game is about, and everyone else with the cheat sheet. */
const firstTopic = () => (seen ? 0 : TOPICS.findIndex((t) => t.name === 'Goal'));

interface Props {
  settings: Settings;
  /** During a game: what is happening at the table, kept in sight above the text in place of the title */
  now?: ReactNode;
  /** It is time for the reader to do something */
  yours?: boolean;
  close: () => void;
}

/** How to play, for reading at any time. It never stops the game. */
export function Guide({ settings, now, yours = false, close }: Props) {
  const [topic, setTopic] = useState(() => last?.topic ?? firstTopic());
  const id = useId();
  const tabs = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const { name, Body } = TOPICS[topic];
  const next = TOPICS[topic + 1];

  useEffect(markGuideSeen, []);
  useLayoutEffect(() => {
    last ??= { topic, scrolled: 0 };
    page.current!.scrollTop = last.scrolled;
  }, []);
  // The button that opened this has gone, so the keyboard starts here.
  useEffect(() => tabs.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus(), []);

  const show = (i: number) => {
    last = { topic: i, scrolled: 0 };
    setTopic(i);
    page.current?.scrollTo(0, 0);
  };
  /** From a button in the text. That button goes with its page, so the keyboard moves to the new one. */
  const open = (to: string) => {
    show(TOPICS.findIndex((t) => t.name === to));
    page.current?.focus();
  };

  const onTabKey = (e: KeyboardEvent) => {
    const last = TOPICS.length - 1;
    const to = {
      ArrowDown: topic === last ? 0 : topic + 1, ArrowRight: topic === last ? 0 : topic + 1,
      ArrowUp: topic === 0 ? last : topic - 1, ArrowLeft: topic === 0 ? last : topic - 1, Home: 0, End: last,
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    show(to);
    (tabs.current?.children[to] as HTMLElement).focus();
  };

  return (
    <section
      className="guide"
      aria-label="How to play"
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}
    >
      <div className="bar">
        {now ? <div className={yours ? 'now yours' : 'now'}>{now}</div> : <h3>{name}</h3>}
        <IconButton icon="close" label="Close" onClick={close} />
      </div>
      <div className="topics" role="tablist" aria-label="Topics" aria-orientation="vertical" ref={tabs} onKeyDown={onTabKey}>
        {TOPICS.map((t, i) => (
          <button key={t.name} id={`${id}${i}`} role="tab" aria-selected={i === topic} aria-controls={`${id}page`} tabIndex={i === topic ? 0 : -1} onClick={() => show(i)}>
            {t.name}
          </button>
        ))}
      </div>
      <div className="page" id={`${id}page`} role="tabpanel" aria-labelledby={`${id}${topic}`} tabIndex={0} ref={page} onScroll={(e) => { if (last) last.scrolled = e.currentTarget.scrollTop; }}>
        <Show value={open}><Body settings={settings} /></Show>
        {next && <button className="next" onClick={() => open(next.name)}>Next: {next.name}</button>}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- the pointer for new players

const KEY = 'guide';
let seen = read();

/** Storage can be blocked inside Discord. The pointer then returns the next time the game is opened. */
function read(): boolean {
  try { return localStorage.getItem(KEY) === 'seen'; } catch { return false; }
}

/** Call once this player has opened the guide or played a hand. */
export function markGuideSeen() {
  if (seen) return;
  seen = true;
  try { localStorage.setItem(KEY, 'seen'); } catch { /* see read() */ }
}

/** The lobby's button for the guide, with a pointer to it for anyone who has not played here before */
export function GuideButton({ ref, onClick }: { ref?: Ref<HTMLButtonElement>; onClick: () => void }) {
  const id = useId();
  return (
    <span className="guide-button">
      <button ref={ref} className="icon" aria-label="How to play" title="How to play" aria-describedby={seen ? undefined : id} onClick={onClick}>
        <Icon icon="help" />
      </button>
      {!seen && <span className="pointer" id={id}>New to mahjong? Start here</span>}
    </span>
  );
}
