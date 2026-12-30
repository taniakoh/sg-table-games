# Design references

Games to learn from. Take ideas about styling and layout only. Names, art, sounds and scenes stay original, as `CLAUDE.md` requires, so do not add their screenshots to this repo.

The setting is always ours: a kopitiam in the afternoon, looking down at a marble table with a dark wooden base on a green-tiled floor, with sun falling through a window. [`depth-research.md`](depth-research.md) has the real tables and the lighting behind it.

## Poker Night

Discord's own poker Activity. Pictures are in the [Poker Night FAQ](https://support-apps.discord.com/hc/en-us/articles/26502258215703-Poker-Night-FAQ). These notes come from looking at its screenshots, not from playing it.

| What it does well | How it fits here |
| --- | --- |
| One big rounded table fills the screen | A marble top with a carved lip and a wooden base, centred on the screen |
| Players sit on the rim, with a large picture in front of a slim name plate | The same for our four seats. You are at the middle of the near edge |
| The timer runs round the player's picture | The same, so the middle of the table stays quiet |
| Everyone's cards stand behind their name, facing them | A row of standing tiles in front of each player, with the backs to the table |
| The one thing everyone watches, the pot, is in the middle | The timer, the prompt and the tiles left |
| Bright cards on a plain surface | Tiles are the brightest thing on the table |
| Few buttons, dark with a thin bright edge, and round icons in the corner | The same for claims, and only Hu is solid red |

Do not take its city skyline, night colours, blue rim, green felt, dealer character, stickers or shop.

## Side players' tiles

From the store screenshots of [MahjongLeh](https://apps.apple.com/sg/app/mahjongleh/id1546705439) and [Mahjong Soul](https://store.steampowered.com/app/2739990/Mahjong_Soul/), not from playing them:

- Tiles each player holds stand at the edge of the table as one solid wall with thin joins. The player across has one unbroken row.
- The table narrows towards the far side, so the walls down the sides lean.
- Face-up tiles lie in one short row beside or in front of the wall, not around the player's name.

We use the same arrangement with our own marble, jade tiles and pictures.

## Motion

[Blackjack](https://discord.com/discovery/applications/1300612940486934591) by ScoreSpace is the reference for smooth, restrained movement: one slide with a fast start and a soft stop, and nothing waits for it. [`motion-research.md`](motion-research.md) has the timings, what we take from it and which skills to use.

## Timers

| Game | What it does | How it fits here |
| --- | --- | --- |
| [Hearthstone](https://hearthstone.wiki.gg/wiki/Gameplay) | Quiet until the end of a turn, then a fuse burns across the board | The clock is calm until the last five seconds, then the whole edge of the screen turns red |
| [Poker Shot Clock](https://apps.apple.com/us/app/poker-shot-clock/id6449845186) | A separate warning for the last seconds | Red at five seconds, shaking at three |

## Avoiding a generic look

Rules we used from public design skills:

- Take shapes from real things in the game's world. The timer is a tear-off calendar because old coffee shops hang one on the wall, and it prints holidays in red. ([frontend-design](https://github.com/anthropics/skills/tree/main/skills/frontend-design), [game-ui-frontend](https://github.com/openai/plugins/blob/main/plugins/game-studio/skills/game-ui-frontend/SKILL.md))
- Save strong movement for danger. Sheets tear off only in the last five seconds, and the sign shakes only in the last three. ([game-feel](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/game-feel/SKILL.md))
- Avoid the stock answers: rings round numbers, thin gold outlines on dark boxes, glows.
