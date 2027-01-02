# Web client

A plain React client. It draws the view the server sends and offers the moves in `view.legal`; it holds no game rules.

Run the server and the client from the repo root, in two terminals:

```
npm run dev    # server on http://localhost:8790
npm run web    # client on http://localhost:5173
```

Open http://localhost:5173/?table=main in up to four tabs. Each tab is a separate player, and they share a table. Use another name for another table. Pick mahjong, take a seat in each, and press Start in the first tab, which is the host; bots fill the empty seats.

Without `?table=` you get the opening screen for people without Discord: type a name, then make a table or join one by its code. Named tables such as `main` work only in development.

**A published build has that screen only with `VITE_LINKS=on`**, which `deploy.yml` sets. The server needs `LINKS` on as well. With both off, an old link only says that the table has closed.

To use a server at another address, set `GAME_SERVER` before starting the client.

| File | Purpose |
| --- | --- |
| `src/session.ts`, `src/discord.ts` | Which table and player: from Discord, or a guest in a browser |
| `src/link.ts` | Playing by link or code: making, finding and sharing a table, and the token and name kept on the device |
| `src/Door.tsx`, `src/door.css` | The opening screen for people without Discord |
| `src/phone.ts` | Filling a phone's screen, and staying above its keyboard |
| `preview.ts` | What a link shows in a chat app |
| `src/CodeTiles.tsx` | The box for typing a code: six tiles that turn face up |
| `src/TableCode.tsx` | The table's code and the copy and share buttons, in the lobby and the menu |
| `src/presence.ts` | What a player's Discord profile shows: lobby, playing or hu |
| `src/connection.ts` | The WebSocket: joining, noticing drops and reconnecting |
| `src/useTable.ts` | The latest view and sending moves |
| `src/ask.ts` | What you are being asked to do now, such as take a tile or play your turn. The sign in the middle and the screen reader text both come from it |
| `src/changes.ts` | What just happened at the table. Sounds, buzzes and animations ask it instead of comparing views themselves |
| `src/places.ts` | Where things lie on the table, now and before the last change. The animations ask it instead of searching the page |
| `src/Games.tsx`, `src/games.css` | Every game, before the lobby of one: mahjong opens, the others are coming soon |
| `src/room.ts` | Who sees the games and who goes straight to the lobby |
| `src/Card.tsx`, `src/Die.tsx`, `src/Cup.tsx` | A playing card, a die and a dice cup in the printed label style, for the games and the Discord pictures |
| `src/Lobby.tsx` | Seats and Start, and the queue for a bot's seat during a game |
| `src/Rules.tsx` | House rules: choices for the host, read-only for everyone else |
| `src/Guide.tsx`, `src/guide.css` | How to play: the guide, and the pointer to it for new players |
| `src/Table.tsx` | Everyone's tiles, claim buttons and your hand |
| `src/tap.ts` | What a tap on one of your tiles does: lift it, throw it, or say why not |
| `src/Avatar.tsx` | A player's Discord picture, a coloured initial, or "Bot" |
| `src/Tile.tsx`, `src/Sets.tsx` | Tiles and claimed sets |
| `src/AllHands.tsx` | Everyone's hands after a hand, once all have agreed |
| `src/Gains.tsx`, `src/Payout.tsx`, `src/gains.css` | Tai that float up as they are earned, and points changing hands in bottle caps |
| `src/Leaving.tsx`, `src/leaving.css` | How one screen or panel gives way to the next: a picture of the old one fades over the new one |
| `src/Zoom.tsx`, `src/zoom.css` | The large version of a table tile under the mouse |
| `src/Art.tsx` | Every tile face, drawn in SVG |
| `src/Print.tsx` | The old printed label style: lettering for the call-outs, and the hand, tile and burst on the Discord cover |
| `src/Callout.tsx` | The chi, pong, gang and hu cut-ins: who called, the word and the tiles |
| `src/Dice.tsx`, `src/Deal.tsx` | What opens a hand: the roll for the first dealer, then the shuffle and deal |
| `src/Throw.ts` | A thrown tile flying to the discards |
| `src/land.ts` | The weight and sparks of a tile or a finished set hitting the table |
| `src/Draw.ts` | A new tile coming from the middle of the table to whoever drew it |
| `src/Sign.ts` | The sign in the middle closing up into the tiles left, instead of swapping at once |
| `src/Sort.ts` | Your hand sliding into order when tiles join or leave it |
| `src/fly.ts`, `src/fly.css` | How any tile flies to its place, for throws and for finished sets |
| `src/Settings.tsx` | Each player's own switches for music, sound and vibration, and the credits |
| `src/sound.ts` | Which sound goes with what just happened, and the sounds themselves |
| `src/haptics.ts` | What a phone does in your hand |
| `src/sounds/` | Recordings of real tiles for discards, claims and the mouse over your hand, by T-STUDIO, and of a counter bell, plates and ice for the food in the lobby, from BigSoundBank. `docs/music/encode.mjs` makes them from WAV files. They load once the first screen is up, and the music after them. `public/sounds-licence.txt` has the credit and terms |
| `src/music.ts`, `src/music/` | The background music. `docs/music` has the notes and the script that plays them on recorded instruments. `public/sounds-licence.txt` lists the recordings |
| `src/floor.svg`, `src/marble.svg`, `src/specks.svg`, `src/wood.svg`, `src/paint.svg`, `src/worn.svg` | The surfaces: chipped cement tiles, veined marble, the specks in it, the boards under it, and the brush strokes and rubbed edges of the dark signs. `docs/textures/textures.mjs` draws them, so change that and run it again |
| `public/` | Privacy policy and terms, at `/privacy` and `/terms`, and the browser tab icon. `favicon.ico` (16, 32 and 48 px) and `apple-touch-icon.png` (180 px, on the floor's green) are made from `favicon.svg`, so change all three together |
| `src/HandResult.tsx` | Tai, payments, Ready, and after a game the final ranking, Continue and Play again |

## Layout

`src/style.css` is built for a phone held sideways, 844 x 390. The look is a marble kopitiam table on a green-tiled floor, lit from the upper left; `docs/references.md` says where the ideas came from.

Names, buttons and titles use Mochiy Pop One and the rest uses Zen Maru Gothic. What is written on the bill after a hand uses Mansalva, and the carved "Take a seat" in the lobby uses Limelight. The files in `src/fonts` hold Latin letters only, with digits changed to one width so that timers and scores do not shift (not in Mansalva or Limelight, which show no timers or scores). Chinese words use the device's font, because these fonts lack some simplified characters. `public/fonts-licence.txt` must ship with them.

- The floor drifts slowly under the table, and in the lobby the five Start tiles float up and down in a wave. With reduced motion switched on both stay still.
- The page never scrolls. Your hand is one row of up to 14 tiles, each at least 44 px wide, on screens from 664 px wide between the notch margins. Smaller phones, from 600 px, get tiles of at least 38 px.
- On a phone the game is only played sideways. Discord's phone app takes about 36 px off the top, so check the layout at 932 x 430, 844 x 390 and 640 x 360 with `--discord-safe-area-inset-top` set to that. A phone browser's bars leave even less, so also check 844 x 340 with 47 px notch margins at the left and right, and 667 x 280. Check the opening screen at 844 x 130 and 411 x 333 too, which is what a keyboard can leave. Discord also floats a picture of whoever is in the call over the right side, about half way down, and does not tell us where. So the side players' names go in the top corners and their sets in the bottom ones, with only the backs of their tiles between. The middle holds nothing but discards.
- On a phone the plate has a fixed place at the right, above your hand, so it never covers a tile. On larger screens it is in the centre, in a row of fixed height (`--middle`), so that the discards do not move when it changes size.
- The screen is a table seen from your seat. The next player sits on your right, then across, then on your left, each on the rim (`src/TableTop.tsx`). Discards lie in the middle in even rows, each player's on their own side.
- A ring runs down round the picture of whoever everyone is waiting for. The plate in the centre says what is happening. When it is up to you, or someone else can take a tile, a tear-off calendar on it shows the seconds. For the last five it turns red, and so does the edge of the screen if it is up to you; for the last three your sign shakes. On someone else's turn the last five seconds are written over their picture.
- What matters most stands out most: first your choice and your hand, then what was just discarded, then everything else. When you can take a tile, the rest of the table dims. On someone else's turn the middle only counts the tiles left, beside a small wall that gets shorter; the last 12 are in red. "Tap twice to discard" shows on your first turn of the game, then only in the last 7 seconds of a turn. A move that takes over a second to land says "Wait ah…".
- You can lift a tile at any time, to have it ready. It stays up as others play, and one tap throws it on your turn. A tap in the first half second of your turn does not count for a tile lifted earlier, so nobody throws before seeing what they drew. Trying to throw too early shakes the tile, and "Not your turn yet!" pops up a little above it, floats away and fades. On a phone the sign fades out for that moment if the words would run into it. If you have a tile to claim or pass, the plate says "Choose first!" instead, so that your choices stay in sight. With reduced motion switched on there are only the words.
- Your turn is hard to miss: a bell rings twice, the sign in the middle becomes a solid dark signboard with a tear-off calendar on it, your tiles hop in a wave and the edge of the screen glows. A tile you can claim has a lighter chime. With reduced motion switched on, everything lights up without moving.
- With a mouse, the tile under the pointer in your hand lifts a little, half as far as a picked one, and makes a soft tile sound, on anyone's turn. Only you hear it. The sound keeps quiet for a moment after any other, so it never covers a discard or your turn. With reduced motion switched on there is only the sound. Touch screens have neither.
- A thrown tile flies from your hand, or from the end of another player's wall, to its place in their discards, and gets its outline as it lands. It takes 0.15 seconds, so that it lands on the knock in the discard sound. It has weight: its shadow is far below it in the air, it flattens and springs back as it hits, the tiles beside it jump a little and small sparks fly out for 0.4 seconds: rings for dots, leaves for bamboo, brush strokes for characters and stars for the rest. Each throw spins and scatters differently. If the next tile is thrown or this one is taken first, it lands at once. The claim buttons never wait for it. Someone who joins or reconnects sees it already lying there, and so does everyone with reduced motion switched on.
- A chi, pong, gang or hu cuts in across the table for 1.3 seconds, like a shout in a comic: the caller's picture rushes in from their side, then the word slams down and shakes the strip, but never your hand. The discard they took flies from where it lay to the tiles from their hand, and has the same red edge as in the claim buttons. A gang made without a discard gets its last tile from their hand, with no red edge. Someone else's concealed gang shows only backs. A hu shows just the tile that won, big, over the result. As the cut-in fades, the finished set flies to its place beside its owner, where nothing shows until it lands. A chi is put down tile by tile, a pong in one slam, and a gang hardest of all. Sparks fly out all round it and every discard on the table jumps in a wave; a pong that grows into a gang stays put and only its fourth tile is new. It lets taps through, and goes at once if you can claim a tile, with the set already in its place, so nobody has to wait for it. Someone who joins or reconnects does not see old ones. With reduced motion switched on it appears without moving.
- Each call sounds different, so you know it without looking. All start with a rush of air, the tile landing and a thump as the word slams down. Then chi climbs three notes, pong strikes one note three times, gang strikes one four times with a gong, and hu plays a short fanfare with a bigger gong.
- A game starts with the roll for the first dealer. Once the dice lie still, the total is counted round the table: each player's sign jumps up with its number, with a tap for each, and the last few slow down. The dealer's sign is slammed down in red, then all four go to their places at the table. The players' own signs are hidden until then, because they show who deals.
- Every hand starts with face-down tiles being mixed in the middle, then squared up into a wall. The mixing is a small simulation (`src/shuffle.ts`): four palms rub in circles, and a tile moves only when one drags it or another tile knocks it. They are dealt away from one end of it, round from the dealer, four at a time. Yours then turn face up. It takes 3.8 seconds after the dice in the first hand, and 2.2 in later ones. It is for show: the server has already dealt, and the moving tiles are blank backs. The bonus tiles are placed once it is over. A tap or any key skips it, and it ends at once if somebody moves. The server adds time for it (`opening` and `deal` in its timings), so `test/deal.test.ts` fails if it grows too long. Someone who joins or reconnects does not see it, and with reduced motion switched on the dealt hand appears straight away.
- Your new tile slides face down from the middle of the table to your hand and turns over on the way, in 0.38 seconds. It stops softly, and your other tiles slide apart to make room for it. You can already tap it before it lands. When tiles leave your hand, for a discard or a set, the rest close up in one silent slide of 0.3 seconds, and the tile you drew rises a little and crosses the others to its sorted place. If your hand changes again first, that slide ends at once. Another player's new tile slides into the end of their wall. Nobody sees this for the deal, after joining or reconnecting, or with reduced motion switched on.
- Flowers, seasons and animals lie face up beside whoever drew them for the whole hand (`src/Bonus.tsx`). Each new one is held up large in front of its owner, then laid down. Someone who joins or reconnects sees them already in place. Yours lie beside your name, above your hand.
- Tiles on the table that earn tai by themselves say so as they land: "Own wind, +1 tai" floats up from the set, or from the flower or animal, with a few stars. The names and tai come from the server (`seats[].tai`), never from the client. Your own then drops into your total. If a payout is in the way, the words move clear of it, but never down over your hand. Points that move at once, such as for a gang, are paid in bottle caps: a painted "−20" pops up under each player who pays, and they throw their caps at whoever earned them, one player after another. The number slams down bigger for each, +20, +40, +60, in the lettering of the calls, with a higher knock every time. At the last one the caps and stars burst out and the discards jump, harder for a larger payout. Then it drops into their label. If several people earn some in the same moment, as in the deal, there are no caps and each number slams once, because nobody could say whose are whose. `docs/points-research.md` says why. Each label rolls to its new number (`src/Score.tsx`) only as the points leave or land. Everyone sees all of them, but only yours make a sound or are read out. They wait for a cut-in or the deal to finish, let every tap through, and are gone in 2.5 seconds. Someone who joins or reconnects does not see old ones. With reduced motion switched on the words appear without moving, and the labels change at once.
- Everyone's points hang below their name on a white label, printed like "Coming soon" on the games screen. Below zero they turn red.
- Beside your own points is the tai you have on the table so far. It leaves out what is still in your hand, and pointing at it lists what earned it.
- Each of the other players has one line of tiles along their edge of the table: bonus tiles, the tiles they hold as one solid wall, then the sets they have shown. The player across keeps room for their name and points, so their tiles shrink first. The table narrows towards the far side and the side walls lean with it.
- Buttons are icons from [Tabler Icons](https://tabler.io/icons) (`src/Icon.tsx`), each with a name for screen readers and mouse users. Hu, Pong, Gang and Chi stay words, because no icon is widely known for them, and Pass has both. Only Hu and the main step on a screen are solid yellow.
- Condensed milk cream (`--glow`) marks whose turn it is. Red paint (`--go`, `--mark`) marks what you can press or take: the main buttons, Hu, the tile you can claim and the tile you picked. Do not go back to amber yellow. The latest discard has a dark outline.
- On phones that can vibrate, which leaves out iPhones, picking a tile gives a light tick and discarding it a firmer one. A chi, pong, gang or hu knocks as its word lands, and your turn or a tile you can claim buzzes twice. Other people's discards do nothing. Settings has a switch for it, which only those phones show.
- The table shows only what you need to play. The round is in the menu, with everyone's points again. The house rules and Settings are under Menu. Music, sound and vibration are switches in Settings, which also opens from the lobby. Other players' tiles stand with their faces to their owner and their backs to the table, so you can see how many each one holds. Those at the sides are drawn at an angle, because a flat column of them looks like tiles lying down.
- Tiles show no English names, only a number or wind letter and one large symbol, like a playing card. Tapping one on the table writes its name on the plate.
- With a mouse, pointing at a face-up tile on the table holds up a large version beside it, with the picture from your own hand: discards, bonus tiles and shown sets. It keeps off the tile itself, your hand, your moves, the plate and the timer, and stays on screen. Clicks go through it. A tile that is still moving, or face down, does not react, and touch screens do not have it.
- Every way to chi, pong or gang has its own button, which shows the whole set with the tile you would take outlined in red. If there are too many for one line they stack upwards. Two or more ways to chi share one sign, with a line between them. Whichever button is under the mouse or finger turns cream, or a brighter red for Hu, and with a mouse its tiles lift.
- When there is a tile to claim, the plate shows its picture and who discarded it, not its name.
- When you can hu, a red button shows the winning tile and the tai.
- After a hand, the winning tiles lie a little untidily on a marble table, and the bill beside them adds up the tai and says who pays. Pointing at a tai, or tapping it, says what earned it; so do the names under Biggest hand at the end of the game. The words are in `src/Why.tsx`. Once the Hu cut-in has gone, points count down for whoever pays and then up for the winner. A painted word says how it went for you, such as Alamak! for losing 32 or more. The tick stays pushed in once you are ready. With reduced motion switched on the points do not count.
- Between hands the result screen offers two things, each a sign with its name and one line: Ready, with the seconds until the next hand once somebody is ready, and Show hands. Whoever has pressed a sign has their picture under its name, and the sign shakes once when somebody else is the first. Discord's small floating window names who the next hand waits for instead. Keep anything else off the marble. Pressing Show hands again takes it back. The four hands then turn over in place of the winning tiles, at one size set by the longest row, with smaller bonus tiles. On an upright phone long hands continue on the next line. They already lie open if you reconnect, or with reduced motion switched on.
- After a game it offers Continue, for one more wind with the same points, and Play again. Each waits until everyone has chosen it, and shows the pictures of those who have. Continue is where Ready was, so a tap out of habit never throws the points away. Show hands shrinks to its sign. Back to lobby asks first, because it closes the result for everyone.
- Everything a player reads uses Singapore terms, such as gang, zimo and shooter. The code still says `kong`, because saved games and messages use it.
- Your sets lie on the table in front of your hand, and the buttons for your next choice go above them. A tile looks the same in your hand, on the table and in the buttons: one drawing at every size, a jade back as thick for its size, and no shading by whose turn it is. Only your hand adds the corner number. All table tiles are one size, but `useFit` in `src/Table.tsx` shrinks those in a full part of the table until they fit. The four groups of discards shrink together.
- Screens never swap at once. Leaving a game steps back from the table, starting one goes in to it, and a hand and its result fade into each other. The new screen works from the first moment, because only a picture of the old one lingers, for 0.3 seconds at most. New screens fade in without moving, since the dice and the deal measure them. The guide, the rules, the menu and the question before leaving also come and go. With reduced motion switched on, screens only fade.
- A phone held upright shows only the plate and asks to be turned sideways. The lobby, the guide and the bill still fit upright.
- Discord's small floating window, under 260 px high, shows only the plate.
- The guide opens from the lobby and from Menu. Over the table it repeats the plate at its top and leaves your hand and your moves in reach. It starts on Goal for new players and on a cheat sheet of the scoring hands for everyone else, then reopens where you left it. It shows this table's settings, `test/guide.test.ts` scores its example hands with the engine, and a new house rule will not compile until the guide explains it.

## Finding things on the table

Animations need to know where things lie, such as where a thrown tile sets off and where a finished set lands. They ask table places (`src/places.ts`) by name: a player's last tile, set, portrait or points, the newest discard, the sign in the middle.

- **Only `src/places.ts` knows the class names** of what the cut-in, throw, draw, sort, deal, dice and bonus tiles look for. If you rename a class or move something on the table, change it there. `test/places.test.ts` draws real hands from all four seats and fails if a place can no longer be found. The sign, the zoom and the landings still look for things themselves.
- **It looks only inside the table on the screen.** The fading picture of the last screen has the same classes, so do not search the whole page.
- **It measures once for each change**, when the discards have been made to fit and before your hand or a new tile moves. The order of the hooks in `src/Table.tsx` sees to that. `before` gives where the tiles lay before the change, which is where a throw or a claimed tile sets off, and it still knows after the table has gone, for a hu.
- **It never says how to move.** That stays with each animation.
- **The four sides are `near`, `right`, `far` and `left`**, in the order they play from your seat. `sideOf` says which one a player sits on.

The tests have no layout, so they cannot say whether a tile starts and lands in the right spot. After a change to the layout, watch a hand in a browser.

## Playing by link or code

- The address is the table's link, so a reload goes straight back in. A link opened in a new tab asks for a name first, filled in with the last one.
- The token is a secret. It stays in the browser's storage and goes only to the server: never into a link, a code or a shared message.
- The code stands where the table's name would be in the lobby, and is in the menu during a game. One button copies the link. Another shares the whole invite: a message, the code and the link. It opens the share menu, or copies the invite if the browser has none. On computers it also copies the invite first, because Chrome there can refuse to open the menu.
- The opening screen stays in whatever height a phone's keyboard leaves (`src/phone.ts`). Below 160 px the code and its button share a line. The keyboard's own Go key also joins.
- Making or joining a table on an Android phone fills the screen and turns the game sideways. An iPhone allows neither in a browser, so there the table fits between the browser's bars, down to 280 px high. After a reload, the first tap fills the screen again.
- A link shows the title, a line about the game and `public/preview.jpg`, a small copy of `docs/listing/cover.png`. All three need `SITE_ADDRESS`, the site's `https://` address, when building, and are left out without it.
- If the table has closed, the opening screen says so. It also says if a table is full, unless you were already in and only lost your connection: then it keeps trying.

## Reconnecting

After a drop the last table stays on screen with its buttons off while the client keeps trying, at most 5 seconds apart. It pings every 10 seconds, so it also notices a connection that died silently, within about 20 seconds. A move that was in flight is not sent again: the new view shows whether it counted.

Whatever happened during a drop is old news, so it is not animated, played or announced when you come back. You only see where the table is now, and a note if a bot played for you. If you have a move to make, you hear and feel that again, and also after a reload, though a browser stays silent until your first tap.
