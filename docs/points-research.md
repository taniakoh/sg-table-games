# Points: making a gain feel exciting

Researched 1 January 2027 for `apps/web/src/Gains.tsx`, because "+60" beside a picture "looks kinda sad". Take principles only, never another game's art, names, lettering or sounds.

**Source**: the page linked says it. **Seen**: our own reading of official screenshots or a trailer. **Judgement**: nobody else says it. We read code and pages, and looked at pictures. We did not play these games or listen to any sound.

## Recommendation

**Pay in bottle caps, in three hits, and paint the number like PONG.** Each player's caps land as one hit. The number stays in one place and jumps 20, 40, 60, with a higher wooden knock each time.

Whichever direction is chosen, first fix the timing: today the sparks, jumping tiles, sound and rolling label all start about 0.14 s **before** the "+60" hits.

## Why ours feels sad

From our own code. The sizes and times are worked out, not measured on a phone.

| Today | Why it falls flat (judgement) |
| --- | --- |
| "+60" is 32 px type. On an 844 x 390 phone the PONG cut-in draws its word about 330 px wide and 130 px tall | It follows our loudest moment at about a quarter of the height |
| Pale mint, rounded type, with about 3.5 px of dark green outline showing | It has the contrast (10.5:1) but no red, thick side or hard shadow, so it looks like a caption next to PONG |
| All three "−20" leave together and vanish together at 0.9 s | Three payments make one beat. Nothing builds up |
| What travels is a coral minus sign, shrinking and fading | The thing arriving is a loss, and it is weakest when it should hit |
| `thump`, the sound and the label start at 0.9 s, but `gain-slam` reaches its hit 9% into 1.6 s, at about 1.04 s | The reaction comes before the hit, so neither feels caused |
| "+60" appears whole. The label then rolls for 0.45 s, small and somewhere else | The big number has nothing left to reveal, and the counting is where nobody looks |
| The gain sound is three soft notes, and only for your own points | It does not match the three payments, and other players' gains are silent |

## What other games do

### 1. Break one gain into several hits

