# How game bots work

These are notes for learning. Each part has a GIF to watch, then the same thing in steps and in code. Read the parts in order, because each one uses the one before.

1. [Count how far you are from winning](#1-count-how-far-you-are-from-winning)
2. [Follow rules](#2-follow-rules)
3. [Look ahead](#3-look-ahead)
4. [Play it out many times](#4-play-it-out-many-times)
5. [Copy good players](#5-copy-good-players)
6. [Practise](#6-practise)
7. [Compare the methods](#7-compare-the-methods)

Every bot answers the question "I have 14 tiles, so which one do I throw?" In code, that is one function. It takes a hand and returns a tile.

The examples leave out tai, flowers, chi and pong. Our real bots handle all of those.

## 1. Count how far you are from winning

You can look at your tiles and tell that you are close. A computer needs a number. Programmers call that number **shanten**.

Shanten is how many more good tiles you need before you are waiting to hu. It works like a countdown, so a smaller number is better.

| Shanten | Meaning |
| --- | --- |
| 2 | You need two good tiles before you are waiting to hu |
| 1 | You need one good tile before you are waiting to hu |
| 0 | You are waiting to hu. The next right tile wins |
| -1 | You have won |

### Count it by hand

To hu you need 4 sets and a pair. Take this hand:

🀇🀈🀉 🀑🀒 🀕🀖🀗 🀞🀞🀞 🀡🀡

1. Find the sets. 🀇🀈🀉, 🀕🀖🀗 and 🀞🀞🀞 make 3 sets.
2. Find the pair. 🀡🀡 is a pair.
3. Look at what is left. 🀑🀒 is almost a set. It needs 🀐 or 🀓.
4. Ask whether you are already waiting. Drawing 🀐 or 🀓 gives you 4 sets and a pair, so you are.

You need no more good tiles to get to waiting, so this hand is 0 shanten.

Now change one 🀡 to 🀃:

🀇🀈🀉 🀑🀒 🀕🀖🀗 🀞🀞🀞 🀡 🀃

Drawing 🀐 gives you a 4th set, but you still can't hu without a pair. You need one good tile first, such as another 🀡. Then you throw 🀃 and you are waiting. This hand is 1 shanten.

### Try it yourself

What is the shanten of this hand?

🀌🀍🀎 🀐🀐🀐 🀙🀚🀛 🀝🀞 🀁 🀆

<details>
<summary>Answer</summary>

It is 1 shanten. You have 3 sets, and 🀝🀞 is almost a set, but you have no pair. Draw another 🀁 and you have a pair. Throw 🀆, and you are waiting for 🀜 or 🀟.

</details>

### How the code counts

The code gets the same number by subtracting.

![A hand of 13 tiles is sorted into three sets, half a set and a pair while the number drops from 8 to 0](bots/count.gif)

Start at 8, then take off:

- 2 for each set
- 1 for each half-made set, which is two tiles that need a third
- 1 for a pair

The hand in the GIF gives 8 − 2 − 2 − 2 − 1 − 1 = 0. The practice hand gives 8 − 2 − 2 − 2 − 1 = 1.

You can often split the same tiles in more than one way. 2-3-4-4 can be a set (2-3-4) and a loose 4. It can also be half a set (2-3) and a pair (4-4). The code tries every split and keeps the smallest number.

## 2. Follow rules

This is how our own bots work.

![The bot lifts each of 14 tiles in turn. Every throw gives 1 except North, which gives 0, so it throws North](bots/rules.gif)

1. Take one tile out of the hand, as if you threw it.
2. Count the number for the 13 tiles that are left.
3. Put the tile back.
4. Do this for every tile.
5. Throw the tile that gave the smallest number.

```js
function chooseThrow(hand) {
  let best = null, bestNumber = Infinity     // nothing found yet
  for (const tile of hand) {                 // step 4, for every tile
    const rest = without(hand, tile)         // step 1, take it out
    const number = howFar(rest)              // step 2, count
    if (number < bestNumber) {               // smaller than any so far?
      best = tile                            // then remember this tile
      bestNumber = number
    }
  }
  return best                                // step 5
}
```

Step 3 has no line of its own. `without` makes a copy, so the real hand never changes.

If two throws give the same number, the bot throws the tile with the least around it. A lone wind goes before a 5 that sits next to a 6.

### Try it yourself

You have 14 tiles. Which one do you throw, and what is the shanten after that?

🀇🀈🀉 🀑🀒 🀖🀗🀘 🀜🀝🀞 🀀🀀 🀂

<details>
<summary>Answer</summary>

Throw 🀂. Then you have 3 sets, a pair and 🀑🀒. You are waiting for 🀐 or 🀓, so the hand is 0 shanten.

| Throw | What happens | Shanten after |
| --- | --- | --- |
| 🀂 | Nothing breaks | 0 |
| 🀒 | You no longer have a start on the 4th set | 1 |
| 🀀 | The pair breaks | 1 |
| 🀈 | A full set breaks | 1 |

</details>

### What this method is called

Shanten and **greedy** are two different things. Shanten is the number. Greedy is how the bot uses it. A greedy bot takes the throw that looks best now and does not plan further ahead.

This is a **rule-based** bot, also called a **heuristic** bot. A heuristic is a rule of thumb. Here the rule is "throw the tile that hurts the hand least". A person wrote that rule and the computer follows it.

### How the levels differ

Every level calls hu whenever it can.

| Level | What changes |
| --- | --- |
| Easy | Uses the number above, so it forgets about tai. It slips often |
| Normal | Adds a penalty to the number when the hand is short of tai. It slips less often |
| Hard | Works in points. It takes what the hand may win and subtracts what the throw may cost |
| Steady | Plays like Normal without the slips. It plays for someone who lost their connection |

Here is an example of how Hard chooses, with made-up numbers.

| | Risky tile | Safe tile |
| --- | --- | --- |
| What the hand is worth after the throw | 20% chance of 30 points = 6 | 10% chance of 30 points = 3 |
| What the throw may cost | 10% chance of 40 points = 4 | 0 |
| Score | 6 − 4 = 2 | 3 − 0 = 3 |

The safe tile scores more, so Hard throws it. Multiplying a chance by an amount gives the **expected value**.

To read the real code, start with [`bot.ts`](../packages/mahjong/src/bot.ts), then [`distance.ts`](../packages/mahjong/src/distance.ts), then [`hard.ts`](../packages/mahjong/src/hard.ts). The [spec](mahjong-spec.md#bots) has the exact rules for each level.

## 3. Look ahead

Sometimes two throws give the same number, but one leaves you more ways to win.

![Throwing the 2 of characters leaves 8 winning tiles. Throwing the 5 leaves 4. Looking 3 draws ahead means checking about 60 million hands](bots/look-ahead.gif)

1. Pretend to throw a tile.
2. Go through every tile you might draw next.
3. Count how many of them win.
4. Do this for every tile you could throw, and throw the one with the best chance.

In the GIF, 122 tiles are hidden. After throwing the 2, 8 of them win. After throwing the 5, only 4 win.

To look further, do the same again for each hand you might end up with.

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

The function calls itself. To work out the chance with 2 draws left, it first works out the chance with 1 draw left. This is **recursion**.

You can't choose what you draw, so the function averages over every draw. You can choose what you throw, so it takes the best throw. The method is called **expectimax**, where "expect" means the average and "max" means the best.

The drawback is the amount of work. For the hand in the GIF, looking 1 draw ahead checks 374 hands. Looking 2 draws ahead checks 137,520, and 3 draws takes about 60 million. This version also ignores the other players.

## 4. Play it out many times

Checking every possible draw takes too long. This method plays a few hundred pretend hands and uses the average result.

![The bot guesses the hidden hands, plays to the end and writes down the points. After 300 tries, throwing the 2 has the best average](bots/many-tries.gif)

1. Pick a tile to test.
2. Guess the hidden tiles by dealing random ones from those you can't see.
3. Throw the tile, and let simple bots play this pretend hand to the end.
4. Write down the points.
5. Repeat 300 times with a new guess each time, then work out the average.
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

It needs many tries because any single try can be luck. In the GIF, the first try of throwing the 5 loses a point. After 300 tries, that throw averages +3.5. Good luck and bad luck mostly cancel out over many tries.

This is the **Monte Carlo** method, named after the casino.

The drawback is that it plays hundreds of hands to choose one throw. The guesses must also be fair. A bot that used the real hidden tiles would be cheating.

## 5. Copy good players

In this part and the next, nobody writes a rule for which tile to throw. The bot learns which one.

![A student bot gives every tile 7%. The teacher throws East, so East goes up to 9.2%. After 1,000 turns it agrees with the teacher 94% of the time](bots/copy.gif)

1. Show the bot a hand from a real game.
2. The bot guesses by giving each tile a chance of being thrown.
3. Check which tile the player threw.
4. Adjust the bot so that it gives that tile a slightly bigger chance next time.
5. Repeat with thousands of turns.

```js
for (const turn of turnsByGoodPlayers) {
  const guess = brain.predict(turn.hand)     // step 2
  brain.adjust(guess, turn.thrown)           // steps 3 and 4
}
```

This is **supervised learning**. Every guess has a right answer to check against.

### What the brain is

The brain is a list of numbers. The one in the GIF has five numbers, one for each thing it checks about a tile. They all start at 0.

| What it checks | After learning |
| --- | --- |
| Does it have a twin? | Well below 0, so it keeps the tile |
| Is there a tile right beside it? | Well below 0, so it keeps the tile |
| Is there a tile one gap away? | Well below 0, so it keeps the tile |
| Is it a wind or dragon? | Above or below 0, depending on the other four |
| Is it a 1 or a 9? | Above 0, so it throws the tile |

`predict` adds up the numbers that fit a tile. The total is the tile's score. A tile with a higher score is more likely to be thrown.

To turn scores into chances, raise *e* (about 2.718) to each score, then divide by the total. This step is called **softmax**. Here is an example with three tiles.

| | Tile A | Tile B | Tile C |
| --- | --- | --- | --- |
| Score at first | 0 | 0 | 0 |
| *e* to the score | 1 | 1 | 1 |
| Chance | 33% | 33% | 33% |
| Score after adjusting A | 0.5 | 0 | 0 |
| *e* to the score | 1.65 | 1 | 1 |
| Chance | 45% | 27% | 27% |

A's chance went up, so the other two went down.

`adjust` compares the tile the teacher threw with the other tiles in the hand. In the GIF the teacher threw a lone East. East has no twin and no neighbours, so the numbers for twins and neighbours go down a little. East is a wind, so the number for winds goes up a little.

This happens after every turn. The teacher rarely throws one of a pair, so the number for twins keeps going down. That is how the bot learns to keep pairs.

Stronger bots use a **neural network**, which has thousands or millions of numbers. It also learns for itself what to check about a tile.

The drawback is that the bot needs many games by good players, and it copies their mistakes too. We have no records of people's games, so the teacher in the GIF is our own rule bot.

## 6. Practise

Here there is no teacher and no right answer for each throw. The bot only finds out how the whole hand ended. This is **reinforcement learning**.

![A bot plays a hand that ends 2 steps closer to winning, so its throws become more likely. Over 2,000 hands its results climb most of the way to the rule bot](bots/practise.gif)

The brain is the same as in part 5, with five numbers that start at 0. The bot learns in a different way.

1. Play a whole hand. For each throw, pick a tile by chance. A tile with a 20% chance gets thrown one time in five.
2. Score the hand. Here the score is how many steps closer to winning it got. In the GIF that is +2.
3. Subtract the score the bot usually gets. In the GIF that is 2 − 0 = +2. The code calls this the surprise.
4. Adjust every throw in that hand. If the surprise is above 0, those throws become a little more likely. If it is below 0, they become a little less likely.
5. Repeat thousands of times.

```js
let usual = 0
for (let i = 0; i < 2000; i++) {
  const hand = deal()
  const moves = []
  while (!hand.over) {                         // step 1
    const chances = brain.predict(hand)
    const tile = pickByChance(chances)
    moves.push({ chances, tile })              // remember this throw
    hand.throwThenDraw(tile)
  }
  const surprise = hand.score - usual          // steps 2 and 3
  for (const move of moves)
    brain.adjust(move, surprise)               // step 4
  usual += surprise * 0.02                     // move "usual" a little
}
```

People train dogs in a similar way. The dog gets a treat after a good try, and it does more of what came before the treat.

### Why does it adjust every throw, even the ones that were fine?

It can't tell which throws mattered. One hand also changes very little. In the GIF, the chance of the first throw goes from 7.1% to 7.5%. A good throw turns up in more good hands than bad ones, so over thousands of hands its chance goes up. Luck cancels out, as in part 4.

### Why does it pick by chance and not throw its favourite?

If it only threw its favourite, it would never find out that another tile is better. Trying other tiles is called **exploring**.

### Why does it subtract the usual score?

Say the bot has improved and usually scores +3. A hand that scores +1 is now a bad hand. Without the subtraction, +1 would still make those throws more likely.

### What did it learn?

The end of the GIF shows its first hand again. At the start, every tile had a 7% chance. Now the bot throws Fa Cai 74% of the time. Fa Cai is a lone dragon that can't make a run with any other tile.

### How is this different from copying?

| | Copy good players | Practise |
| --- | --- | --- |
| Learns from | The right answer for each throw | How the whole hand ended |
| Needs | Records of good games | The game itself |
| Speed | Faster, because every turn has an answer | Slower, because most of each result is luck |
| Can it beat the teacher? | Not usually | There is no teacher, so nothing limits it to one player's level |

Microsoft's mahjong bot [Suphx](https://arxiv.org/abs/2003.13590) uses both methods. It copied people first, then practised against itself. It ranked above most human players on Tenhou, a Japanese mahjong site.

The drawback is that this method takes the most training. With a big network, it is also hard to find out why the bot made a move.

## 7. Compare the methods

| Method | Who works out the throw | When |
| --- | --- | --- |
| Follow rules | The programmer | While writing the code |
| Look ahead | The computer | On every throw |
| Play it out many times | The computer | On every throw |
| Copy good players | The computer | In training, before the game |
| Practise | The computer | In training, before the game |

A **random** bot throws any tile. It plays badly, but it reaches odd situations that other bots avoid, and that finds bugs. `npm run simulate 200 0.1 1` makes about 1 move in 10 random for this reason.

We use rules because each move takes little computing, we can trace a bad move to a line of code, and we can set the levels by adding slips.

If we want a level above Hard, playing it out many times is the one to try first. The engine can already play whole games between bots. We have no plan to build it yet.

## Questions to think about

1. Hard holds a poor hand and someone looks ready. Why might it break up its own pair?
2. Our bots work out their slips from their own tiles, not from a real random number. Why? Think about how you would find a bug.
3. `npm run compare` plays each deal four times, with the tested bot in a different seat each time. Why? Part 4 has a clue.
4. In part 6, suppose the score was only "did I win the hand?" and the bot almost never won at the start. What would happen?

## How to record the GIFs again

[`bots/gifs.js`](bots/gifs.js) has the scenes. The numbers in them come from small bots that play and learn in [`bots/mahjong.js`](bots/mahjong.js).

With Chrome installed, run `node docs/bots/make-gifs.mjs`. To record only some of them, add their names, such as `practise`.
