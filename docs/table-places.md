# Table places: design

Agreed on 31 December 2026, not built yet. Build it after the milestone 6 group game and before the next change to the table's layout, which is when it pays off. If no layout changes are planned, skip it. Players should notice no difference. The pull request that builds it deletes this file, once the web README covers the same ground.

## Why

Animations need to know where things lie: where a thrown tile sets off, where a finished set lands. Each one searches the page by class name, such as `.player.far .rack .tile:last-child`. When a class or its position changes, nothing complains and an animation silently stops or goes wrong. That is how your own finished sets once failed to fly home (`00b52a5`).

Three smaller problems come with it:

- The order of the four sides is written out in `Table.tsx`, `Seat.tsx`, `Callout.tsx`, `Draw.ts` and `Dice.tsx`, and `Deal.tsx` has its own version.
- The cut-in and the throw each measure the whole table on every change, and the hand is measured again for sorting. The draw waits a millisecond only so that it does not spoil those measurements.
- Some searches cover the whole page, including the fading picture of the previous screen from `Leaving.tsx`. A new hand 0.2 seconds after a win crashed the deal this way in a browser check. Real players are very unlikely to hit it.

## The design

**Table places** is one module in `apps/web/src` that knows which side a seat is on, finds things on the table, and remembers where they lay before a change.

- **Ask by game name:** a player's last tile, set or portrait, a tile in your hand, the newest discard, the sign in the middle.
- **Class names stay, but only here.** The page itself does not change.
- **It hands back** the real element for now, and saved positions for before. Each animation still decides how to move.
- **It measures once per change**, straight after the table is drawn and before anything moves. The cut-in, throw and sort share the result, and the millisecond's wait goes.
- **It looks only inside the live table**, never the whole page.
- **Near, right, far and left are called sides**, because "place" now means where something lies.

It serves the cut-in, throw, draw, sort, deal, dice and bonus tiles. The sign (`Sign.ts`), the zoom (`Zoom.tsx`) and how tiles fly and land (`fly.ts`, `land.ts`) stay as they are.

## Tests

- **Every place can be found.** Add `happy-dom`, a development-only package, for this one test file. Draw real hands from all four seats and check that each place is found and holds the right tile or set.
- **Only the live table is used.** Put a fading copy beside it and check that the copy is ignored.
- **Positions match,** in a temporary browser check that stays out of the pull request, because `happy-dom` has no layout. Play the same hands through old and new code and compare where every tile starts and lands. Run the old code several times first, because two runs of it can differ. Include a hand that starts 0.2 seconds after a win.

If a position differs from today's, treat it as a mistake and fix it. If today's is clearly the wrong one, ask before changing how anything looks.

## Building it

One pull request into `main`, in three commits that each leave the game working:

1. The module, its tests and the four sides, used by the draw, deal, dice and bonus tiles.
2. One shared measurement for the cut-in, throw and sort, without the millisecond's wait.
3. The web README, and entries for table places and sides in `CONTEXT.md`.

## Looked at and left for later

**What shows over the table.** The dice, the deal, the cut-in and the points take turns, and `App.tsx` keeps that order in about 25 lines with no tests for the handovers. We thought about moving them into a module of their own and decided to wait, because it would mostly move code that works. Do it when something new has to take its turn over the table. Keep it to one pure function that takes what is showing and the table changes, and returns what shows next. Leave timings in each animation.
