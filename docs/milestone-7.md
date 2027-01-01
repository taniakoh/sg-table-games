# Milestone 7: play by link or code

Someone makes a table, sends three friends the link or reads out its code, and they play in a browser. Nobody needs Discord or an account.

Start this only after milestone 6 has had its group game. It does not depend on Discord's verification.

## Done when

- [ ] Four people on their own devices, at least two of them on phones, join one table and finish a game without help. At least one uses the link and one types the code.
- [ ] Opening the game with no link never puts strangers at the same table.
- [ ] A guest cannot join a Discord table, even with its exact ID.
- [ ] Reloading, or losing signal and coming back, returns a guest to their own seat.
- [ ] One person cannot make tables, or guess codes, without limit.
- [ ] The privacy policy and terms cover playing outside Discord.
- [ ] The Discord version works as before.

## What exists already

- The client runs in a browser as a guest. `?table=` picks the table, and without it everyone lands on `main`.
- Seats, bots, timers and reconnecting do not depend on Discord.
- The server accepts guests only with `GUESTS` on, which only `npm run dev` sets. **Do not turn it on for the live server.** Guests skip the Discord session check, so it would let them into Discord tables, and any made-up ID would open a table.

## How it works for players

1. Opening the site without a link shows the game's name, a box for your name, and **New table** and **Join table** buttons.
2. New table opens the lobby, which shows the table's code, such as `K7M-4PX`. A share icon beside it opens the phone's share menu, or copies on a computer. Both give the link and the code. "Copied" floats up at the icon.
3. A friend opens the link, or taps Join table and types the code. They type a name and are in the lobby. Next time their name is already filled in.
4. From there it is the same game: take a seat, press Start, and bots fill the rest.

If the table has closed, the link says so and offers New table. If part of the link is missing, it says to ask for the code. A full stop or bracket that a chat app added to the end makes no difference. If it is full of people, it says that too. A code that finds no table says to check it and try again, because a closed table's code and a mistyped one look the same.

The link and the code are the only keys: whoever has either can come in. There is no list of tables, and no way to remove someone. If one gets out, make a new table.

## Server

### Tables

- `POST /api/tables` makes a table and returns its code and its ID: `web-` followed by 22 random characters from the server's secure random source. The link is `/?table=web-...`.
- Joining a `web-` table that was never made, or has been deleted, is refused with a new `no-table` error. Making up an ID therefore opens nothing.
- A new table counts as empty from the moment it is made, so one that nobody joins is deleted after the usual 10 minutes.

### Codes

