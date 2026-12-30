import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import {
  CAT, CENTIPEDE, DEAD_WALL, EAST, FLOWER, GREEN, RAT, RED, ROOSTER, SEASON, WHITE, kindName, winPayments,
  type HouseRules, type Kind, type Tile,
} from '@sg-table-games/mahjong';
import type { Settings } from '@sg-table-games/server/settings';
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
} satisfies Record<string, { tai: number; sets: Kind[][] }>;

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
  <ul className="named">
    {tiles.map(([k, chinese]) => <li key={k}><Tiles sets={[[k]]} />{kindName(k)} <Zh>{chinese}</Zh></li>)}
  </ul>
);

// ---------------------------------------------------------------- text

const Zh = ({ children }: { children: string }) => <span lang="zh-Hans">{children}</span>;

/** What this table has chosen */
const Here = ({ children }: { children: ReactNode }) => <p className="here"><b>This table:</b> {children}</p>;

const points = (n: number) => n.toLocaleString('en');
const seconds = (ms: number) => `${ms / 1000} seconds`;

type Topic = (props: { settings: Settings }) => ReactNode;

const Goal: Topic = ({ settings: { rules } }) => (
  <>
    <p>Be the first to finish a hand of <b>four sets and a pair</b>, 14 tiles in all, that is worth enough <b>tai</b> <Zh>台</Zh>. Winning is called <b>hu</b> <Zh>胡</Zh>.</p>
    <Here>a hand needs at least {rules.minTai} tai.</Here>
    <dl className="terms">
      <div><dt>Chi <Zh>吃</Zh></dt><dd>Three in a row of one suit <Tiles sets={[bamboo(3, 4, 5)]} /></dd></div>
      <div><dt>Pong <Zh>碰</Zh></dt><dd>Three the same <Tiles sets={[characters(6, 6, 6)]} /></dd></div>
      <div><dt>Gang <Zh>杠</Zh></dt><dd>Four the same. It counts as one set, and you draw an extra tile for it <Tiles sets={[circles(8, 8, 8, 8)]} /></dd></div>
      <div><dt>Pair</dt><dd>Two the same <Tiles sets={[[SOUTH, SOUTH]]} /></dd></div>
    </dl>
    <h4>A winning hand</h4>
    <Tiles sets={EXAMPLES.first.sets} />
    <p>{EXAMPLES.first.tai} tai: 1 for the pong of Hong Zhong and 2 for using only one suit with winds or dragons.</p>
    <h4>Complete, but not enough</h4>
    <Tiles sets={EXAMPLES.nothing.sets} />
    <p>Four sets and a pair, but nothing in it scores{rules.concealedHandTai ? ' if one of its sets was claimed' : ''}. At 0 tai you cannot hu, so plan where your tai will come from.</p>
    <p>Two hands break the four sets and a pair rule: Thirteen Wonders and eight flowers. Both are under Tai.</p>
  </>
);

const TilesTopic: Topic = () => (
  <>
    <p>There are 148 tiles. You build your hand from the suits, winds and dragons, and there are four of each of those.</p>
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
    <p>There is one of each. They never go in your hand: the game puts them aside for you and draws another tile. They can add tai and earn points at once.</p>
    <dl className="terms">
      <div><dt>Flowers <Zh>花</Zh></dt><dd><Tiles sets={[[0, 1, 2, 3].map((n) => FLOWER + n)]} /></dd></div>
      <div><dt>Seasons <Zh>季</Zh></dt><dd><Tiles sets={[[0, 1, 2, 3].map((n) => SEASON + n)]} /></dd></div>
    </dl>
    <p>A flower or season is yours when its number matches your seat wind: 1 East, 2 South, 3 West, 4 North. The letter on your picture is your seat wind.</p>
    <Named tiles={[[CAT, '猫'], [RAT, '老鼠'], [ROOSTER, '公鸡'], [CENTIPEDE, '蜈蚣']]} />
    <p>Animals are good for anyone.</p>
  </>
);

