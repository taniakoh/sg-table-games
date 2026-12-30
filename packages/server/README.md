# Server

A Cloudflare Worker with one Durable Object per table. It handles seats, timers, bots, saving and message filtering. Only `src/game.ts` knows the game is mahjong.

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
| `join` | `token` (a random UUID until Discord login) and `instanceId`, which must match the table ID |
| `lobby` | `op`: `sit` with a `seat`, `leave`, `start`, or `ready` for the next hand |
| `action` | `action` from `game.legal`, the `version` it was chosen at, and a unique `id` |

| From the server | Contents |
| --- | --- |
| `view` | The seats, your view of the game and the deadline. Sent on joining and when the seats change |
| `events` | The same, plus what just happened |
| `error` | A `code`, and the `id` of the rejected action |

The text `ping` is answered with `pong`, so clients can check the connection.

## Choices the spec left open

- Anyone with a seat can press Start. Hosts arrive with house rules in milestone 4.
- The next hand starts when every person is ready, or after 30 seconds.
- Kongs on your own turn get the same pause as discards, since a delay there would also reveal that somebody can claim.
- While a claim is open, only the player who answered is sent an update.
- If a timer ran out while the server was down, players get the full time again. Short outages use up the timer as usual.
- After a game, Start plays again with the same seats. Sitting or leaving returns the table to the lobby.