Tracked in [issue 52](https://github.com/taniakoh/sg-table-games/issues/52).

- A code is 6 letters and numbers from the server's secure random source. It leaves out vowels, so it cannot spell a word, and look-alikes such as 0, 1 and L.
- No two open tables share a code. If a new code is taken, the server picks another.
- `POST /api/codes` takes a code and returns the table's ID. The client then joins as if it had opened the link. A code only finds a table: it never says who you are.
- The server ignores capitals, spaces and dashes.
- The code stops working when its table is deleted. A wrong code never opens a table.
- Only link tables have codes. The lobby gets its code from the server with the view, so everyone at the table can pass it on, including after a reload.

### Who may join

| Table | Guest | Discord player |
| --- | --- | --- |
| `web-...` | Yes, if the table exists | No |
| Any other ID | Only with `GUESTS` on, for development | Yes, after the session check |

Decide this from the table's ID on the server, before anything else in `join`. A new `LINKS` setting in `wrangler.jsonc` turns link tables off without touching Discord ones.

### Names

- `join` carries a `name`, which the server uses only on link tables. Discord names still come only from Discord.
- The server trims it, removes control and invisible formatting characters, then refuses it unless 1 to 16 characters are left.
- Someone may come back to a lobby under another name, to put a mistake right. During a game, whoever has a seat keeps the name that everyone knows.
- If someone at the table has that name, the newcomer becomes "Mei 2", so claims and results are never unclear.

### Limits

- About 10 new tables a minute from one address, using Cloudflare's rate limiter, which counts separately in each Cloudflare location unless told otherwise. Friends on one Wi-Fi or mobile network can share an address, so do not go much lower.
- About 10 tries at a code a minute from one address, with the same limiter. Codes are far easier to guess than links, so do not release them without this.
- At most 12 connections to one link table. Others get a new `table-full` error. Connections that died without a word make way, and a player with a seat can always come back to it.
- Link and Discord tables share one Worker, so a flood on one could slow or stop both. Watch usage in Cloudflare after release.

## Client: `apps/web`

- **Who you are:** keep the random token and your name in `localStorage`, so a link opened in a new tab is still you. If storage is blocked, they last until the tab closes. In development, keep using `sessionStorage`, so four tabs stay four players.
- **Typing a code:** the box takes capitals or small letters, with or without the dash, and a pasted code. It and its button stay in sight on a phone in landscape with the keyboard open. A screen reader reads the code one character at a time.
- **Finding the code again:** it is in the lobby, and in the menu during a game.
- **The token is a secret.** Never put it in the link, the code, a log or anything other players receive.
- **Coming back:** the server's rules stay as they are. A lost connection keeps your seat. Closing the tab gives it to a bot after 5 seconds if others are still playing, and you can ask for it back from the next hand.
- **Phones:** a browser cannot always be locked to landscape as Discord can. The game already asks for the phone to be turned when it is held upright; make sure the new opening screen can still be used that way. Do not design an upright table. Check that the hand and buttons fit in landscape with the browser's own bars showing.
- **Link preview:** give `index.html` a title, a description and a small copy of `cover.png`, so the link looks right in WhatsApp and Telegram.
- **Errors:** some messages tell people to open the game from Discord again. Link players need their own wording.

## Pages

Both cover playing in a browser as well as in Discord. Until release, each has a line near the top saying that browser play is not open yet.

- **Privacy policy:** the typed name, the random ID kept on the device and how to clear it, the count of addresses, and who can see a table with its link or code.
- **Terms:** an age and conduct rule that stand on their own, without Discord's.

Change them in the same commit as anything that changes what they say, such as how long an empty table lasts.

Nobody with legal training has reviewed either page.

## Order of work

Each step is its own pull request, and nothing is public until the last one.

1. **Server:** making tables, codes, who may join, names and limits, with `LINKS` off.
2. **Client:** the opening screen, joining by code, names, sharing and the closed-table message.
3. **Phones:** turning the phone, browser bars and link previews.
4. **Fixes from the review:** dropped connections, damaged links, leaving, names, pasting a code, and links being switched off again.
5. **Release:** see below.

### Release steps

1. In `privacy.html` and `terms.html`, take out the line saying that playing in a browser is not open yet, and change the date. The opening screen already links to both.
2. In `deploy.yml`, set `VITE_LINKS` to `on` and add `SITE_ADDRESS` (the live address, which turns link previews on). Both belong to the `npm run release` step only.
3. In `packages/server/wrangler.jsonc`, set `LINKS` to `on`, in the same commit.
4. Update the READMEs, which say that links are off.
5. Merge when nobody is playing, because a deploy restarts live tables.
6. Do the checks by hand under Tests, then play the group game.

To switch links off again, set both back to `off`. Anyone who then opens an old link is told that the table has closed.

## Tests

- A guest is refused at a Discord table, and a Discord player at a link table.
- A made-up or deleted `web-` ID is refused, and an unused table is deleted.
- A code finds its table however it is typed. A wrong code, or one for a deleted table, finds nothing and opens nothing.
- A new table never gets a code already in use.
- Names: too long, blank, invisible characters, and two people with the same name.
- The limits on new tables, tries at a code and connections hold.
- The same token gets its seat back after a drop.
- No message to one guest contains another's token or hidden tiles.
- With `LINKS` off, no link table can be made, found by code or joined.

By hand: Safari on an iPhone, Chrome on Android, and a link opened inside WhatsApp or Telegram. Those apps may keep separate storage, so the player can look like a new person there.

## To decide before building

The defaults stand until these are answered.

- [ ] How long does an empty table last? Default: 10 minutes, as in Discord. Longer would let you send a link well before the game, but the privacy policy would have to change.
- [ ] Does the host need a way to remove someone? Default: no, make a new table.
- [ ] Does it need its own web address? Default: no, use the current `workers.dev` one. Changing it later breaks old links and makes everyone a new guest.

## Not in this milestone

Playing with strangers, a list of open tables, accounts, friends lists, chat, match history, leaderboards, watching a game, mixing Discord and link players at one table, Chui Niu and Dai Di.