const Turns: Topic = ({ settings: { rules } }) => (
  <>
    <h4>Starting</h4>
    <p>Two dice pick the first dealer: add them up and count round the table in playing order. The dealer <Zh>庄</Zh> is East and starts with 14 tiles. Everyone else gets 13.</p>
    <h4>Your turn</h4>
    <ol>
      <li><b>Draw</b> a tile. The game does this for you.</li>
      <li><b>Hu</b> if your hand is complete, or <b>gang</b> if you hold four the same or the fourth tile of a pong you have shown.</li>
      <li><b>Discard</b> one tile. Then the player on your right goes.</li>
    </ol>
    <h4>Claiming a discard</h4>
    <p>When somebody discards, you may take that tile instead of drawing. The strongest claim gets it:</p>
    <table>
      <thead><tr><th scope="col">Claim</th><th scope="col">Who can</th></tr></thead>
      <tbody>
        <tr><th scope="row">1. Hu <Zh>胡</Zh></th><td>Anyone it gives a complete hand of at least {rules.minTai} tai</td></tr>
        <tr><th scope="row">2. Pong <Zh>碰</Zh> or gang <Zh>杠</Zh></th><td>Anyone holding two of it for a pong, or three for a gang</td></tr>
        <tr><th scope="row">3. Chi <Zh>吃</Zh></th><td>Only the next player, so you can chi only from the player on your left</td></tr>
      </tbody>
    </table>
    <p>If two players call hu, the one whose turn would come first wins. Only one player wins a hand.</p>
    <p>A claimed set is shown to everyone and cannot be changed. You then discard, and play goes on from you, so players in between miss a turn. After a gang you draw a tile first.</p>
    <h4>Easy to miss</h4>
    <ul>
      <li>If you discard a tile or pass on it, you cannot hu, pong or gang on the same tile again until after your next turn. You can still win by drawing it yourself.</li>
      <li>When you add the fourth tile to a pong you have shown, others can hu on that tile. This is robbing a gang <Zh>抢杠</Zh>. Four tiles from your own hand are a concealed gang, which only Thirteen Wonders can rob.</li>
      <li>You cannot gang from your hand straight after a chi or pong. You have to discard.</li>
    </ul>
    <h4>The end of a hand</h4>
    <p>A hand ends when somebody wins. It is a draw if nobody has won when {DEAD_WALL} tiles are left. Whoever draws the last playable tile can win with it but does not discard.</p>
    <p>The dealer stays after winning or after a draw. Otherwise the deal passes to the right. Once all four players have lost the deal, the round moves to the next wind.</p>
    <Here>the game ends after {rules.winds === 1 ? 'the East round' : `${rules.winds} rounds, one for each wind`}.</Here>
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
    <p>Add up everything your hand has.</p>
    <Here>you need at least {rules.minTai} tai to hu, and anything over {rules.taiLimit} counts as {rules.taiLimit}.</Here>
    <h4>From single sets and bonus tiles</h4>
    <Patterns rows={[
      { name: 'Dragon', tai: '1 each', note: 'A pong or gang of Hong Zhong, Fa Cai or Bai Ban.' },
      { name: 'Seat wind', tai: '1', note: 'A pong or gang of your own wind.' },
      { name: 'Prevailing wind', tai: '1', note: 'A pong or gang of the round’s wind, so it is 2 if that is also yours. Menu shows the round.' },
      { name: 'Animal', tai: '1 each', note: 'And 1 more for having all four.' },
      { name: 'Seat flower or season', tai: '1 each', note: 'Only those matching your seat wind.' },
      { name: 'All four flowers, or all four seasons', tai: '1 extra', note: 'On top of the one that matches your seat.' },
    ]} />
    <h4>From the whole hand</h4>
    <Patterns rows={[
      { name: <>Ping hu <Zh>平胡</Zh></>, tai: '4', sets: EXAMPLES.pingHu.sets,
        note: 'Four chi and no bonus tiles at all. You must win on either end of a chi with two open ends: here 6 and 7 waited for a 5 or an 8. The pair cannot be a dragon, your seat wind or the prevailing wind.' },
      { name: <>Chou ping hu <Zh>臭平胡</Zh></>, tai: '1', note: 'A ping hu with any bonus tile, even one that adds no tai.' },
      { name: <>Pong pong hu <Zh>碰碰胡</Zh></>, tai: '2', note: 'Every set is a pong or gang.', sets: EXAMPLES.pongPongHu.sets },
      { name: <>Mixed suit <Zh>混一色</Zh></>, tai: '2', note: 'One suit, with winds or dragons.', sets: EXAMPLES.mixedSuit.sets },
      { name: <>Pure suit <Zh>清一色</Zh></>, tai: '4', note: 'One suit and nothing else.', sets: EXAMPLES.pureSuit.sets },
      { name: <>Small three dragons <Zh>小三元</Zh></>, tai: '3 in total', note: 'Pongs of two dragons and a pair of the third. The two pongs are included.', sets: EXAMPLES.smallDragons.sets },
      { name: <>Mixed terminals <Zh>混么九</Zh></>, tai: '4 in total', note: 'All pongs, using only 1s, 9s, winds and dragons. Pong pong hu is included.', sets: EXAMPLES.mixedTerminals.sets },
      { name: <>Small four winds <Zh>小四喜</Zh></>, tai: '4 in total', note: 'Pongs of three winds and a pair of the fourth. The wind pongs are included.' },
      { name: <>Men qing <Zh>门清</Zh></>, tai: rules.concealedHandTai ? String(rules.concealedHandTai) : 'Off', note: 'No claimed sets. Concealed gangs are allowed, and so is winning on a discard. This is a house rule.' },
    ]} />
    <h4>From how you win</h4>
    <Patterns rows={[
      { name: 'Replacement tile', tai: '1', note: 'You win on the tile drawn after a gang or a bonus tile.' },
      { name: <>Last tile <Zh>海底捞月</Zh></>, tai: '1', note: 'You draw the last playable tile and win with it.' },
      { name: <>Robbing a gang <Zh>抢杠</Zh></>, tai: '1', note: 'You win on the tile somebody was adding to a pong.' },
    ]} />
    <p>Zimo <Zh>自摸</Zh>, winning on a tile you drew, adds no tai. It pays more because everyone pays.</p>
    <h4>Limit hands</h4>
    <p>These are always worth this table’s limit, {rules.taiLimit} tai, whatever else is in them.</p>
    <Patterns rows={[
      { name: <>Big three dragons <Zh>大三元</Zh></>, tai: rules.taiLimit, note: 'Pongs of all three dragons.' },
      { name: <>Big four winds <Zh>大四喜</Zh></>, tai: rules.taiLimit, note: 'Pongs of all four winds.' },
      { name: <>All honours <Zh>字一色</Zh></>, tai: rules.taiLimit, note: 'Only winds and dragons.' },
      { name: <>Pure terminals <Zh>清么九</Zh></>, tai: rules.taiLimit, note: 'Only 1s and 9s.' },
      { name: <>Pure green <Zh>绿一色</Zh></>, tai: rules.taiLimit, note: 'Only 2, 3, 4, 6 and 8 bamboo and Fa Cai.' },
      { name: <>Four concealed triplets <Zh>四暗刻</Zh></>, tai: rules.taiLimit, note: 'Four pongs or gangs with none claimed. You must win by zimo, or on the pair.' },
      { name: <>Nine gates <Zh>九莲宝灯</Zh></>, tai: rules.taiLimit, note: '1112345678999 of one suit and one more tile of it, with no claimed sets or gangs.' },
      { name: <>Thirteen Wonders <Zh>十三幺</Zh></>, tai: rules.taiLimit, note: 'One of every 1, 9, wind and dragon, and a second of any of them.' },
      { name: 'Eight flowers', tai: rules.taiLimit, note: 'All the flowers and seasons. You win at once, whatever is in your hand, and everyone pays as for a zimo.' },
      { name: <>Heavenly hand <Zh>天胡</Zh></>, tai: rules.taiLimit, note: 'The dealer’s first 14 tiles are a complete hand.' },
      { name: <>Earthly hand <Zh>地胡</Zh></>, tai: rules.taiLimit, note: 'You win on the dealer’s first discard.' },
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
    <p>Every extra tai doubles what a win pays. These are points only.</p>
    <ul>
      <li><b>Zimo</b> <Zh>自摸</Zh>: the winner drew the tile, so all three others pay.</li>
      <li><b>Shooter</b> <Zh>放炮</Zh>: the player who discarded the winning tile. If a gang is robbed, whoever was making the gang is the shooter.</li>
    </ul>
    <Here>
      shooter pays all is {rules.shooterPaysAll ? 'on, so on a discard the shooter pays for everyone and the other two pay nothing' : 'off, so on a discard the shooter pays double and the other two pay too'}. The winner gets the same total either way.
    </Here>
    <Payments rules={rules} />
    <h4>Instant payouts</h4>
    {rules.instantPayouts
      ? <Here>instant payouts are on. All three others pay you at once, even if you do not win the hand.</Here>
      : <Here>instant payouts are off, so nobody pays for these. Where they are on, all three others pay at once.</Here>}
    <table className="numbers">
      <thead><tr><th scope="col">You get</th><th scope="col">Each player pays</th></tr></thead>
      <tbody>
        <tr><th scope="row">Cat and rat, or rooster and centipede</th><td>2, or 4 if you were dealt both</td></tr>
        <tr><th scope="row">The flower and the season of your seat</th><td>2, or 4 if you were dealt both</td></tr>
        <tr><th scope="row">All four animals</th><td>4 more, on top of the two pairs</td></tr>
        <tr><th scope="row">All four flowers, or all four seasons</th><td>4</td></tr>
        <tr><th scope="row">Gang that others can see</th><td>2</td></tr>
        <tr><th scope="row">Concealed gang</th><td>4</td></tr>
      </tbody>
    </table>
    <p>A robbed gang is paid nothing.</p>
  </>
);

/** Keyed by setting, so that a new house rule cannot be added without explaining it */
const MEANINGS: Record<ReturnType<typeof rowsFor>[number]['key'], string> = {
  minTai: 'The least a hand must be worth before you can hu. Higher makes winning slower and harder.',
  taiLimit: 'The most a hand can count for. Limit hands always score exactly this. Higher makes big hands pay far more.',
  shooterPaysAll: 'On: whoever discards the winning tile pays for all three losers. Off: they pay double, and the other two pay too.',
  instantPayouts: 'On: gangs, animal pairs and sets of flowers are paid as soon as they appear. Off: only winning a hand earns points.',
  concealedHandTai: 'Extra tai for winning without claiming any sets.',
  winds: 'One wind ends when all four players have lost the deal once. Four winds does that four times, so it is a much longer game.',
  startingPoints: 'What everyone begins with. You keep playing if you drop below zero.',
  turn: 'How long you have to discard. If it runs out, the tile you just drew is discarded for you.',
  claim: 'How long you have to claim a discard. If it runs out, you pass.',
};

const HouseRulesTopic: Topic = ({ settings }) => (
  <>
    <p>The host picks these in the lobby. They lock when the game starts.</p>
    <dl className="meanings">
      {rowsFor(settings).map(({ key, name, value, label }) => (
        <div key={key}>
          <dt>{name}: <b>{(label as (v: unknown) => string)(value)}</b></dt>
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
      <li><b>Discard:</b> tap a tile to lift it, then tap it again. A double-click does the same.</li>
      <li><b>Claim:</b> the buttons above your hand show every set you could make. The tile you would take has a red outline. Hu shows how many tai you would win with.</li>
      <li><b>Tile names:</b> tap a tile on the table to see its name.</li>
      <li><b>Bonus tiles:</b> tap the number beside a player’s points to see theirs.</li>
      <li><b>Menu:</b> the house rules, the sound and this guide.</li>
    </ul>
    <h4>Keyboard</h4>
    <table className="keys">
      <tbody>
        <tr><th scope="row"><kbd>Tab</kbd> <kbd>Shift</kbd> + <kbd>Tab</kbd></th><td>Move between your tiles and the buttons</td></tr>
        <tr><th scope="row"><kbd>Enter</kbd> or <kbd>Space</kbd></th><td>Press a button. On a tile, once to lift it and again to discard it</td></tr>
        <tr><th scope="row"><kbd>Esc</kbd></th><td>Close the menu or this guide during a game</td></tr>
        <tr><th scope="row"><kbd>↑</kbd> <kbd>↓</kbd></th><td>Change topic in this guide, or scroll once you <kbd>Tab</kbd> into the text</td></tr>
      </tbody>
    </table>
    <h4>Time</h4>
    <p>Yellow means look here: whose turn it is and what you can do. The bar in the middle is the time left.</p>
    <Here>
      {settings.turn === null ? 'there is no limit on a turn' : `you have ${seconds(settings.turn)} for a turn`}, and {seconds(settings.claim)} to claim a tile.
    </Here>
    <p>The game goes on while you read this. If you lose your connection, a bot plays for you after 30 seconds until you come back.</p>
  </>
);

export const TOPICS: { name: string; Body: Topic }[] = [
  { name: 'Goal', Body: Goal },
  { name: 'Tiles', Body: TilesTopic },
  { name: 'Turns', Body: Turns },
  { name: 'Tai', Body: Tai },
  { name: 'Paying', Body: Paying },
  { name: 'House rules', Body: HouseRulesTopic },
  { name: 'Controls', Body: Controls },
];

// ---------------------------------------------------------------- the guide

/** Where the reader was, so that looking something up again during a hand starts there */
let lastTopic = 0;

interface Props {
  settings: Settings;
  /** During a game: what is happening at the table, kept in sight above the text */
  now?: ReactNode;
  /** It is time for the reader to do something */
  yours?: boolean;
  /** Adds a Close button. Without it, whatever opened the guide closes it. */
  close?: () => void;
}

/** How to play, for reading at any time. It never stops the game. */
export function Guide({ settings, now, yours = false, close }: Props) {
  const [topic, setTopic] = useState(lastTopic);
  const id = useId();
  const tabs = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const { name, Body } = TOPICS[topic];

  useEffect(markGuideSeen, []);
  // Over the table, the button that opened this has gone, so the keyboard starts here.
  const overTable = close !== undefined;
  useEffect(() => {
    if (overTable) tabs.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
  }, [overTable]);

  const show = (i: number) => {
    lastTopic = i;
    setTopic(i);
    page.current?.scrollTo(0, 0);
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
      onKeyDown={(e) => { if (close && e.key === 'Escape') { e.stopPropagation(); close(); } }}
    >
      {close && (
        <div className="bar">
          <div className={yours ? 'now yours' : 'now'}>{now}</div>
          <button onClick={close}>Close</button>
        </div>
      )}
      <div className="topics" role="tablist" aria-label="Topics" ref={tabs} onKeyDown={onTabKey}>
        {TOPICS.map((t, i) => (
          <button key={t.name} id={`${id}${i}`} role="tab" aria-selected={i === topic} aria-controls={`${id}page`} tabIndex={i === topic ? 0 : -1} onClick={() => show(i)}>
            {t.name}
          </button>
        ))}
      </div>
      <div className="page" id={`${id}page`} role="tabpanel" aria-labelledby={`${id}${topic}`} tabIndex={0} ref={page}>
        <h3>{name}</h3>
        <Body settings={settings} />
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
export function GuideButton({ open, toggle }: { open: boolean; toggle: () => void }) {
  const id = useId();
  const pointer = !seen && !open;
  return (
    <span className="guide-button">
      <button aria-expanded={open} aria-describedby={pointer ? id : undefined} onClick={toggle}>{open ? 'Back to seats' : 'How to play'}</button>
      {pointer && <span className="pointer" id={id}>New to mahjong? Start here</span>}
    </span>
  );
}
