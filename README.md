<a id="readme-top"></a>

<div align="center">

![SG Table Games. Mahjong tiles, playing cards and red dice are scattered around the title.](docs/listing/cover.png)

# SG Table Games

Singapore mahjong for four, played in your Discord call.

[How to run it](#getting-started) · [Game rules](docs/mahjong-spec.md) · [Report a bug or suggest something](https://github.com/taniakoh/sg-table-games/issues)

</div>

<details>
<summary>Contents</summary>

1. [About the game](#about-the-game)
2. [Getting started](#getting-started)
3. [Playing in Discord](#playing-in-discord)
4. [Project layout](#project-layout)
5. [Roadmap](#roadmap)
6. [Licence](#licence)
7. [Credits](#credits)

</details>

## About the game

Open the game in a voice channel, take a seat and press Start. Draw flowers and animals, build your hand and race your friends to call hu. The game counts the tai for you.

- **Bots take any empty seats.** They also play for you if your connection drops, until you come back.
- **Your own house rules.** The host sets them before the first hand.
- **Claims you can see.** Every chi, pong and gang shows the tiles it would make before you choose.
- **A how-to-play guide** inside the game, for friends who are new to mahjong.
- **Computer or phone.** On a phone, play in landscape.
- **Points only.** No real money, and no buying points or cashing out.

### Built with

- [TypeScript](https://www.typescriptlang.org/)
- [React](https://react.dev/) and [Vite](https://vite.dev/) for the client
- [Cloudflare Workers and Durable Objects](https://developers.cloudflare.com/durable-objects/) for the server
- [Discord Embedded App SDK](https://github.com/discord/embedded-app-sdk) to run inside a call

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Getting started

You can play in a browser on your own computer, with no Discord or Cloudflare account. You need [Node.js](https://nodejs.org/) 22 or newer.

1. Clone the repo and install its packages.

   ```sh
   git clone https://github.com/taniakoh/sg-table-games.git
   cd sg-table-games
   npm install
   ```

2. Start the server.

   ```sh
   npm run dev
   ```

3. In a second terminal, start the client.

   ```sh
   npm run web
   ```

4. Open http://localhost:5173, take a seat and press Start. Each extra tab is another player at the same table.

### Other commands

| Command | What it does |
| --- | --- |
| `npm test` | Runs every package's tests |
| `npm run typecheck` | Checks the types in every package |
| `npm run demo` | Prints one hand played by four bots |
| `npm run play` | Has four automated players finish a hand on the running server |
| `npm run simulate 200 0.1 1` | Plays 200 bot games and checks that no tiles or points go missing |

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Playing in Discord

To run your own copy in a call, follow the [Discord setup guide](docs/discord-setup.md). It covers making the Discord application, putting the game online and inviting friends as testers.

## Project layout

| Path | What it is |
| --- | --- |
| [`packages/mahjong`](packages/mahjong/README.md) | The rules, scoring and bots, and what each player may see |
| [`packages/server`](packages/server/README.md) | Seats, timers, saving and reconnecting |
| [`apps/web`](apps/web/README.md) | The table you see and play on |
| [`docs`](docs) | Specs, plans and research |

The server decides everything. Each player is sent only what they are allowed to see, so nobody can peek at another hand.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Roadmap

- [x] Singapore mahjong with bots, house rules and tai counting
- [x] Play inside a Discord call
- [ ] Another full playtest with friends ([current milestone](docs/milestone-6.md))
- [ ] [Get the app verified by Discord](https://github.com/taniakoh/sg-table-games/issues/27)
- [ ] [Chui Niu (吹牛)](https://github.com/taniakoh/sg-table-games/issues/7), liar's dice
- [ ] Maybe [Dai Di (大弟)](https://github.com/taniakoh/sg-table-games/issues/8)

Each new game starts only after the one before it has been playtested. See [the plan for each game](docs/games.md) and the [open issues](https://github.com/taniakoh/sg-table-games/issues).

## Licence

Copyright © 2026 taniakoh. All rights reserved. This project is not open source: you may not copy, change or share it without written permission. See [LICENSE](LICENSE).

## Credits

- **Tile sounds:** discards and claims are edited from the [Free Sound Mahjong Sound Pack](https://t-studio-tst.itch.io/free-sound-mahjong-sound-pack) by **みんなの創作支援サイトTスタ/T-STUDIO**, who keeps the copyright. Thank you!
- **Bell, crockery and ice sounds:** edited from recordings by Joseph SARDIN, [BigSoundBank.com](https://bigsoundbank.com/).
- **Music:** an original piece, played with instrument recordings from [VCSL](https://github.com/sgossner/VCSL), [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) and [Shinyguitar](https://github.com/sfzinstruments/karoryfer.shinyguitar).
- **Fonts:** Mochiy Pop One, Zen Maru Gothic, Mansalva and Limelight, under the SIL Open Font License.
- **README layout:** based on [Best-README-Template](https://github.com/othneildrew/Best-README-Template).

Full terms and the changes made: [sounds and music](apps/web/public/sounds-licence.txt), [fonts](apps/web/public/fonts-licence.txt).

<p align="right">(<a href="#readme-top">back to top</a>)</p>
