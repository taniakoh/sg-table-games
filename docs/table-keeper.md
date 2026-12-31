# Table keeper: design

Agreed on 31 December 2026, not built yet. Build it after the milestone 6 group game and before milestone 7. Players should notice no difference. The pull request that builds it deletes this file, once the server README covers the same ground.

## Why

`packages/server/src/table.ts` does two jobs. It runs the table: who holds a seat, when a bot steps in, what waits during a pause, and when the clock stops. It also deals with Cloudflare: sockets, saving and the alarm. The first job reads the clock in 13 places, so most of it can only be tested on a real server with real waits.

No known bug is behind this. The gain is safer changes and easier tests.

## The design

The **table keeper** is a pure module that keeps the seats, the clock and the pause. It is not called "table rules", because `rules` already means the house rules.

- **A function.** The table, what happened and the time go in. The new table, the messages to send and the next time to wake come out. It never changes its input, like the engine's `apply`.
- **Connections stay with the Durable Object.** One person can have two, and a dead one can look open. It reports that someone arrived, or when they were last heard from and whether they closed the game. The keeper decides what that means for their seat.
- **The keeper decides who is told what**, and builds each message through `game.ts`, so hidden tiles are filtered in one place. The Durable Object only delivers.
- **Chance is passed in, like the time.** That covers bot delays, the pause and the shuffle. The live server keeps its secure source, and tests use fixed values.
- **The keeper reaches the game only through `game.ts`**, as the server does now.

Login, the Discord session check, sockets, storage and the alarm stay in the Durable Object. Most of milestone 7's server work, such as who may join and connection limits, belongs there too.

## What must not change

- Nobody is sent hidden tiles, the seed or an unfiltered event. During a pause, no answer or delay gives away the result.
- The saved table keeps its exact shape, so the old and new versions can load each other's tables.

## Tests

- **Move to a made-up clock:** seats, hosts, holds, bots stepping in, agreeing to show hands, and time limits.
- **Keep on a real server:** login and refused messages, full games with the hidden-tile check, and one test each for a reload, a restart, a dead connection and the pause giving nothing away.
- **Add a few for awkward timing**, such as someone dropping as their time runs out, or the last person leaving during the pause. If one finds a bug, fix it separately.

## Building it

One pull request into `main`, in three commits that each leave the game working:

1. Pass the time and chance in, with the code still in `table.ts`.
2. Move it into the table keeper, with new tests and an entry in `CONTEXT.md`.
3. Move the old tests across and delete duplicates. Before deleting a test, break the code on purpose and check that another test notices. Also correct the server README: a bot playing for someone who dropped is `steady`, not `normal`.

Before the old code goes, play thousands of random sessions through old and new, with the same clock and shuffles: joins, drops, moves and time passing. Every message, saved table and wake-up time must match. This check is temporary and stays out of the pull request.

## Releasing it

Merging to `main` deploys at once and restarts live tables. Merge when nobody is playing, then play one hand in Discord.
