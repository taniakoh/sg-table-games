# How game bots work

Notes for learning. Each part has a GIF to watch, then the same thing in steps and in code. Read them in order, because each part uses the one before.

1. [Count how far you are from winning](#1-count-how-far-you-are-from-winning)
2. [Rules: our bot](#2-rules-our-bot)
3. [Look ahead](#3-look-ahead)
4. [Many tries](#4-many-tries)
5. [Copy good players](#5-copy-good-players)
6. [Practise: reinforcement learning](#6-practise-reinforcement-learning)
7. [Which one is best?](#7-which-one-is-best)

Every bot answers one question: **I have 14 tiles, so which one do I throw?** In code, that is one function. A hand goes in and a tile comes out.

The examples leave out tai, flowers, chi and pong to stay simple. Our real bots handle all of those.

## 1. Count how far you are from winning

You look at your tiles and feel "close" or "still far". A computer can't feel that, so it needs a number.

![A hand of 13 tiles is sorted into three sets, half a set and a pair while the number drops from 8 to 0](bots/count.gif)

Start at 8, then take off:

- **2** for each set
- **1** for each half-made set, which is two tiles that need a third
- **1** for a pair

The hand in the GIF: 8 − 2 − 2 − 2 − 1 − 1 = **0**.

| Number | Meaning |
| --- | --- |
| 2 | You need two good tiles before you are waiting to hu |
| 1 | You need one good tile before you are waiting |
| 0 | You are waiting. The next right tile wins |
| -1 | You have won |

**Small is good.** Programmers call this number **shanten**.

One catch: the same tiles can often be split in more than one way. 2-3-4-4 can be a set (2-3-4) and a loose 4, or half a set (2-3) and a pair (4-4). The code tries every split and keeps the smallest number.

## 2. Rules: our bot

![The bot lifts each of 14 tiles in turn. Every throw gives 1 except North, which gives 0, so it throws North](bots/rules.gif)

1. Take one tile out of the hand, as if you threw it.
2. Count the number for the 13 that are left.
3. Put the tile back.
4. Do this for every tile.
5. Throw the tile that gave the smallest number.

```js
function chooseThrow(hand) {
  let best = null, bestNumber = Infinity     // nothing found yet
  for (const tile of hand) {                 // step 4: for every tile
    const rest = without(hand, tile)         // step 1: take it out
    const number = howFar(rest)              // step 2: count
    if (number < bestNumber) {               // smaller than any so far?
      best = tile                            // then remember this tile
      bestNumber = number
    }
  }
  return best                                // step 5
}
```

Step 3 needs no line of its own, because `without` makes a copy and leaves the real hand alone.

If two throws give the same number, the bot throws the tile with the least around it. A lone wind goes before a 5 that sits next to a 6.

This is a **rule-based** or **heuristic** bot. A heuristic is a rule of thumb. A person wrote the rule "throw what hurts least", and the computer only follows it.

### How the levels differ

All of them hu whenever they can.

| Level | What changes |
| --- | --- |
| Easy | Uses the number above, so it forgets about tai. Slips often |
| Normal | Adds a penalty to the number when the hand is short of tai. Still slips sometimes |
| Hard | Turns everything into points: what the hand may win, minus what the throw may cost |
| Steady | Normal without the slips. Plays for someone who lost their connection |

Here is how Hard thinks, with made-up numbers. Its hand has a 20% chance to win 30 points, so it is worth 0.2 × 30 = **6**. One tile keeps that chance, but has a 10% chance of costing 40 points: 0.1 × 40 = **4**. That throw scores 6 − 4 = **2**. A safe tile spoils the hand a bit, so the hand is worth only 3, but it costs nothing. That throw scores **3**, so Hard plays safe. This is called **expected value**: chance × amount.

The real code, in the order to read it: [`bot.ts`](../packages/mahjong/src/bot.ts), [`distance.ts`](../packages/mahjong/src/distance.ts), then [`hard.ts`](../packages/mahjong/src/hard.ts). The [spec](mahjong-spec.md#bots) has the exact rules for each level.

## 3. Look ahead

Sometimes two throws give the same number, but one is clearly better.

![Throwing the 2 of characters leaves 8 winning tiles. Throwing the 5 leaves 4. Looking 3 draws ahead means checking about 60 million hands](bots/look-ahead.gif)

1. Pretend to throw a tile.
2. Go through every tile you might draw next.
3. Count how many of them win.
4. Throw the tile with the best chance.

In the GIF, throwing the 2 wins with 8 of the 122 hidden tiles, and throwing the 5 wins with only 4.

To look further, do the same thing again from each hand you might end up with:

```js
function chanceToHu(hand, drawsLeft) {
  let chance = 0
  for (const draw of everyHiddenTile) {
    const next = add(hand, draw)
    let value = 0
    if (isHu(next)) value = 1                                 // this draw wins
    else if (drawsLeft > 1)
      value = bestOf(everyThrow(next), rest => chanceToHu(rest, drawsLeft - 1))
    chance += value / everyHiddenTile.length
  }
  return chance
}
```

Two ideas to notice:

- **The function calls itself.** To know the chance with 2 draws left, it asks for the chance with 1 draw left. This is **recursion**.
- **Average for luck, best for choices.** You can't choose your draw, so it averages over all of them. You can choose your throw, so it takes the best. That gives the method its name, **expectimax**: *expect* means average, *max* means best.

**The problem:** each extra draw makes the work a few hundred times bigger. For the hand in the GIF, looking 1 draw ahead checks 374 hands, 2 draws checks 137,520, and 3 draws checks about 60 million. It also ignores what the other players do.

## 4. Many tries

Looking at everything is too much work. So don't. Try it out many times and see what usually happens.

![The bot guesses the hidden hands, plays to the end and writes down the points. After 300 tries, throwing the 2 has the best average](bots/many-tries.gif)

1. Pick a tile to test.
2. **Guess** the hidden tiles: deal random ones from those you can't see.
3. Throw the tile, and let simple bots play this pretend hand to the end.
4. Write down the points.
5. Repeat with a new guess each time, then work out the average.
6. Do this for every tile you could throw. Throw the one with the best average.

```js
function chooseThrow(hand) {
  return bestOf(hand, (tile) => {            // step 6
    let total = 0
    for (let i = 0; i < 300; i++) {          // step 5
      const table = guessHiddenTiles(hand)   // step 2
      total += playToTheEnd(table, tile)     // steps 3 and 4
    }
    return total / 300
  })
}
```

**Why so many?** Any single try can be luck. In the GIF, throwing the 5 lost a point on its first try, but after 300 tries its average was +3.5. Luck goes both ways, so over many tries it mostly cancels out.

This is the **Monte Carlo** method, named after the casino.

**The problem:** it plays hundreds of hands to choose one throw. The guesses must also be fair. Using the real hidden tiles would be cheating.

## 5. Copy good players

From here on, nobody writes a rule for which tile to throw. The bot **learns** it.

![A student bot gives every tile 7%. The teacher throws East, so East goes up to 9.2%. After 1,000 turns it agrees with the teacher 94% of the time](bots/copy.gif)

1. Show the bot a hand from a real game.
2. It **guesses**: a chance for each tile.
3. **Check** what the player really threw.
4. **Adjust** the bot so that tile gets a slightly bigger chance next time.
5. Repeat with thousands of turns.

```js
for (const turn of turnsByGoodPlayers) {
  const guess = brain.predict(turn.hand)     // step 2
  brain.adjust(guess, turn.thrown)           // steps 3 and 4
}
```

This is **supervised learning**, because there is a right answer to check against.

### What is inside the brain?

Just numbers. The brain in the GIF has five, one for each thing it can notice about a tile:

| What it notices | Its number starts at | After learning |
| --- | --- | --- |
| It has a twin | 0 | Well below 0: keep it |
| A tile sits right beside it | 0 | Well below 0: keep it |
| A tile sits one gap away | 0 | Well below 0: keep it |
| It is a wind or dragon | 0 | Depends on the other four |
| It is a 1 or a 9 | 0 | Above 0: throw it |

**Predict** adds up the numbers that fit a tile. That total is the tile's score, and a higher score means "more likely to throw".

Scores then become chances. Raise *e* (about 2.718) to each score, and divide by the total. Say there are three tiles:

| | Tile A | Tile B | Tile C |
| --- | --- | --- | --- |
| Score at first | 0 | 0 | 0 |
| *e* to the score | 1 | 1 | 1 |
| **Chance** | **33%** | **33%** | **33%** |
| Score after adjusting A | 0.5 | 0 | 0 |
| *e* to the score | 1.65 | 1 | 1 |
| **Chance** | **45%** | **27%** | **27%** |

A went up, so the others had to come down. This step is called **softmax**.

**Adjust** looks at the tile the teacher threw and asks "what does it have that the others don't?" The teacher threw a lone East, so the numbers for twins and neighbours go down a little and the number for winds goes up a little. This happens after every turn. Nobody ever says "keep your pairs", but the number for twins keeps falling because the teacher rarely throws them.

Real bots use a **neural network**. It works the same way, but with millions of numbers, and it finds out for itself what is worth noticing.

**The problem:** it needs a lot of games by good players, and it copies their mistakes too. In the GIF, the teacher is our own rule bot, because we have no records of people's games.

## 6. Practise: reinforcement learning

Now take the teacher away. There are no right answers to check. The bot only finds out **how the hand ended**.

![A bot plays a hand that ends 2 steps closer to winning, so its throws become more likely. Over 2,000 hands its results climb most of the way to the rule bot](bots/practise.gif)

It has the same brain as in part 5, with five numbers that start at 0. What changes is how it learns:

1. **Play a whole hand.** For each throw, pick a tile by chance. A tile with 20% gets thrown one time in five.
2. **Score the hand.** Here the score is how many steps closer to winning it got. In the GIF that is +2.
3. **Compare with usual.** Take away the score it usually gets: 2 − 0 = **+2**. Call this the surprise.
4. **Adjust every throw in that hand.**
   - Surprise above 0: make those throws a little more likely.
   - Surprise below 0: make them a little less likely.
5. **Repeat**, thousands of times.

```js
let usual = 0
for (let i = 0; i < 2000; i++) {
  const hand = deal()
  const moves = []
  while (!hand.over) {                         // step 1: play
    const chances = brain.predict(hand)
    const tile = pickByChance(chances)
    moves.push({ chances, tile })              // remember what it did
    hand.throwThenDraw(tile)
  }
  const surprise = hand.score - usual          // steps 2 and 3
  for (const move of moves)
    brain.adjust(move, surprise)               // step 4
  usual += surprise * 0.02                     // "usual" slowly catches up
}
```

It is like training a dog. You don't explain the trick. You reward the good tries.

### Questions you may have

**How can it blame every throw? Some of them were fine.**
It can't tell which ones mattered, so it rewards or blames them all. One hand teaches almost nothing: in the GIF, the first throw only goes from 7.1% to 7.5%. But a good throw turns up in more good hands than bad ones. Over thousands of hands its rewards add up, and the luck cancels out. This is the same idea as in part 4.

**Why pick by chance and not always throw its favourite?**
If it only ever threw its favourite, it would never find out that another tile is better. Trying other things is called **exploring**.

**Why compare with "usual"?**
Say it has become good and usually scores +3. A hand that scores +1 is now a bad hand, even though +1 is above 0. Without "usual", it would be rewarded for playing badly.

**What did it learn?**
In the last part of the GIF, it sees its first hand again. At the start every tile had 7%. Now Fa Cai, a lone dragon that fits with nothing, has 74%. Nobody told it that.

**How is this different from part 5?**

| | Copy good players | Practise |
| --- | --- | --- |
| Learns from | The right answer for each throw | Only how the whole hand ended |
| Needs | Records of good games | Nothing but the game itself |
| Speed | Learns something clear from every turn | Slower, because most of each result is luck |
| Can beat its teacher? | Not usually | Yes, there is no teacher to hold it back |

Microsoft's mahjong bot [Suphx](https://arxiv.org/abs/2003.13590) does both. It copied people first, then practised against itself, and ranked above most human players on Tenhou, a Japanese mahjong site.

**The problem:** it takes the most training, and afterwards it is hard to say why a big network made a move.

## 7. Which one is best?

| Method | Who does the thinking | When |
| --- | --- | --- |
| Rules (ours) | The programmer | While writing the code |
| Look ahead, many tries | The computer | During the game, on every throw |
| Copy, practise | The computer | Before the game, in training |

There is also the **random** bot, which throws anything. It plays terribly, but it gets into odd situations that find bugs. Our `npm run simulate 200 0.1 1` makes about 1 move in 10 random for this reason.

Rules suit this game for now. They are quick, a silly move can be traced to a line of code, and the levels are easy to set. For a level above Hard, many tries would be the natural thing to try next, because the engine can already play whole games between bots. This is an idea, not a plan.

## Questions to think about

1. Hard holds a poor hand and someone looks ready. Why might it break up its own pair?
2. Our bots' slips are worked out from the bot's own tiles, not from a real random number. Why? Hint: think about finding a bug.
3. `npm run compare` plays each deal four times, with the tested bot in a different seat each time. Why? Hint: see part 4.
4. In part 6, what would happen if the score was only "did I win the hand?" and the bot almost never won at the start?

## Making the GIFs

The scenes are in [`bots/gifs.js`](bots/gifs.js). Every number in them comes from a small bot that really plays and learns, in [`bots/mahjong.js`](bots/mahjong.js). To record them again after a change, with Chrome installed, run `node docs/bots/make-gifs.mjs`. Add names, such as `practise`, to record only some.
