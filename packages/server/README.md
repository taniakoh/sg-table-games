# Server

A Cloudflare Worker with one Durable Object per table. It handles seats, timers, bots, saving and message filtering. Only `src/game.ts` knows the game is mahjong.

## How a table works

| File | Its job |
| --- | --- |
| `src/keeper.ts` | The table keeper. It runs the table: seats, the clock, bots, the pause, and who is told what |
| `src/table.ts` | The Durable Object. It deals with Cloudflare: login, the Discord session check, sockets, saving and the alarm |
| `src/chance.ts` | The secure source for shuffles, bot delays, lobby codes and the length of the pause |
| `src/tables.ts` | Makes tables that people join by link or code, and finds one by its code |
| `src/links.ts` | What makes a good link, code or name |
| `src/code.ts` | A Durable Object for each lobby code in use, so no two tables can have the same |

The table keeper is a function. The table, what happened, the time and the source of chance go in. The new table, the messages to send and the next time to wake come out. It never changes the table it is given.

- **Connections stay in `table.ts`.** One person can have two, and a dead one can look open. The keeper hears only that someone joined or has gone, when they last said anything and whether they closed the game. It decides what that means for their seat.
- **The keeper builds every message about the table or the game,** and goes through `src/game.ts` for the game, so hidden tiles are filtered in one place. `table.ts` delivers them after saving. The only messages of its own are refusals: a bad message, or somebody who has not joined or may not.
- **A new version must still load tables saved by the old one.** So anything added to the saved table needs a value for tables that lack it, as `link` has.

`test/made-up.ts` runs the keeper with a clock that moves only when a test says so. Use it for anything about seats, bots or time. Only `test/table.test.ts`, `test/game.test.ts`, `test/login.test.ts` and `test/byLink.test.ts` start a real server, for what depends on sockets, storage or the alarm.

## Commands

Run these from the repo root.

```
npm run dev                             # server on http://localhost:8790
npm run play                            # second terminal: four players finish one hand
npm run play -- --people 1 --hands 99   # one player and three bots finish a game
npm test -w @sg-table-games/server
```

Tables are saved in `packages/server/.wrangler`, so they survive a restart. Timer lengths are in `wrangler.jsonc`.

## Messages

Connect to `/ws/:tableId`. The exact types are in `src/messages.ts`.

| To the server | Contents |
| --- | --- |
| `join` | `token` (from `POST /api/login`, or a random UUID with guests on or at a table joined by link) and `instanceId`, which must match the table ID. At a table joined by link, also a `name` |
| `lobby` | `op`: `sit` with a `seat`, `leave` (also during a game), `start`, `continue` after a game, `ready` for the next hand, `show` with `on` to agree to show everyone's hands or take it back, `back` from a finished game to the lobby, or `rules` with `settings` (host only) |
| `action` | `action` from `game.legal`, the `version` it was chosen at, and a unique `id` |

| From the server | Contents |
| --- | --- |
| `view` | The seats, your view of the game and the deadline. Sent on joining and when the seats change |
| `events` | The same, plus what just happened |
| `error` | A `code`, and the `id` of the rejected action |

The text `ping` is answered with `pong`, so clients can check the connection.

## Login

`npm run dev` allows guests: any random UUID is a player. So do tables joined by link, described below. Everywhere else a player logs in with Discord.

1. The client sends Discord's login code to `POST /api/login` and gets back a signed token, valid for 24 hours. See `src/discord.ts` and `src/identity.ts`. Players who allow Rich Presence also get their own Discord token, which the server does not store.
2. The table checks the token and asks Discord whether that player is in the session. Players who already have a seat skip the second check.

If Discord does not answer that check, the server closes the connection and the client tries again. Setup is in `docs/discord-setup.md`.

## Tables joined by link or code

`LINKS` in `wrangler.jsonc` turns these on or off for the live server, and `npm run dev` always has them on. Change it together with `VITE_LINKS` in `deploy.yml`. Discord tables are not affected.

| Request | Answer |
| --- | --- |
| `POST /api/tables` | `id` and `code` of a new table |
| `POST /api/codes` with a `code` | The table's `id`. Capitals, spaces and dashes make no difference |

