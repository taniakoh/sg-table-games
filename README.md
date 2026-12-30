# SG Table Games

Singapore table games for friends, played inside a Discord call. Mahjong comes first. "SG Table Games" is a working title.

| Path | What it is | Status |
| --- | --- | --- |
| `packages/mahjong` | Singapore mahjong rules, scoring, bots, per-player views | Done |
| `packages/server` | Cloudflare Worker and one Durable Object per table | Milestone 2 |
| `apps/web` | React client | Milestone 2 |
| `packages/chui-niu` | Liar's dice (吹牛) | After mahjong's playtest |

```
npm install
npm test
npm run demo      # prints one hand of mahjong played by four bots
```

- [Games and order](docs/games.md)
- [Mahjong spec](docs/mahjong-spec.md)
- [Milestone 2 brief](docs/milestone-2.md)
- [Mahjong engine guide](packages/mahjong/README.md)
