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
| `src/Guide.tsx`, `src/guide.css` | How to play: the guide, and the pointer to it for new players |
| `src/Table.tsx` | Everyone's tiles, claim buttons and your hand |
| `src/Avatar.tsx` | A player's Discord picture, or a coloured initial |
| `src/Tile.tsx`, `src/Sets.tsx` | Tiles and claimed sets |
| `src/Art.tsx` | Every tile face, drawn in SVG |
| `src/sound.ts`, `src/SoundButton.tsx` | Which sound goes with a change of view, the sounds themselves, and the mute button |
| `public/` | Privacy policy and terms, at `/privacy` and `/terms` |
| `src/HandResult.tsx` | Tai, payments, Ready and the final ranking |

## Layout

`src/style.css` is built for a phone held sideways, 844 x 390. The look is a marble kopitiam table on a tiled floor, lit from the upper left; `docs/references.md` says where the ideas came from.

- The page never scrolls. Your hand is one row of up to 14 tiles, each at least 44 px wide, on screens from 664 px wide between the notch margins.
- The screen is a table seen from your seat. The next player sits on your right, then across, then on your left, each on the rim (`src/TableTop.tsx`). Discards lie in the middle in even rows, each player's on their own side.
- The plate in the centre says what is happening and shows the time left as a bar. The seconds appear for the last five.
- Yellow means "look here": whose turn it is, the tile you can claim, the tile you picked and the moves you can make. The latest discard has a dark outline.
- The table shows only what you need to play. Bonus tiles are a count that opens when tapped. The house rules and sound are under Menu. Hidden tiles are not drawn.
- Tiles on the table show no English names. Tapping one writes its name on the plate. Tiles in your hand and in the results do show them.
- Every way to chi, pong or gang has its own button, which shows the whole set with the tile you would take outlined in red. If there are too many for one line they stack upwards.
- When there is a tile to claim, the plate shows its picture and who played it, not its name.
- When you can hu, a dark button with a gold edge shows the winning tile and the tai. The results list each pattern's tai, and shade the winner's row.
- Everything a player reads uses Singapore terms, such as gang, zimo and shooter. The code still says `kong`, because saved games and messages use it.
- Your sets lie beside your hand. All table tiles are one size, but `useFit` in `src/Table.tsx` shrinks those in a full part of the table until they fit.
- Narrower screens, such as a phone held upright, put the side players' discards below their sets and split the hand into two rows of seven.
- Discord's small floating window, under 260 px high, shows only the plate.
- The guide opens from the lobby and from Menu. Over the table it repeats the plate at its top and leaves your hand and the claim buttons in reach. It starts on a cheat sheet of the scoring hands. It shows this table's settings, `test/guide.test.ts` scores its example hands with the engine, and a new house rule will not compile until the guide explains it.

## Reconnecting

After a drop the last table stays on screen with its buttons off while the client keeps trying, at most 5 seconds apart. It pings every 10 seconds, so it also notices a connection that died silently, within about 20 seconds. A move that was in flight is not sent again: the new view shows whether it counted.
