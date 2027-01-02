# Mahjong: product spec

Dec 30, 2026

Four friends in a Discord call open the game and play Singapore mahjong within a minute, with bots filling empty seats and the server doing all the tai counting.

## Scope

Version 1 is one good four-player table for friends. The closest reference is [MahjongLeh](https://apps.apple.com/app/id1546705439), a mobile app with bots, custom house rules and online tables. This game does the same job inside a Discord call, with its own name, art and sounds.

| In version 1 | Later | Not planned |
| --- | --- | --- |
| 4 players, bots fill empty seats | Fei (joker) tiles | Real-money play or cash-out |
| Singapore tiles, tai and instant payouts | Matchmaking with strangers | Three-player tables |
| House-rule settings per table | Match history and leaderboards | Riichi, Hong Kong or Taiwanese rules |
| Reconnect and bot takeover | Spectator mode, tile themes |  |
| Desktop and phone layouts | Hints and a tutorial |  |

Scores are points only. They cannot be bought, sold or exchanged.

## Game rules

A hand is won with four sets and a pair worth at least the minimum tai. Thirteen Wonders and eight flowers are the exceptions to that shape.

### Tiles

| Group | Tiles | Count |
| --- | --- | --- |
| Suits | Circles, bamboo and characters, 1 to 9, four of each | 108 |
| Winds | East, South, West, North, four of each | 16 |
| Dragons | Hong Zhong, Fa Cai, Bai Ban, four of each | 12 |
| Flowers and seasons | Two sets numbered 1 to 4, one of each | 8 |
| Animals | Cat, rat, rooster, centipede, one of each | 4 |
| **Total** |  | **148** |

### Hand flow

1. When a game starts, the server rolls two dice to pick the first dealer. Add them and count round the table in playing order, with the first seat as 1: 5 and 9 pick the first seat, 2, 6 and 10 the second, 3, 7 and 11 the third, and 4, 8 and 12 the fourth. They are not rolled again in that game, and do not affect the wall.
2. The server shuffles and deals 13 tiles each. The dealer gets a 14th.
3. Starting with the dealer, players reveal flowers and animals and draw replacements from the back of the wall. This repeats until no bonus tiles remain in hand.
4. The dealer discards first. Play runs counterclockwise: draw, optionally win or gang, then discard.
5. After each discard, eligible players may claim it.
6. The hand ends on a win, or as a draw when 15 tiles are left in the wall. Whoever draws the last playable tile can win with it, but does not discard.

### Claims

| Claim | Who can claim | Priority |
| --- | --- | --- |
| Hu | Anyone with a valid hand at or above minimum tai | 1 |
| Pong or gang | Anyone holding two or three matching tiles | 2 |
| Chi | Only the next player in turn order | 3 |

- **Two players call hu:** the one next in turn order after the discarder wins. There is only one winner per hand.
- **Passed or own discards:** a player who discards or passes on a tile cannot claim that same tile for hu or pong until after their next turn. Winning by self-draw is always allowed.
- **Robbing a gang:** when a player adds a fourth tile to an exposed pong, others may win on it. A concealed gang can be robbed only by Thirteen Wonders.

### Dealer and rounds

The dealer is East. The dealer stays after winning or after a drawn hand; otherwise the deal passes to the next player. The prevailing wind changes once all four players have lost the deal. A short game is one wind and a full game is four.

## Scoring

Tai add up, then stop at the table’s limit (5 by default). Published Singapore rules disagree on some values, so these are defaults based on [this scoring guide](https://cdn.tabletopia.com/games/singapore-mahjong/rules/singaporean-mahjong-scoring-rules/en) and [singaporemahjong.com](https://www.singaporemahjong.com/rules).

### Tai values

| Pattern | Tai |
| --- | --- |
| Dragon pong or gang | 1 each |
| Seat wind pong or gang | 1 |
| Prevailing wind pong or gang | 1 (2 in total if it is also the seat wind) |
| Animal | 1 each, plus 1 for all four |
| Flower or season matching the seat | 1 each |
| Full set of four flowers or four seasons | 1 extra |
| Win on a replacement tile, last tile or robbed gang | 1 each |
| Chou ping hu (臭平胡): ping hu with any bonus tile | 1 |
| Pong pong hu (碰碰胡) | 2 |
| Mixed suit (混一色) | 2 |
| Small three dragons (小三元) | 3 in total, including the two dragon pongs |
| Ping hu (平胡) with no bonus tiles | 4 |
| Pure suit (清一色) | 4 |
| Mixed terminals (混么九) | 4 in total, including pong pong hu |
| Small four winds (小四喜) | 4 in total, including the wind pongs |

**Limit hands:** big three dragons, big four winds, all honours, pure terminals, pure green, four concealed triplets, nine gates, Thirteen Wonders, eight flowers, and heavenly or earthly wins.

**Ping hu** needs four sequences, a two-sided wait, and a pair that is not a dragon, the seat wind or the prevailing wind. A flower that does not match the seat adds no tai but still turns ping hu into chou ping hu.

### Win payouts

The unit is 10 points at 1 tai and doubles with each tai: 10, 20, 40, 80, 160. Tables with a higher limit keep doubling.

| Tai | Shooter on: discarder pays | Shooter off: discarder / others each | Zimo (自摸): everyone pays |
| --- | --- | --- | --- |
| 1 | 40 | 20 / 10 | 20 |
| 2 | 80 | 40 / 20 | 40 |
| 3 | 160 | 80 / 40 | 80 |
| 4 | 320 | 160 / 80 | 160 |
| 5 | 640 | 320 / 160 | 320 |

### Instant payouts

These are paid at once by each of the other three players, whoever wins the hand.

| Event | Each player pays |
| --- | --- |
| Cat and rat, or rooster and centipede | 20 (40 if both were dealt in the opening hand) |
| Both flowers matching the seat | 20 (40 if both were dealt in the opening hand) |
| All four animals | 40, on top of the two pairs |
| Full set of flowers or seasons | 40 |
| Exposed gang | 20 |
| Concealed gang | 40 |

A robbed gang pays nothing, so its payout waits until the claim window closes.

### Scoring test cases

| Hand | Tai | Result with shooter on |
| --- | --- | --- |
| Mixed suit with a Hong Zhong pong, won on a discard | 2 + 1 = 3 | Discarder pays 160 |
| Ping hu, no bonus tiles, self-drawn | 4 | Each player pays 160, winner gets 480 |
| Chou ping hu with the cat, won on a discard | 1 + 1 = 2 | Discarder pays 80 |
| Pure suit, pong pong hu, won on a discard | 4 + 2 = 6, capped at 5 | Discarder pays 640 |
| Mixed sets, one flower that does not match the seat | 0 | Hu is not offered |

## House rules

The host picks these in the lobby. They lock when the first hand is dealt, and every player can view them during the game.

| Setting | Default | Options |
| --- | --- | --- |
| Minimum tai | 1 | 1 to 3 |
| Maximum tai | 5 | 5, 8, 10 |
| Shooter pays all | On | On, off |
| Instant payouts | On | On, off |
| Extra tai for men qing (门清), a fully concealed hand | Off | Off, 1 |
| Game length | One wind | One wind, four winds |
| Starting points | 1,000 | 500, 1,000, 2,000 |
| Your turn (time to discard) | 20 seconds | 10, 20, 40, off |
| Take tile (time to pong, chi or hu) | 15 seconds | 5, 8, 12, 15 |
| Bots | Normal | Easy, Normal, Hard |

Points may go below zero, so nobody is knocked out mid-game. Limit hands always score the table’s limit.

## Screens

The game needs four screens, and nobody should have to type anything to start playing.

| Screen | What it shows | Main actions |
| --- | --- | --- |
| Games | Mahjong, and the games coming soon. Skipped by anyone with a seat, or who arrives during a game | Pick mahjong |
| Lobby | Four seats with Discord names and avatars, house rules | Sit, change rules (host), start (host, or anyone seated if the host has no seat), back to games (gives up your seat) |
| Table | Own hand, exposed sets, bonus tiles, discards, tiles left, winds, scores | Discard, chi, pong, gang, hu, pass |
| Hand result | Winning hand, tai listed line by line, who pays whom | Ready for next hand, show hands |
| Final result | Ranking, points won and lost, biggest hand | Continue, play again, back to lobby, show hands |

### Table behaviour

- **Discarding:** tap once to lift a tile and again to discard. Desktop also supports double-click. A tile can be lifted before your turn and stays lifted, so one tap throws it when your turn comes. Trying to throw it early shakes it and says "Not your turn yet!".
- **Claim buttons:** only legal claims appear, with the tiles they would use. Hu shows its tai first.
- **Timeouts:** a missed claim counts as a pass. A missed turn discards the tile just drawn, or the rightmost tile after a claim.
- **Bonus tiles:** revealed and replaced automatically, with a short animation.
- **Tai so far:** a set, flower or animal on the table that is worth tai by itself says so when it lands, for everyone to see. Your own total stays beside your points. A concealed gang tells the others nothing.
- **Instant payouts:** the points float up at whoever gets them and whoever pays.

### Between hands

The result stays up until somebody presses Ready. The others then have 30 seconds, and the next hand starts when everyone is ready or the time runs out. If nobody is ready any more, the clock stops.

When the deal passes to the last dealer, the result says "Last hand before game end". The menu says so during the hand. It stays if the last dealer wins or nobody does, because they deal again.

### After the game

One wind is the default because it is short, and a game can always go on. The final result says "Game over" and offers two choices:

- **Continue:** plays one more wind with the same points, and the deal goes on as if the game had not ended. South follows East, and East follows North. It can be chosen again each time.
- **Play again:** a new game, with the starting points and a new roll for the dealer.

Either starts only once everyone at the table has chosen it, and everyone sees who has chosen what. You can change your mind until then. Nobody waits for bots, or for someone a bot would play for. Someone who only lost their connection keeps their seat if the others continue. Back to lobby closes the result for everyone, so it asks first.

### Showing hands

After every hand, players may agree to show their tiles. Once everyone has, all four hands are shown, including concealed gangs.

- **Agreeing:** it is separate from Ready, and can be taken back until everyone has agreed. Everyone sees who has. Bots always agree, also for someone whose seat they are playing.
- **Not agreeing:** nobody has to say no. If everyone is ready, or time runs out, the next hand starts and nothing is shown.
- **After the last hand:** it is a sign without words, to leave room for Continue and Play again.
- **Time to look:** once the hands are shown, Ready is cleared and the clock stops until somebody presses Ready again. After the last hand there is no clock.
- **What is shown:** the winner first, or the dealer after a drawn hand, then playing order. Points do not change, and the wall is never shown.

### Phone layout

Phones play in landscape only. The hand sits in one row of up to 14 tiles, each at least 44 px wide (38 px on phones under 664 px wide), with claim buttons above it. Held upright, the table shows whose turn it is and asks the player to turn the phone sideways.

### Joining and leaving

| Situation | What happens |
| --- | --- |
| Fewer than four players at start | Bots take the empty seats |
| A player loses connection | The seat is held for 30 seconds, then a bot plays it |
| That player returns | They take the seat back immediately, with the current state. If a move was made for them, they are told that a bot played for them |
| Someone joins mid-game | They wait in the lobby, where they see the round and hand but no tiles, and may take over a bot’s seat at the next hand |
| A player presses Leave | After a check that they mean it, a bot takes the seat at once, with its hand and points. They go to the lobby, and may take over a bot’s seat at the next hand like anyone else. There is no penalty |
| A player closes the game | The same as Leave after 5 seconds, so that a reload does not lose the seat |
| The last player presses Leave | The game ends, unless someone is waiting for a seat or has only dropped |
| Everyone disconnects or closes the game | The game is saved for 10 minutes, then closed |
| The host disconnects for good | The longest-present player becomes host, and the lobby marks them. A host who only gives up their seat stays host |

## Architecture

One Discord session maps to one table, and the server decides everything. The client only draws what it is sent and asks to make moves.

*Diagram: The server holds every tile; players only see their own hand (architecture · client, proxy, server)*

Cloudflare\
Game client, inside Discord · React app in the Activity iframe, desktop and phone · Embedded App SDK gives the instance ID and login · Draws the table and sends player actions\
Discord proxy · All web traffic passes through its URL mappings\
Worker · Serves the app and exchanges the login code · Routes each player to the right table\
Table (Durable Object) · Seats, timers, bots and saved game state · Sends each player a filtered view\
Rules engine · Pure TypeScript: legal moves, claims, tai · The only code that decides the game\
Discord API · Login token and user · Who is in the session\
HTTPS and WebSocket\
one table per instance\
check player

### Rules engine

The engine is a separate package with no network, timer or Discord code. The same seed and actions must always give the same game.

```typescript
createGame(rules: HouseRules, seed: string): GameState
legalActions(state: GameState, seat: Seat): Action[]
apply(state: GameState, seat: Seat, action: Action): { state: GameState; events: GameEvent[] }
scoreHand(state: GameState, seat: Seat, winningTile: Tile): { tai: number; lines: TaiLine[] }
viewFor(state: GameState, seat: Seat): PlayerView
```

### Messages

| Direction | Message | Contents |
| --- | --- | --- |
| Client to server | `join` | Session token, instance ID |
| Client to server | `action` | Action, last seen version, unique action ID |
| Client to server | `lobby` | Sit, leave, change rules, start |
| Server to client | `view` | Full filtered view, sent on join and reconnect |
| Server to client | `events` | What changed, new version, legal actions, deadline |
| Server to client | `error` | Reason the action was rejected |

### Server rules

- **Hidden tiles:** opponents’ hands, concealed gangs and the wall never leave the server. Clients get tile counts only. After a hand the winner’s tiles are sent, and everyone’s once all have agreed.
- **Validation:** every action is checked against `legalActions`. Old versions and repeated action IDs are rejected.
- **Claims:** the server waits for every eligible player or the deadline, then resolves by priority. It ends early once no remaining player could outrank the best claim.
- **Fair timing:** a short random pause follows every discard, so the wait does not reveal that someone could claim it.
- **Randomness:** the shuffle seed comes from the server’s secure random source and is never sent during a game.
- **Recovery:** state is saved after every action, so a server restart resumes the hand.
- **Player check:** the server gets the user’s identity from Discord, never from the client’s message.

### Bots

A bot uses the same `PlayerView` a person gets, so it cannot cheat. The host picks one level for every bot at the table. The level changes no rules, tai or payments, and bots take the same time to move at every level.

| Level | How it plays |
| --- | --- |
| Easy | Aims for any four sets and a pair and forgets it needs tai, so it often cannot hu. Overlooks a chi that fills a gap, and a pong of a tile it also holds neighbours of. Misses about 3 in 10 of the other claims it wants, and on about 1 in 4 turns throws a tile that sets it back a little |
| Normal | Claims only when that moves it closer to a hand worth the minimum tai, and otherwise discards its least useful tile. Slips like a casual player: it misses about 1 in 5 claims it wants, and on about 1 in 7 turns throws a tile that sets it back a little |
| Hard | Counts the tiles still left to pick the quickest hand, and avoids discards others look close to winning on. Gives up a far-off hand and plays safe when somebody looks ready |

Every level calls hu whenever it can, and makes the same move from the same view. Slips are worked out from the bot's own tiles and the tile it may claim, not from chance. A bot that is one tile from winning never throws a tile that sets it back.

The table's level covers seats that were empty at the start and seats given up with Leave. A bot playing for someone who lost their connection is always Steady: Normal without the slips. The host cannot choose it. The table's level then neither helps nor hurts them, and dropping out costs them little.

## Build plan

Each milestone must pass its test before the next begins. The first two need no Discord setup.

1. **Rules engine.** Dealing, turns, claims, scoring and payouts.
   - Done when every scoring test case passes and 10,000 random bot games finish with all 148 tiles accounted for and total points unchanged.
2. **Browser table.** Server, WebSocket sync and a plain table screen.
   - Done when four browser tabs finish a one-wind game, and network messages contain no hidden tiles.
3. **Discord Activity.** Login, seats from the session, proxy mappings.
   - Done when four real accounts play a full game from a voice channel, on both desktop and phone.
4. **Playtest version.** Reconnect, bot takeover, timers, house rules, phone layout.
   - Done when a player can close Discord mid-hand, return and continue, and a group finishes a game without help.
5. **Public release.** Final art and sound, privacy policy and terms, Discord verification and discovery.
   - Done when the app is verified and can be launched in a server with 25 or more members.

Milestones 1 to 4 can run unverified. Discord limits [unverified Activities](https://support-dev.discord.com/hc/articles/26576097154199) to the team and testers, in servers with fewer than 25 members.

## Open questions

The defaults above stand until these are answered.

- [ ] Does the discarder pay for everyone? Default: yes.
- [ ] Is the limit 5 tai or 10? Default: 5.
- [ ] Can ping hu win on a single-tile wait if self-drawn? Default: no.
- [ ] Does the deal pass after a drawn hand that included a gang? Default: no. [singaporemahjong.com](https://www.singaporemahjong.com/rules) says it does.
- [ ] Does feeding a third dragon pong or fourth wind pong make that player pay for a later self-draw (包)? Default: not in version 1.
- [ ] Should Fei tiles move into version 1?
- [x] What is the app called? SG Table Games.

## Sources

- [Singaporean Mahjong scoring rules, Tabletopia](https://cdn.tabletopia.com/games/singapore-mahjong/rules/singaporean-mahjong-scoring-rules/en): tai values and payout charts
- [Rules for Singapore Mahjong](https://www.singaporemahjong.com/rules): hand flow, 15-tile ending, instant payouts
- [MahjongLeh on the App Store](https://apps.apple.com/app/id1546705439): reference features
