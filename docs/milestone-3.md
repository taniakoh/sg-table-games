# Milestone 3: Discord Activity

Four people play a full game from a Discord voice channel, on desktop and phone. Setup steps are in `discord-setup.md`.

## Done when

- [ ] Four real accounts play a full game from a voice channel, on both desktop and phone.
- [x] A player's identity comes from Discord's API, never from the client.
- [x] Someone who is not in the Discord session cannot join its table.
- [x] Guest logins do not work on the Discord or deployed server.
- [x] The four-tab browser version still works for development.

## Server

- `POST /api/login` swaps Discord's login code for the user's ID, name and avatar, and returns a signed session token. The client secret and bot token never reach the client. Since Rich Presence was added, players who allow it get their own Discord access token, because the SDK needs it.
- `identify(token)` checks that signature. The token lasts 24 hours.
- The table ID is Discord's instance ID. Before someone joins, the table asks Discord's Activity Instance API whether they are in that session. A player who already has a seat skips this, so a Discord outage cannot lock them out of their game.
- Discord's signed proxy headers would replace both steps, but they are in beta.
- Random guest tokens work only with `GUESTS` on, which only `npm run dev` sets.
- The Worker also serves the built client, so Discord needs one URL mapping.

## Client: `apps/web`

- Inside Discord, log in through the Embedded App SDK with the `identify` scope, and `rpc.activities.write` for Rich Presence. In a browser, stay a guest.
- Lock phones to landscape and use Discord's safe-area sizes.
- Lobby: Discord names and avatars.

## Not in this milestone

Host and house rules, bot takeover, joining mid-game, a layout for Discord's small floating window, sound, final art, public release.
