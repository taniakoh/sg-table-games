<a id="readme-top"></a>

<div align="center">

[![Deploy][deploy-shield]][deploy-url]
[![Issues][issues-shield]][issues-url]
[![Licence][licence-shield]](LICENSE)

<img src="docs/listing/cover.png" alt="SG Table Games. Mahjong tiles, playing cards and red dice are scattered around the title.">

<h1>SG Table Games</h1>

<p>
  <strong>Singapore mahjong for four, played in your Discord call.</strong>
  <br>
  Bring your friends and your house rules. Bots fill the empty seats.
</p>

<p>
  <a href="docs/mahjong-spec.md"><strong>Read the game rules »</strong></a>
  <br>
  <br>
  <a href="#getting-started">Run it yourself</a>
  ·
  <a href="https://github.com/taniakoh/sg-table-games/issues/new">Report a bug</a>
  ·
  <a href="https://github.com/taniakoh/sg-table-games/issues/new">Suggest something</a>
</p>

</div>

<details>
<summary>Table of contents</summary>
<ol>
  <li>
    <a href="#about-the-game">About the game</a>
    <ul>
      <li><a href="#built-with">Built with</a></li>
    </ul>
  </li>
  <li>
    <a href="#getting-started">Getting started</a>
    <ul>
      <li><a href="#what-you-need">What you need</a></li>
      <li><a href="#installation">Installation</a></li>
      <li><a href="#other-commands">Other commands</a></li>
    </ul>
  </li>
  <li><a href="#playing-in-discord">Playing in Discord</a></li>
  <li><a href="#project-layout">Project layout</a></li>
  <li><a href="#roadmap">Roadmap</a></li>
  <li><a href="#licence">Licence</a></li>
  <li><a href="#credits">Credits</a></li>
</ol>
</details>

## About the game

<table>
  <tr>
    <td align="center" valign="top" width="33%"><img src="docs/listing/lobby.png" width="200" alt="A cup of kopi on a kopitiam table"><br><strong>Take a seat</strong><br>Open the game in a voice channel and press Start.</td>
    <td align="center" valign="top" width="33%"><img src="docs/listing/mahjong.png" width="200" alt="Three mahjong tiles with the cat in front"><br><strong>Build your hand</strong><br>Draw flowers and animals. Chi, pong and gang.</td>
    <td align="center" valign="top" width="33%"><img src="docs/listing/hu.png" width="200" alt="The word hu above three Hong Zhong tiles"><br><strong>Call hu</strong><br>The game counts the tai for you.</td>
  </tr>
</table>

- **Bots take any empty seats.** Choose Easy, Normal or Hard. They also play for you if your connection drops, until you come back.
- **Your own house rules.** The host sets them before the first hand.
- **Claims you can see.** Every chi, pong and gang shows the tiles it would make before you choose.
- **A how-to-play guide** inside the game, for friends who are new to mahjong.
- **No Discord? Play in a browser.** [Make a table](https://sg-table-games.tantan-koh.workers.dev) and send your friends the link, or read out its code.
- **Computer or phone.** On a phone, play in landscape.
- **Points only.** No real money, and no buying points or cashing out.

### Built with

[![TypeScript][typescript-shield]][typescript-url]
[![React][react-shield]][react-url]
[![Vite][vite-shield]][vite-url]
[![Vitest][vitest-shield]][vitest-url]
[![Node.js][node-shield]][node-url]
[![Cloudflare Workers][cloudflare-shield]][cloudflare-url]
[![Discord Embedded App SDK][discord-shield]][discord-url]

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Getting started

You can play in a browser on your own computer, with no Discord or Cloudflare account.

### What you need

- [Node.js](https://nodejs.org/) 22 or newer, which includes npm
- [Git](https://git-scm.com/)

### Installation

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

4. Open http://localhost:5173/?table=main, take a seat and press Start. Each extra tab is another player at the same table.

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
- [x] Play in a browser with a link or a code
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
- **Icons on buttons:** [Tabler Icons](https://tabler.io/icons), under the MIT License.
- **README layout:** based on [Best-README-Template](https://github.com/othneildrew/Best-README-Template).

Full terms and the changes made: [sounds and music](apps/web/public/sounds-licence.txt), [fonts](apps/web/public/fonts-licence.txt), [icons](apps/web/public/icons-licence.txt).

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- Badges -->
[deploy-shield]: https://img.shields.io/github/actions/workflow/status/taniakoh/sg-table-games/deploy.yml?branch=main&style=for-the-badge&label=deploy
[deploy-url]: https://github.com/taniakoh/sg-table-games/actions/workflows/deploy.yml
[issues-shield]: https://img.shields.io/github/issues/taniakoh/sg-table-games?style=for-the-badge&color=1F6B52
[issues-url]: https://github.com/taniakoh/sg-table-games/issues
[licence-shield]: https://img.shields.io/badge/licence-all_rights_reserved-555555?style=for-the-badge
[typescript-shield]: https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white
[typescript-url]: https://www.typescriptlang.org/
[react-shield]: https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB
[react-url]: https://react.dev/
[vite-shield]: https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white
[vite-url]: https://vite.dev/
[vitest-shield]: https://img.shields.io/badge/Vitest-34495E?style=for-the-badge&logo=vitest&logoColor=white
[vitest-url]: https://vitest.dev/
[node-shield]: https://img.shields.io/badge/Node.js-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=white
[node-url]: https://nodejs.org/
[cloudflare-shield]: https://img.shields.io/badge/Cloudflare_Workers-F38020?style=for-the-badge&logo=cloudflareworkers&logoColor=white
[cloudflare-url]: https://developers.cloudflare.com/durable-objects/
[discord-shield]: https://img.shields.io/badge/Discord_Activity-5865F2?style=for-the-badge&logo=discord&logoColor=white
[discord-url]: https://github.com/discord/embedded-app-sdk
