# Milestone 2: browser table

Four browser tabs play a full one-wind game through a real server. No Discord code yet.

## Done when

- [x] Four tabs on one machine finish a one-wind game, including a chi, a pong, a kong and a hu.
- [x] One person and three bots can also finish a game.
- [x] An automated test plays a full game over WebSockets and checks that no message to a player contains another player's hidden tiles, the wall or the seed.
- [x] Reloading a tab restores that player's seat and the current state.
- [x] Restarting the dev server mid-hand resumes the hand.

## Server: `packages/server`

- Cloudflare Worker with one SQLite-backed Durable Object per table, run locally with Wrangler.
- `GET /ws/:tableId` upgrades to a WebSocket and routes to that table.
- Save `GameState` and the seats after every accepted action, before broadcasting.
- Use Durable Object alarms for turn, claim and bot timers so they survive a restart. Timer lengths are in the spec's house rules.
- Call mahjong through one small adapter file, so the rest of the server knows nothing about tiles. See `games.md`.
- Messages follow the spec's table: `join`, `action`, `lobby` in; `view`, `events`, `error` out. Validate every incoming message.
- `action` carries the last seen `version` and a unique action ID. Reject old versions and ignore repeated IDs. A claim answer is still valid if the version rose only because another player answered the same claim.
- Hold every post-discard update for a short random pause, for all players alike, including when nobody can claim.
- Bots act after a short delay, so people can follow the game.

### Temporary login

Each tab gets a random session token, kept in `sessionStorage` so tabs stay separate players. Keep this behind one `identify(token)` function, which Discord login replaces in milestone 3.

## Client: `apps/web`

- Vite and React. Text or simple original SVG tiles are fine for now.
- Lobby: four seats, Sit, Start, and bots for empty seats. House rules can wait for milestone 4.
- Table: own hand, everyone's sets, bonus tiles and discards, tiles left, winds, points, claim buttons with the hu tai shown, and a countdown.
- Hand result: tai line by line and who pays whom, then Ready.
- Check the layout at 844 x 390 (phone landscape) early, with 14 tiles at least 44 px wide.

## Suggested order

1. Server with an automated WebSocket game and the hidden-tile check.
2. Bare client that can play every action.
3. Reconnect and restart.
4. Layout.

## Not in this milestone

Discord login, bot takeover after a disconnect, house-rule settings, sound, animation, deployment.
