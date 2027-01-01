# How game bots work

Notes for learning. The first half explains our mahjong bot. The second half explains other ways to make one. The exact rules for each level are in the [spec](mahjong-spec.md#bots).

There are also pages with tiles to tap and a working example of each method. GitHub shows only their code, so download the repo and open [`docs/bots/index.html`](bots/index.html) in a browser.

## Our bot

Ours is a **rule-based** bot, also called a **heuristic** bot. A heuristic is a rule of thumb, like "throw the tile that hurts my hand the least".

It sees only what a person in its seat would see. It asks these questions in order and stops at the first answer:

1. Can I hu? Then hu.
2. Did someone throw a tile I can claim? Claim it if that helps my hand, or pass.
3. Is it my turn? Throw the tile that hurts my hand the least.

### How it knows what hurts

The bot gives its hand a number: how many more useful tiles it needs before it is waiting to hu. Programmers call this number **shanten**. Small is good.

| Number | Meaning |
| --- | --- |
| 2 | Two useful tiles away from waiting |
| 1 | One useful tile away from waiting |
| 0 | Waiting: the next right tile wins |
| -1 | Complete |

The bot pretends to throw each tile, works out the number for what is left, and puts the tile back. Then it throws the tile that gave the smallest number.

Say it holds 2-3 of bamboo and a lone North. Throwing North breaks nothing, so the number stays low. Throwing the 3 breaks up the 2-3, so the number usually goes up. It throws North.

A complete hand still needs enough tai to hu, so every level except Easy adds a penalty when tai is missing.

### The levels

| Level | In one line |
| --- | --- |
| Easy | "I want sets." Forgets about tai and slips often |
| Normal | "I want sets that give me tai." Still slips sometimes |
| Hard | "I want to win, but I don't want to pay for your win." Also works out which throws are risky |
| Steady | Normal without the slips. Plays for someone who lost their connection |

### Where the code is

Read them in this order:

1. [`bot.ts`](../packages/mahjong/src/bot.ts): the questions above, and the slips
2. [`distance.ts`](../packages/mahjong/src/distance.ts): how far a hand is from winning
3. [`hard.ts`](../packages/mahjong/src/hard.ts): how Hard weighs winning against risk

### Names for what it does

- **Greedy search:** take the move that looks best right now.
- **One-step lookahead:** try each move and look only at what comes straight after it.
- **Expected value:** chance × amount. Hard uses it to compare a likely small win with an unlikely big loss.

An example of expected value, with made-up numbers. Hard has a 20% chance to win 30 points, so its hand is worth 0.2 × 30 = 6. One tile keeps that chance but has a 10% chance of costing 40 points, so it costs 0.1 × 40 = 4. The throw scores 6 − 4 = 2. A safe tile that drops the hand's worth to 3 but costs nothing scores 3, so Hard throws the safe tile.

## Other ways to make a bot

### 1. Random

**Idea:** pick any allowed move.

It plays terribly, but it is useful for testing. Random moves reach odd situations that sensible players never do. Our `npm run simulate 200 0.1 1` makes about 1 move in 10 random for this reason.

### 2. Look further ahead (expectimax)

**Idea:** think several turns ahead. "If I throw this, I might draw that, and then I would throw this."

For your own throws, it takes the best choice. For draws, nobody chooses, so it takes the average over every tile that could come. The name comes from those two steps: *expect* (average) and *max* (best).

**The problem:** there are up to 14 kinds of tile to throw and 34 kinds to draw. That is 14 × 34 = 476 possibilities for one turn, and over 100 million for three turns, before counting what the other players do. Real programs skip branches that look poor.

**Different from ours:** our bot looks one step ahead. This looks several.

### 3. Play it out many times (Monte Carlo)

**Idea:** if you cannot work out the answer, try it many times and count.

For each tile it could throw:

1. Guess what the hidden tiles are, in a way that fits what is on the table.
2. Play the rest of the hand quickly with simple bots.
3. Write down the points.
4. Repeat hundreds of times with new guesses.

Then throw the tile with the best average. It is like asking "if I played this hand 500 times, which throw did best?"

**The problem:** it needs much more computing for each move, and bad guesses about the hidden tiles give bad answers. It must guess them. Using the real ones would be cheating.

**A smarter version:** Monte Carlo tree search spends more of its tries on the moves that are doing well. AlphaGo combined it with neural networks to play Go.

### 4. Copy good players (supervised learning)

**Idea:** show a program a huge number of real games. For each turn, it sees the table and guesses what the player threw. When it is wrong, it adjusts itself a little. After enough turns, its guesses look like a good player's.

The program is usually a **neural network**: a very large set of numbers that training adjusts. Nobody writes rules such as "keep dragons". It picks them up from the games.

**The problem:** it needs a lot of games by good players, and it copies their bad habits too.

### 5. Learn by playing itself (reinforcement learning)

**Idea:** practise. The bot plays a huge number of games, often against copies of itself. Moves that lead to good results become more likely, and moves that lead to bad results become less likely.

It can find moves that people do not play, because it is not copying anyone.

**The problem:** it takes the most training. Mahjong also has a lot of luck, so a good throw can still lose, and the bot needs many games to tell good play from good luck. Afterwards it is hard to say why it made a move.

**A real one:** Microsoft's Suphx learned from human games first and then improved by playing itself. It ranked above most human players on Tenhou, a Japanese mahjong site. See [the Suphx paper](https://arxiv.org/abs/2003.13590).

## Side by side

| Method | Who works out how to play | Needs game records | Computing for each move |
| --- | --- | --- | --- |
| Random | Nobody | No | Almost none |
| Rules (ours) | The programmer | No | Little |
| Look further ahead | The programmer and the search | No | A lot |
| Play it out many times | Mostly the tries | No | A lot |
| Copy good players | The training | Yes, many | Some |
| Learn by playing itself | The training | No, but they help | Some |

## Why rules suit this game

- **Cheap:** the server does little work for each move.
- **Easy to fix:** a silly move can be traced to a line of code.
- **Easy to set levels:** add slips for Easy, or defence for Hard.
- **No records needed.**

Monte Carlo would be a natural thing to try for a level above Hard, because the engine can already play whole games between bots. The new work would be guessing the hidden tiles well and keeping each move fast. This is an idea, not a plan.

## Questions to think about

1. Hard holds a poor hand and someone looks ready. Why might it break up its own pair?
2. Why do the slips come from the bot's own tiles and not from a real random number? Hint: think about finding a bug.
3. Why does `npm run compare` play each deal four times, with the tested bot in a different seat each time?
4. A Monte Carlo bot is given the real hidden tiles by mistake. How would you notice?
