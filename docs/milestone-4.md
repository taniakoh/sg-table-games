# Milestone 4: playtest version

A group plays without help, and nobody ruins the game by dropping out.

## Done when

- [ ] A player closes Discord mid-hand, returns and continues.
- [ ] A group finishes a game without help.

Both need real people. Automated tests cover the same behaviour first.

## Hosts and house rules

- The host is whoever has been at the table longest, seated or not. If the host is gone for 30 seconds, the next person takes over.
- Only the host changes the rules, and only before the first hand. Everyone sees them in the lobby and can open them during the game.
- The options are the ones in the spec. The engine lists its own in `RULE_OPTIONS`; timers belong to the server.
- Anyone with a seat can press Start.

## Leaving and returning

- A dropped player's seat is held for 30 seconds, then a bot plays it. They get it back the moment they return.
- In the lobby, a seat is freed after the same 30 seconds.
- A phone can lose its signal without closing the connection. The server treats 75 seconds of silence as a drop, counted from when it last heard anything. Browsers slow pings to one a minute in background tabs, so a shorter limit would drop people who are still there.
- When everyone is gone, the clock stops. The table is kept for 10 minutes, then closed. If Discord itself ends the session, the next launch is a new table.
- Someone who arrives mid-game can ask for a bot's seat, and gets it when the next hand starts, with the bot's points.

## Screens

- Final result: ranking, points won and lost, the biggest hand, Play again and Back to lobby.
- Portrait: opponents in a strip, the hand in two rows of seven.
- Discord's small floating window: whose turn it is and the timer.

## Not in this milestone

Sound, animation, final art, public release, Chui Niu.
