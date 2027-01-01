# Words we use in the code

What players read uses Singapore terms; see `docs/milestone-6.md`. These are names for parts of the code.

**Table changes**: the module that says what just happened at the table, as a list of facts such as "Ann made a pong" (`apps/web/src/changes.ts`). It remembers the last live view, so nothing else has to. It never says what to show or play.

**Live view**: a view that arrived while the connection was up. After a drop the last one stays on the screen, but it no longer counts as what came before.

**Drop**: a lost connection. Whatever happened during one is old news when you come back.

**Call**: a chi, pong, gang or hu that someone just made. The code says `called`.

**Cut-in**: the strip that crosses the table to show a call.

**Tied**: a hand that ended with no winner. The spec calls it a drawn hand; the code says `tied`, because `drew` is about taking a tile.

**Table places**: the module that knows where things lie on the table (`apps/web/src/places.ts`): a player's last tile, the newest discard, the sign in the middle. It also remembers where the tiles lay before the last change. Animations ask it, and decide for themselves how to move.

**Side**: near, right, far or left, seen from your seat. You are near, and the next to play is on your right. A **place** is where something lies, not where somebody sits.

**Ask**: what the table wants from you now: take a tile, or play your turn (`apps/web/src/ask.ts`). There is none while it waits for somebody else.

**Table keeper**: the module that runs a table: who holds a seat, when a bot steps in, what waits during a pause and when the clock stops (`packages/server/src/keeper.ts`). It is a function, with no sockets, storage or clock of its own. It is not called "table rules", because `rules` means the house rules.

**Gone**: somebody with no connection to the table, whether it dropped or they closed the game. Their seat is held for a while in case they come back. **Left** is only for somebody who has given up their seat.
