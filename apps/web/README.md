# Web client

A plain React client. It draws the view the server sends and offers the moves in `view.legal`; it holds no game rules.

Run the server and the client from the repo root, in two terminals:

```
npm run dev    # server on http://localhost:8790
npm run web    # client on http://localhost:5173
```

Open http://localhost:5173 in up to four tabs. Each tab is a separate player, and they share a table. Add `?table=name` to use another one. Take a seat and press Start; bots fill the empty seats.

To use a server at another address, set `GAME_SERVER` before starting the client.

| File | Purpose |
| --- | --- |
| `src/session.ts`, `src/discord.ts` | Which table and player: from Discord, or a guest in a browser |
| `src/connection.ts` | The WebSocket: joining, noticing drops and reconnecting |
| `src/useTable.ts` | The latest view and sending moves |
| `src/Lobby.tsx` | Seats and Start, and the queue for a bot's seat during a game |
| `src/Rules.tsx` | House rules: choices for the host, read-only for everyone else |
| `src/Table.tsx` | Everyone's tiles, claim buttons and your hand |
| `src/Tile.tsx`, `src/Sets.tsx` | Tiles and claimed sets |
| `src/Art.tsx` | Every tile face, drawn in SVG |
| `src/sound.ts`, `src/SoundButton.tsx` | Which sound goes with a change of view, the sounds themselves, and the mute button |
| `public/` | Privacy policy and terms, at `/privacy` and `/terms` |
| `src/HandResult.tsx` | Tai, payments, Ready and the final ranking |

## Layout

`src/style.css` is built for a phone held sideways, 844 x 390.

- The page never scrolls. Your hand is one row of up to 14 tiles, each at least 44 px wide, on screens from 664 px wide between the notch margins.
- The four panels are in turn order, starting with you. On a phone, a panel with more than 18 tiles shows them smaller. If it still runs out of room, its tiles scroll and the latest discard stays in sight.
- The latest discard has a white outline, or a yellow glow when you can claim it.
- Narrower screens, such as a phone held upright, put the three opponents in a strip and split the hand into two rows of seven.
- Discord's small floating window, under 260 px high, shows only whose turn it is and the timer.

## Reconnecting

After a drop the last table stays on screen with its buttons off while the client keeps trying, at most 5 seconds apart. It pings every 10 seconds, so it also notices a connection that died silently, within about 20 seconds. A move that was in flight is not sent again: the new view shows whether it counted.