- **Balatro.** Its developer, LocalThunk, prefers that you set your hand going and [watch it play out before you know the result](https://gmtk.substack.com/p/balatros-cursed-design-problem). Seen in the [official trailer](https://store.steampowered.com/app/2379780/Balatro/), 0:28 to 0:30: each small "+20" pops up at the card that earned it, while one running total stays in its place.
- **Slot machines.** One [IGT patent](https://patents.google.com/patent/US7892091) adds a layer of sound or picture at set points as credits are counted, then ends them together with one final display. An [Aristocrat patent](https://patents.google.com/patent/US6729955) makes the counter jump when a boulder flies out of a volcano, so an object drives the number.

**For us:** three people pay, so there are three hits, and each needs a visible cause.

### 2. The number jumps in its place

- **Balatro.** Seen, 0:29.1 to 0:29.3: a changed total is briefly larger than its slot, white and tilted, with its digits out of line. It is back in place within roughly 0.2 s. The value changes at once and does not count through every number.
- **Mahjong Soul.** Seen in an [official screenshot](https://store.steampowered.com/app/2739990/Mahjong_Soul/) of a win: "18000" is thick, white and slanted, and is among the largest things on the screen. The name of the hand's rank stands beside it in red brush letters, with the winner's picture filling the left side.
- **A plain riichi client.** [Denno Majiang's code](https://github.com/kobalab/majiang-ui/blob/master/lib/dialog.js) writes each player's change with a plus or minus and only [changes its colour](https://github.com/kobalab/Majiang/blob/master/src/css/base.styl). It is clear, but not a celebration.

**For us:** jump 20, 40, 60. Rolling through 21, 22, 23 is a blur at this size.

### 3. Size shows importance

- **Vampire Survivors.** Seen in its [store pictures](https://store.steampowered.com/app/1794680/Vampire_Survivors/): ordinary damage is tiny red figures by the dozen.
- **Peggle.** Seen in its [store pictures](https://store.steampowered.com/app/3480/Peggle_Deluxe/): ordinary points are tiny, a trick shot gets a small label, and "Extreme Fever" takes up most of the width.

**For us:** a gang is rare and pays from everyone. It belongs near the top of that scale, not the bottom.

### 4. Pitch climbs with each hit

- **Peggle 2.** Its composer explains that each peg plays [the next note up a scale](https://www.audiogang.org/peggle-2-storytelling-through-adaptive-music/), which follows the music and always rises within a turn. He treats the pegs as [a melody instrument](https://www.audiogang.org/peggle2-sonic-joy/).
- **"Juice it or lose it".** The [talk's published game](https://github.com/grapefrukt/juicy-breakout) has twelve numbered block sounds. [Its code](https://github.com/grapefrukt/juicy-breakout/blob/master/src/com/grapefrukt/games/juicy/Main.as) moves to the next for each block hit, and starts again after a gap of more than 60 frames.
- **Balatro mods.** The open [Steamodded loader](https://github.com/Steamodded/smods/blob/main/src/utils.lua) moves a value called `percent` up by 0.08 for each scoring effect, and its own notes link that order to sound pitch. This is the mod loader's code, not the original game's.

**For us:** three wooden knocks, each higher. Keep them in a scale, so that they never clash with the pong or gang tune.

### 5. Everything lands on the same frame

- **Ace Attorney.** Its creator, Shu Takumi, says he [watches the moment closely](https://www.vice.com/en/article/how-the-great-ace-attorney-finally-went-abroad/) when the music cuts out and the effect and shout play, because even a small delay dulls it.
- **The talk's code** also has a [freeze](https://github.com/grapefrukt/juicy-breakout/blob/master/src/com/grapefrukt/games/juicy/Freezer.as) and a [springy shake](https://github.com/grapefrukt/juicy-breakout/blob/master/src/com/grapefrukt/games/juicy/Shaker.as). Both are adjustable, and the freeze is set to 0 to start with.

**For us:** drive the picture, sound, shake and label from one time, the hit. Hold the words still for about 0.06 s there. The number is judgement.

### 6. Be careful with casino tricks

- A University of Waterloo study of 96 gamblers found that slot machine sound was [more arousing, and made players overestimate how often they won](https://uwaterloo.ca/news/news/music-gamblers-ears).

**For us:** celebrate real gains only, keep losses honest, and avoid coins, casino chips and falling money. This game is points only.

## An object to carry the points

| Object | Is it real? | For and against (judgement) |
| --- | --- | --- |
| **Bottle caps** | The National Museum has [five crown caps bought in Singapore, 1950s to 1970s](https://www.roots.gov.sg/Collection-Landing/listing/1419952), with drink brands printed on them | Flat, round and easy to read when tiny. They stack and spin without 3D, and are not money. Draw our own marks, never a real brand |
| **Abacus beads** | The national collection has [a timber abacus](https://www.roots.gov.sg/collection-landing/listing/1078555) | Wood, so the sound suits us. Counts well but does not fly well |
| Paper price tags | Our points label is already one | Fits the table, but paper has no weight |
| Coins, casino chips | Common in games | Rejected: they look like gambling, and coins pull towards gold |

## Three directions, best first

All times are starting points to test. Zero is when the call has left the table. A payout here is 20 or 40 from each of three players, so one cap is 10 points.

### 1. Three hits of bottle caps (recommended)

- **Object:** flat bottle caps about 16 px wide, with a zigzag edge, a thick ink outline and a hard shadow. Red, jade and porcelain, with our own star or leaf. Two from each player for 20, four for 40.
- **Lettering:** new painted digits, a plus and a minus in `Print.tsx`, drawn like PONG: porcelain face `#eef6f1`, ink outline `#17231f`, red thick side `#cf3a22`. No box. Your own number is about 64 px tall and other players' about 44 px. "+120" is about 15% larger. It leans about 6 degrees and sits beside the picture, towards the middle of the table.
- **Losses:** "−20" at each payer, about 22 px, porcelain with a red thick side. It shakes once and stays there. Only the caps travel.
- **Sound:** a tile knock for each player at speeds 1, 1.12 and 1.26, then the heavier `set` recording at the final hit. Other players' gains play at about a third of the level.

| Time | What happens |
| --- | --- |
| 0 s | "−20" pops up at all three payers and their labels drop. Caps jump up out of their pictures |
| 0.25 s | The caps leave, one player after another, 0.17 s apart. They speed up as they go |
| 0.55 s | First hit: "+20" slams in, the picture bumps, first knock |
| 0.72 s | Second hit: it jumps to "+40", bigger and tilted the other way |
| 0.89 s | Third hit: "+60", bigger again. It holds still for 0.06 s, then the discards jump and caps and stars burst out |
| 0.95 to 2 s | It stays still, to be read |
| 2 to 2.3 s | It drops into the label, which jumps to the new total as it lands |

**Why first:** it answers every line of the table above, and shows who paid.

**Watch for:** up to 12 caps, so move only `transform` and `opacity`. If two people gain at once, only the larger gets the full version.

### 2. The pay-out shout

- **Object:** the earner's picture, as in the gang cut-in. It grows to about 90 px with the ragged red burst behind it, not behind the words.
- **Lettering:** the same painted digits, but about 100 px tall, leaning, and overlapping the picture. It comes down from about 2.6 times its size.
- **Losses:** the three "−20" show at the payers as it lands. Nothing flies.
- **Timing:** picture in by 0.2 s, slam at 0.35 s, a shake of about 0.3 s, still until 1.4 s, gone by 1.7 s.
- **Sound:** one heavy `set` knock with a low wooden thump, then two quick rising knocks.

**Best use:** your own gains and concealed gangs. Everybody else's stay small.

**Watch for:** it is the loudest and quickest to build, but comes straight after a cut-in, so a gang shouts twice. It also covers discards for over a second, though taps pass through. Building the number into the gang cut-in itself would solve both, but not for animals and flowers, which have no cut-in.

### 3. Abacus count

- **Object:** one flat abacus rod beside the picture, about 120 px long, with red beads outlined in ink. One bead is 10 points.
- **Lettering:** the painted number above the rod, about 48 px tall. It jumps by 10 as each bead snaps across.
- **Losses:** "−20" at the payers. Nothing flies.
- **Timing:** rod in by 0.15 s. The beads go in groups, one for each payer, 0.05 s apart with a 0.12 s rest between groups. For "+120" halve the gaps. The last bead bumps the whole rod, then it is still for a second.
- **Sound:** dry wooden taps, rising a little with each group. It suits "woody taps" better than anything else here.

**Watch for:** it is charming but the least exciting. It needs the most room and hides who paid whom.

## Where this meets our limits

- **"No box behind words".** All three keep to it. In direction 2 the burst must stay behind the picture.
- **Digits.** The last round left out "stamped digits". Directions 1 and 2 need newly painted ones, which may be the same thing to the owner. Show one picture of "+60" before building.
- **Gold and glow.** Mahjong Soul's gold and Peggle's glowing effects break our rules, so they are left out. `Print.tsx` still has a `GOLD`: do not use it here.
- **"Two kinds of movement"** in [motion-research.md](motion-research.md). The caps are thrown and hit, so they count as the second kind.
- **Reduced motion.** Show the final number and losses at once, with no caps, shake or steps.
- **Flashing.** Do not flash white on each hit. WCAG allows [no more than three flashes in a second](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html), and three hits already fall within one.
- **Hissy sound.** Use the tile recordings we have, not `noise()`.

## Not checked

- **The talks themselves.** We found ["Juice it or lose it"](https://www.youtube.com/watch?v=Fy0aCDmgnxg) and ["The art of screenshake"](https://www.youtube.com/watch?v=AJdEqssNZ-U), but could not read a transcript. The first is cited from its code only, and nothing here rests on the second.
- **Balatro's own code and sound.** We found no statement from its developer about rising pitch. The times come from paused trailer frames, so allow about 0.1 s.
- **Mahjong Soul in motion.** We saw one picture of the score, not how it arrives or how points move between players. Riichi point sticks were not looked into.
- **Candy Crush.** King's own account of its score words was not found, and an outside article on its rising sounds would not open.
- **Mario's coin.** The [Koji Kondo interview](https://shmuplations.com/kojikondo/) we read does not mention it.
- **Vampire Survivors' chest.** We found only second-hand reports of what its creator said about it.
- **Pachinko.** Nothing was found first-hand. The slot machine patents show what was claimed, not what any machine does.
- **Whether kopitiams used an abacus.** The museum record does not say.
- **On a phone.** None of the three has been drawn or timed at 844 x 390.
