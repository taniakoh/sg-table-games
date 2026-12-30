# Discord setup

These steps need your own accounts. Keep the secrets out of chat, commits and screenshots.

## 1. Make the Discord application

In the [Developer Portal](https://discord.com/developers/applications), choose **New Application**, then:

1. **Installation:** keep both User Install and Guild Install ticked.
2. **OAuth2:** under Redirects, add `https://127.0.0.1` and save. Discord requires one, but the game does not use it.
3. **Activities > Settings:** turn on Activities. Tick Web, iOS and Android, and set the default orientation to landscape.

## 2. Save the three values

Copy `packages/server/.dev.vars.example` to `packages/server/.dev.vars`, which Git ignores, and fill in:

| Value | Where it is |
| --- | --- |
| `DISCORD_CLIENT_ID` | OAuth2 page |
| `DISCORD_CLIENT_SECRET` | OAuth2 page, Reset Secret |
| `DISCORD_BOT_TOKEN` | Bot page, Reset Token |

The bot token is only used to ask Discord who is in a session. The bot does not need to join your server.

## 3. Put the game online

**On Cloudflare (best for playing with friends).** It keeps one address and runs without your computer. From the repo root:

```
npx wrangler login
npm run release
npx wrangler secret bulk packages/server/.dev.vars -c packages/server/wrangler.jsonc
```

`npm run release` prints an address ending in `workers.dev`. Run it again after each change; the secrets stay.

**From your computer (for quick tests).** `npm run discord` builds the client, runs the server and opens a temporary public address ending in `trycloudflare.com`. The address changes every time, so update step 4 each time, and clear it when you finish.

## 4. Point Discord at it

In **Activities > URL Mappings**, set the root mapping `/` to the address, without `https://`. One mapping is enough.

## 5. Play

1. Until Discord verifies the app, only its team and testers can open it, in servers with fewer than 25 members. Invite your friends as testers in the portal; each has to accept.
2. In Discord, turn on Developer Mode under Advanced settings, join a voice channel and open the game from the Activities (rocket) button.
3. Everyone else joins the same activity, takes a seat, and somebody presses Start.

## If something goes wrong

| You see | Check |
| --- | --- |
| Blank screen | The URL mapping, and that the server is running |
| Could not log in with Discord | The client ID and secret |
| Discord does not show you in this game | Close the game and open it again from the voice channel |
| Connection lost, over and over | The bot token |

On Cloudflare, `npx wrangler tail -c packages/server/wrangler.jsonc` shows the server's errors. They never include tokens.
