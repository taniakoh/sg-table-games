# Mahjong engine

Rules engine for Singapore mahjong: dealing, turns, claims, tai scoring, payouts, bots and per-player views. It has no network, timer or Discord code and no runtime dependencies.

## Commands

Run `npm install` once at the repo root, then in this folder:

```
npm test                       # scoring, claims, gangs, hidden tiles, bot games
npm run demo                   # prints one hand played by four bots
npm run simulate -- 200 0.1 1  # games, share of random moves, first seed
npm run compare -- hard 100 1  # one bot of a level against three Normal ones: level, deals, first seed
npm run build                  # writes dist/
```

## Using it

```ts
import { apply, botAction, createGame, eventFor, newSeed, nextHand, viewFor } from '@sg-table-games/mahjong';

let { state, events } = createGame({ minTai: 1, taiLimit: 5 }, newSeed());

viewFor(state, 0);             // what seat 0 may see, including its legal moves
({ state, events } = apply(state, 0, { type: 'discard', tile })); // throws IllegalAction if not allowed
events.map((e) => eventFor(e, 2)); // events with hidden tiles removed for seat 2
botAction(viewFor(state, 3), 'hard'); // a bot's move, or null if it has nothing to do
nextHand(state);               // when state.phase is 'hand-over'
playOn(state);                 // one more wind with the same points, when state.phase is 'game-over'
```

`GameState` is plain JSON, so it can be saved after every action.

`RULE_OPTIONS` lists the choices for each house rule. `best` in the state and view is the highest-scoring win so far; the first keeps the title if another equals it. `lastDealer` in the view is who deals last, from the result before their first hand until the game ends. `dice` is the roll that picked the first dealer, or null in a game saved before there were dice. `latestDiscard` is the last tile discarded this hand, or null once somebody claims it. A win's `result.sets` is the concealed hand split the way it was scored, with the pair last; it is left out for Thirteen Wonders and eight flowers. In a view, each seat's `tai` lists what its sets and bonus tiles on the table are worth already, leaving out concealed gangs you may not see and the table's limit. A tai line's `kinds` are the tiles that earned it, where that is not the whole hand.

## Bots

`BOT_LEVELS` lists the levels: easy, normal and hard. There is also `steady`, which is Normal without the slips. It plays for people who lost their connection and is not offered to the host. `botAction` plays at normal unless told otherwise. The [spec](../../docs/mahjong-spec.md#bots) says how each one plays. None of them uses chance, so the same view always gets the same move. [How game bots work](../../docs/how-bots-work.md) explains the ideas behind them for someone new to this.

`npm run compare` shows whether a level is really stronger. It plays every deal four times with the tested bot in a different seat, so luck with the tiles mostly cancels out. Read `pointsPerGame` against `standardError`: a gap of three or more standard errors is not luck. Run it after changing a bot. With default house rules, on deals not used for tuning:

| Level | Games | Points a game against Normal | Standard error |
| --- | --- | --- | --- |
| Hard | 400 | +135 | 14 |
| Steady | 400 | +85 | 14 |
| Easy | 400 | -62 | 12 |

## What the server must do

- `viewFor(state, seat, true)` opens all four hands, concealed kongs included. Pass it only once every player has agreed. It does nothing before the hand is over.
- Send clients only `viewFor` and `eventFor` output. Never send `GameState`, which holds the wall and the seed.
- Take the seat from the logged-in session, not from the message.
- Pause briefly before sending the result of every discard. The view's `phase` becomes `claim` only when somebody can claim, so sending it at once reveals that.
- Run the timers. When one runs out, play `timeoutAction(state, seat)`.

## Rules the spec left open

| Situation | What the engine does |
| --- | --- |
| Earthly hand | Winning on the dealer's first discard, before any claim or gang |
| Heavenly hand | The dealer's opening 14 tiles, after flowers are replaced |
| Eight flowers | Wins at once and is paid like a zimo |
| Gang with the last tile | Not allowed, as there is no replacement tile |
| Gang right after a chi or pong | Not allowed; the player must discard |
| Passed or own discards | Block gang as well as hu and pong |
| Nine gates | Any 1112345678999 plus one of the same suit, fully concealed |
| Men qing, a fully concealed hand (off by default) | Counts for discard wins too; concealed gangs are allowed |
| Limit hands | Replace all other tai, even at a higher limit |

Not included yet: fei tiles, and pay-all penalties for feeding a third dragon or fourth wind pong.
