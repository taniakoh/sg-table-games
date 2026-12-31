# SG Table Games

![SG Table Games. Mahjong tiles, playing cards and red dice are scattered around the title.](docs/listing/cover.png)

Singapore mahjong for four, played in your Discord call. Draw flowers and animals, build your hand and race your friends to call hu. Play by your own house rules, and let bots take any empty seats.

| Path | What it is | Status |
| --- | --- | --- |
| `packages/mahjong` | Singapore mahjong rules, scoring, bots, per-player views | Done |
| `packages/server` | Cloudflare Worker and one Durable Object per table | Built |
| `apps/web` | React client | Playable |
| `packages/chui-niu` | Liar's dice (吹牛) | After mahjong's playtest |

```
npm install
npm test
npm run demo      # prints one hand of mahjong played by four bots
npm run dev       # runs the server on http://localhost:8790
npm run web       # in a second terminal: the client on http://localhost:5173
npm run play      # or watch four automated players finish a hand
```

- [Games and order](docs/games.md)
- [Mahjong spec](docs/mahjong-spec.md)
- [Milestone 2 brief](docs/milestone-2.md)
- [Milestone 3 brief](docs/milestone-3.md)
- [Milestone 4 brief](docs/milestone-4.md)
- [Milestone 5 brief](docs/milestone-5.md)
- [Milestone 6 brief](docs/milestone-6.md)
- [Discord setup](docs/discord-setup.md)
- [Mahjong engine guide](packages/mahjong/README.md)
- [Server guide](packages/server/README.md)
- [Client guide](apps/web/README.md)

## Credits

The sounds of tiles being discarded and claimed are edited from the [Free Sound Mahjong Sound Pack](https://t-studio-tst.itch.io/free-sound-mahjong-sound-pack) by **みんなの創作支援サイトTスタ/T-STUDIO**, who keeps the copyright. Thank you! [Terms and changes made](apps/web/public/sounds-licence.txt).
