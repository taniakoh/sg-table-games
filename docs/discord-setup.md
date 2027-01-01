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

`npm run release` prints an address ending in `workers.dev`, which is the one to give Discord. Later releases keep the secrets.

The game is also at `sgtablegames.com`, set under `routes` in `packages/server/wrangler.jsonc`. The domain must be active in the same Cloudflare account, or the release fails. To run your own copy, remove `routes` or put your own domain there.

After that, every merge to `main` goes live by itself if the tests pass (`.github/workflows/deploy.yml`). To deploy `main` again by hand, use **Actions > Deploy > Run workflow** on GitHub. A deploy briefly disconnects anyone playing. The workflow needs two repository secrets, under **Settings > Secrets and variables > Actions**:

| Secret | Where it is |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | Cloudflare dashboard, My Profile > API Tokens, from the "Edit Cloudflare Workers" template. Under Zone Resources, include `sgtablegames.com` |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare dashboard, Workers & Pages |

**From your computer (for quick tests).** `npm run discord` builds the client, runs the server and opens a temporary public address ending in `trycloudflare.com`. The address changes every time, so update step 4 each time, and clear it when you finish.

## 4. Point Discord at it

In **Activities > URL Mappings**, set the root mapping `/` to the address, without `https://`. One mapping is enough.

## 5. Play

1. Until Discord verifies the app, only its team and testers can open it, in servers with fewer than 25 members. Invite your friends as testers in the portal; each has to accept.
2. In Discord, turn on Developer Mode under Advanced settings, join a voice channel and open the game from the Activities (rocket) button.
3. Everyone else joins the same activity, takes a seat, and somebody presses Start.

## 6. Show the game on profiles

Under Rich Presence, upload `lobby.png`, `mahjong.png` and `hu.png` from `docs/listing` with the keys `lobby`, `mahjong` and `hu`. Discord asks each player to allow this when they open the game. The game works without it.

## If something goes wrong

| You see | Check |
| --- | --- |
| Blank screen | The URL mapping, and that the server is running |
| Could not log in with Discord | The client ID and secret |
| Discord does not show you in this game | Close the game and open it again from the voice channel |
| No picture on your profile | The three asset keys, and that Discord shares your activity (User Settings, Activity Privacy) |
| Connection lost, over and over | The bot token |

On Cloudflare, `npx wrangler tail -c packages/server/wrangler.jsonc` shows the server's errors. They never include tokens.
