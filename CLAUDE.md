# SG Table Games

Singapore table games as one Discord Activity, starting with mahjong. Read `docs/games.md` for the plan, `docs/mahjong-spec.md` for the product and `docs/milestone-3.md` for the current work. If the spec disagrees with the engine's tests, ask.

## Commands

- `npm test` and `npm run typecheck` at the root run every package. Both must pass before a commit.
- `npm run simulate 200 0.1 1` plays 200 bot games and checks that tiles and points are conserved. Run it after any engine change.

## Architecture rules

- Each game is its own package under `packages/`. The server holds no rules for any one game; see `docs/games.md`.
- Build only the current milestone. Do not start Chui Niu or a general game framework early.
- Game packages stay pure: no network, timers, Discord code or unseeded randomness, and no runtime dependencies. `apply` never changes its input.
- The server is the only authority. The client draws the view it is sent and sends actions from `view.legal`; it holds no game rules.
- Never send `GameState`, the seed or an unfiltered event to a client. Use `viewFor` and `eventFor`.
- Take a player's seat from their session, never from a message.
- Bots receive a `PlayerView`, like a person does.
- Points only. No real money, cash-out or buying points.
- Names, art and sounds must be original or openly licensed. Do not copy MahjongLeh or any other game.

## Conventions

- TypeScript strict, ES modules, relative imports end in `.js`.
- The engine is consumed as TypeScript source, so bundlers and `tsx` need no build step.
- Any new or changed rule needs a test in `packages/mahjong/test` and an entry in the engine README if the spec does not cover it.
- Never commit secrets. The Discord client secret belongs in `.dev.vars` locally and in Wrangler secrets when deployed.
