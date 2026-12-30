# Games

SG Table Games launches with mahjong. Each later game starts only after the one before it has been playtested with friends.

1. **Mahjong.** See the [spec](mahjong-spec.md).
2. **Chui Niu (吹牛), liar's dice.** Planned.
3. **Dai Di.** Maybe.

Not planned: betting games such as Ban Luck, and reaction games such as Heart Attack, where lag decides the winner. Every game uses points only.

## What every game shares

The server handles login, seats, reconnecting, timers, bots, saving and message filtering. It must not contain rules for any one game. A game is a pure package that offers:

| Function | Purpose |
| --- | --- |
| Create | Start a game from house rules, a secure seed and the number of players |
| Legal actions | What a seat may do now |
| Apply | Return a new state and events, or reject the action |
| Timeout action | What to play when a timer runs out |
| View and event filters | Remove everything a seat may not see |
| Bot action | Choose a move from a player's view |
| Next round | Continue after a round ends |

It also states its minimum and maximum players. `packages/mahjong` already offers all of these functions, with a fixed four players.

Do not build a framework ahead of time. Let the server call mahjong through one small adapter, then adjust the interface when Chui Niu arrives.

## Chui Niu: starting rules

Two to six players, five dice each, hidden from everyone else.

1. Everyone rolls. The server rolls, never the client.
2. In turn, players bid on the total across all dice, such as "six 4s". A bid must raise the quantity, or keep the quantity and raise the face.
3. Instead of bidding, the next player may call the bluff. All dice are revealed. If there are at least as many as the bid, the caller loses the round; otherwise the bidder does.
4. The loser starts the next round.

To decide with the group before building:

- [ ] Are 1s wild, and do they stop being wild once somebody bids on 1s?
- [ ] Does the loser drop a die, or lose a point over a fixed number of rounds?
- [ ] Can any player call the bluff, or only the next one?
- [ ] What is the lowest opening bid?
