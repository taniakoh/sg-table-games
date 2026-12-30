# Void Deck Mahjong

Your void deck table, now on Discord. Singapore mahjong for four friends, with bots for empty seats.

| Path | What it is | Status |
| --- | --- | --- |
| `packages/engine` | Rules, scoring, bots, per-player views | Done |
| `packages/server` | Cloudflare Worker and one Durable Object per table | Milestone 2 |
| `apps/web` | React client | Milestone 2 |

```
npm install
npm test
npm run demo      # prints one hand played by four bots
```

- [Product spec](docs/spec.md)
- [Milestone 2 brief](docs/milestone-2.md)
- [Engine guide](packages/engine/README.md)
