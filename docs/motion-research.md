# Motion: Blackjack as a reference

Researched 31 December 2026. The motion to learn from is [Blackjack](https://discord.com/discovery/applications/1300612940486934591), a Discord Activity by [ScoreSpace](https://scorespace.net/). Another Activity has the same name, so use that link. Take ideas about movement only, never its art, sounds or scene.

## What makes it feel sleek

Our reading of the measurements below:

1. **One movement does nearly all the work.** Cards slide, and almost everything else changes at once.
2. **It starts fast and stops softly.** There is no bounce.
3. **Nothing waits for motion.** Totals and buttons are there before the cards land.
4. **The hand makes room while the card is on its way,** so it reads as one action.
5. **It pauses only for suspense,** when the dealer draws and when results are shown.

It is sleek because it holds back. There is no card flip, no flying chips and no confetti in the rounds we watched.

## What was measured

No clip from the maker was found. These come from stepping through two players' public recordings, [A](https://www.youtube.com/watch?v=dLYXgp0KPig) (July 2025) and [B](https://www.youtube.com/watch?v=uxCch70aRqE) (February 2026), at 30 frames per second. Allow about 0.05 s either way. The game may have changed since.

| Moment | What happens | Where |
| --- | --- | --- |
| Drawing a card | About 45% of the way after 0.1 s and 90% after 0.5 s. Still by 0.8 to 0.95 s | A 0:43, 0:46, 0:50 |
| Cards already held | They move aside while the new card arrives | A 0:43 |
| Opening deal | Every player's cards go almost together, settled in 0.8 to 1 s | A 0:40, B 24:08 |
| Total | Changes as the card leaves the deck | A 0:43 |
| Hit and Stand | On screen before the first cards land | A 0:40 |
| Dealer's turn | Steps about 1 s apart: a slide of about 0.7 s, then a rest (one round) | A 0:52 |
| Hidden card | Changes to its face with no turn | A 0:52, B 23:40 |
| Betting | A chip joins the stack at once, however fast you press | A 1:05 |
| Background | A checkerboard drifts down and a little left the whole time, at a steady speed. On a 1920 px wide recording that is about 30 px/s down and 16 px/s left | B 23:56 |
| Chips to bet with | Still, in both recordings. The user has seen chips float up and down, so that is on a screen or in a version not recorded here | A 0:33, B 23:58 |
| Adding a chip | It is simply there from one frame to the next, with no sparkle, in both recordings. The user has seen a small sparkle and a chip landing with weight, so that is in a version not recorded here | A 1:05, B 24:01 |
| Winning or losing | The balance changes at once, then the amount grows in over about 0.3 s (one round of each) | A 0:25, 0:56 |

## What we take

- **Drawing a tile:** slide it in with a fast start and a soft stop. Try `cubic-bezier(0.25, 1, 0.5, 1)`, which is our rough fit and not the game's own value. Mahjong has many more draws than blackjack, so start at 0.3 s, not 0.8 s.
- **Your hand:** the other tiles make room, or close the gap, during the same movement. It takes 0.3 s. The tile you drew rises a little and crosses the others to its sorted place, and nothing makes a sound.
- **Choices:** show claim buttons, counts and points as soon as the view arrives. The one exception is the bill after a win, where the points are counted out once the Hu cut-in has gone. Who pays and how much still shows at once.
- **A drifting floor:** our own green floor tiles move the same way, at about the same speed for the width of a phone.
- **Floating:** only the Start tiles in the lobby, about 5 px over 1.6 s each way, one after another. Nothing on the table floats during play. The timing is our own.
- **Weight:** a thrown tile flattens as it hits the marble, the tiles beside it jump about 4 px and small printed shapes in the ink of its suit fly out. A claimed set does the same but harder, and every discard jumps. Nothing waits for it. The look and timing are our own.
- **Two kinds of movement:** calm slides for ordinary play, and hits that speed up for throws and claims. Do not add a third. The drift and the float are background, not a response to a move.
- **Pauses:** only for a reveal, such as a winning hand.

Do better than it does by turning tiles over properly. We do not clear the table with movement between hands: the results replace the table, and the shuffle already looks like clearing up.

## Review of our own animations

Decided on 31 December 2026 for [#22](https://github.com/taniakoh/sg-table-games/issues/22).

| Animation | Decision |
| --- | --- |
| Your drawn tile squashing as it lands | Removed. Only throws and claims land with weight. Its sound stays |
| Start of your turn: tiles hop in a wave, the sign pops, the edge glows | Kept, because your turn must be hard to miss |
| Throws, with their sparks and jumping tiles | Kept |
| Cut-ins, bonus tiles, dice, deal, countdown, results | Kept. They are rare, or carry a message |
| Lift under the mouse, large tile, claim buttons | Kept |
| Between screens: a step back from the table, a step in to it, and plain fades | Added later. The new screen works at once, under a fading picture of the old one |
| Drifting floor, lobby food and Start tiles | Kept. They are background or in the lobby |

## Skills to use

Use one at a time, for its own job.

| Job | Skill |
| --- | --- |
| Build one movement, such as a drawn tile | `animate` |
| Put several in order, such as dice, shuffle, deal and bonus tiles | `choreograph` |
| Find why it stutters on a phone | `animation-performance` |
| Decide what should not move | `remove-animations` |
| Name an effect you can only describe | `animation-vocabulary` |

They are written for apps, not games, so our rules win where they disagree:

- `animate` never allows a movement that speeds up (`ease-in`). We use one when a tile is thrown or claimed, so that it lands with a hit.
- `animate` keeps most movements under 0.3 s, and `choreograph` keeps whole groups under about 0.3 s. The dice, deal and cut-ins are rare moments and may run longer, if they can be skipped or tapped through.
- `animate` reserves bounce for playful moments. We keep it for cut-ins, not ordinary play.
- `animate` keeps gentle fades when reduced motion is on. Ours may simply appear.

They agree with us on the rest: move only `transform` and `opacity`, never make anyone wait, handle a second move arriving early, and add no library until CSS and the Web Animations API fall short.

## Useful documentation

- [`linear()`](https://developer.mozilla.org/en-US/docs/Web/CSS/easing-function/linear) copies a measured movement without a library.
- [`updatePlaybackRate()`](https://developer.mozilla.org/en-US/docs/Web/API/Animation/updatePlaybackRate) speeds up a running movement without a jump, for when the next move comes early.
- [Animation from Interactions](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html) explains why people need to be able to turn movement off.

## Not checked

Sound, hovering, phones, today's version, a natural blackjack, and pressing Hit or Stand while a card is moving. To check these, record a round at 60 frames per second with sound on.