Both answer 404 if there is no such table or `LINKS` is off, and 429 after 10 requests in a minute from one address. For IPv6, the first half of the address counts, because one home can have countless addresses.

- IDs start with `web-`. Such a table exists only once it has been made, so making up an ID opens nothing.
- Only guests may join, and guests may join nothing else. `GUESTS` is for development and lets them into any other table: **never turn it on for the live server.**
- Names are 1 to 16 characters, without invisible ones. If somebody has the name, a number is added. During a game, whoever comes back to their seat keeps the name they had. In the lobby they may put it right.
- Everyone at the table is sent its code as `table.code`. The table and its code go 10 minutes after the last person is gone, or if nobody ever joins.
- Twelve connections may join. Another is told `table-full` and closed, with two exceptions: it takes the place of the same player's own connection if that has been quiet for 15 seconds, and a player with a seat may always have two. Before refusing anyone, the table closes connections that have been silent for 75 seconds.
- Connections that have not joined do not count. There are at most 12 of them, and a new one closes the oldest.
- The other new errors are `no-table` and `bad-name`.

## Coming and going

- The host is whoever has been here longest, and is the only one who can change the rules or press Start. If the host has no seat, anyone seated can start. `youStart` says whether you can.
- A dropped player's seat is held for 30 seconds, then a bot plays it until they return. In the lobby the seat is freed instead.
- Closing the game is not a drop. The browser says so with close code 1001, and the app with 1000 when somebody leaves a table joined by link. After 5 seconds the seat is given up as if by `leave`. The wait is there because a reload looks the same. If neither code arrives, it counts as a drop. If everyone has gone, nobody loses a seat, and a finished game keeps its names.
- Nothing from a connection for 75 seconds counts as a drop. Clients send `ping` every 10 seconds, but browsers slow that to one a minute in background tabs.
- `settings.bots` is how well bots play in seats that were empty or given up. A bot playing for someone who dropped is always `steady`.
- When everyone is gone the clock stops. After 10 minutes the table is deleted.
- During a game, `sit` asks for a bot's seat. The swap happens when the next hand starts, and `leave` cancels it. Someone still waiting when the game ends may also cancel, and the final result stays up.
- `leave` from someone with a seat gives it to a bot at once, with its hand and points. `left` in the seat's details names them until another person takes it. In the pause after a discard, nobody is told until the pause ends, not even the player who left, since an early answer could reveal that somebody can claim.
- `playedForYou` is true in the first message after someone returns, if a move was made for them while they were gone. A timer that ran out counts, and so does a pass. A phone that loses its signal can leave a connection that looks open, so the time they left is when it last said anything.
- `progress` holds the round and hand. It is all that people without a seat are told about the game.
- A game ends when no person has a seat or is waiting for one. A dropped player still has theirs.

## Choices the spec left open

- After a game, everyone with a seat has a say, not only the host. `start` asks for a new game and `continue` for one more wind. It happens once every person playing wants the same; `choice` in the seat's details says what each wants.
- Nobody waits for a player to press Ready while a bot is playing for them.
- The next hand starts when every person is ready, or 30 seconds after the first of them is. Until somebody presses Ready there is no clock, and it stops if nobody is ready any more, such as when that player leaves.
- `show` works after every hand. Once every person playing has agreed, all four hands are sent, and `ready` is cleared, which stops the clock until somebody presses Ready again. This comes before starting the next hand when both become due, such as when the last person to agree drops out. `agreed` in the seat's details is cleared by the next hand.
- The first move of a game gets `opening` extra time, so the dice and the deal cost the dealer nothing. The first move of a later hand gets `deal`, which is shorter. A person may still move at once, and a hand that ends while it is dealt gets neither.
- Kongs on your own turn get the same pause as discards, since a delay there would also reveal that somebody can claim.
- While a claim is open, only the player who answered is sent an update.
- If a timer ran out while the server was down, players get the full time again. Short outages use up the timer as usual.
- Playing again or continuing keeps the same seats, and whoever was waiting for one gets it. Someone whose connection dropped keeps their seat only if the game continues. Sitting or leaving a seat returns the table to the lobby.
- If a bot fails to choose a move, the seat makes the move it would make when its time runs out, and the error is logged.
