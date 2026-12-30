# Game UI: libraries, principles and skills

Researched 30 December 2026 for the client in `apps/web`. Versions and dates come from the npm registry and GitHub on that day.

## Recommendation

There are plenty of game UI libraries, but no full framework fits: each would replace a part this repo already has. What is worth importing now is **principles**, in the checklist below. Fix those gaps first. Then add openly licensed tile art, and small libraries only when a feature needs one. Milestone 4 excludes sound, animation and final art, so those wait.

| When | What | Why |
| --- | --- | --- |
| **Now** | The checklist below | It costs no dependency and finds real gaps |
| **Now** | Native `<dialog>` for the in-game house rules | The version in progress is a plain overlay. A modal `<dialog>` [makes the page inert, moves focus and closes on Esc](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog) |
| **Now** | Skills you already have | See [Skills](#skills) |
| **At the art stage** | [FluffyStuff tiles](https://github.com/FluffyStuff/riichi-mahjong-tiles), plus 12 original bonus tiles | Public domain, but it has no flowers, seasons or animals |
| **At the motion stage** | CSS and the Web Animations API first; [Motion](https://motion.dev/docs/react-reduce-bundle-size) if tiles must travel between areas | The native API is free and [widely available](https://developer.mozilla.org/en-US/docs/Web/API/Element/animate) |
| **At the sound stage** | Web Audio with a few short clips; [Howler](https://github.com/goldfire/howler.js) if phones cause trouble | A few effects do not need a library |
| **Chui Niu** | Dice in CSS 3D that land on the server's values | Physics dice choose their own result |
| **Only if needed** | [Base UI](https://base-ui.com/react/overview/about) | For menus or popovers that native elements cannot do well |
| **Skip** | boardgame.io, Phaser, PixiJS, drag-and-drop libraries, `dice-box`, public game-UI skills | Reasons below |

## Checklist for this table

Line numbers are for `apps/web/src` at commit `31f09ef`. Milestone 4 work was changing the client during this research, so they will drift; rows say where that work already helps. "Meets" comes from reading the code and calculating contrast. Nothing was tested on a phone or with a screen reader.

### Gaps, most important first

**Fixed after milestone 4:** announcements, keyboard focus in the hand, tile size (28 px on most phones, 22 px on small ones or crowded panels), English names on winds, dragons and animals, and the latest discard. The rows below describe the client before that.

| Check | Source | Now |
| --- | --- | --- |
| Announce turns and claims without moving focus | [WCAG 4.1.3](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) | **Misses.** The prompt is a plain `<p>` (`Table.tsx:50`). Only errors and reconnecting use `role="status"` (`App.tsx:35`). Keep the ticking countdown out of the announcement. |
| Keep keyboard focus when the table updates | [XAG 113](https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-113-ui-focus-handling.md) covers focus; this finding is ours | **Misses.** `key={game.version}` rebuilds the whole hand on each update (`Table.tsx:67`), so a focused tile is lost. This would also break tile animation. |
| Text is large enough on a phone | [XAG 101](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/101): 18 px at 100 DPI, including text inside icons | **Misses.** Table tiles are 20 px wide (`style.css:14`) with symbols near 10 px (`style.css:66`). Counts are 12 px (`style.css:90`). |
| Every tile can be identified by touch | Our judgement | **Misses.** Winds, dragons and animals show only a Chinese character (`Tile.tsx:5-7`). The English name is a `title` or a screen-reader label (`Tile.tsx:35`), which a sighted phone player does not see. |
| The latest discard stands out | Our judgement | **Misses.** A discard is marked only when you can claim it (`Table.tsx:114`). |
| Adapt to Discord's small window | [Discord layout guide](https://docs.discord.com/developers/activities/development-guides/layout) | **Misses at that commit.** The client locks orientation (`discord.ts:12`) but ignores the small window. Milestone 4 work adds a layout for short windows in CSS. If height proves unreliable, Discord offers `subscribeToLayoutModeUpdatesCompat`. |
| Messages fit narrow screens | Our judgement | **Likely misses.** Status text never wraps (`style.css:39`), and some errors in `names.ts` are long. Check in portrait. |
| Players can tell when tiles are disabled | [XAG 103](https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-103-additional-cues.md): show disabled state by more than colour | **Partly.** Tiles are disabled off-turn (`Table.tsx:143`) but look the same. The prompt says whose turn it is. |
| Guard against stray claim taps | [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/full-list/): 0.5 s cool-down (advanced) | **Partly.** Discards need two taps (`Table.tsx:144`). Claims and Pass act on one (`Table.tsx:59`), and their positions change with the choices offered. |
| Players can change time limits | [WCAG 2.2.1](https://www.w3.org/TR/WCAG22/) exempts essential and real-time limits | **Misses at that commit; in progress.** Milestone 4 work lets the host choose the timers, including no turn limit. |

### Already met

| Check | Source | Evidence |
| --- | --- | --- |
| Targets at least 24 px, ideally 44 px | [WCAG 2.5.8 and 2.5.5](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) | Buttons are 44 px high (`style.css:43`), tiles at least 44 px wide (`style.css:109`). Android asks for [48 dp and 8 dp gaps](https://support.google.com/accessibility/android/answer/7101858), which 14 tiles in a row cannot meet on a small phone. The two-tap discard makes up for it. |
| Text contrast at least 4.5:1 | [WCAG 1.4.3](https://www.w3.org/TR/WCAG22/) | The lowest tile colour is bamboo at 5.7:1 (`style.css:58`). Quiet text on felt is 6.6:1 (`style.css:10`). |
| Meaning never rests on colour alone | [WCAG 1.4.1](https://www.w3.org/TR/WCAG22/) | Suits carry a symbol and number (`Tile.tsx:4`). The turn is also written out (`Table.tsx:24`). The low timer shows a number (`Countdown.tsx:11`). |
| Controls stay inside the safe area | [Discord mobile guide](https://docs.discord.com/developers/activities/development-guides/mobile) | `style.css:16-19` and `style.css:31` |
| Tab reaches every control | [Discord design patterns](https://docs.discord.com/developers/activities/design-patterns) | Native buttons with a visible focus ring (`style.css:48`) |
| Nothing requires dragging | [WCAG 2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) | Tap only |

### Before adding motion or sound

- [ ] Honour `prefers-reduced-motion`. There is no rule for it today; the only motion is an 8 px lift (`style.css:112-115`). React [does not turn animations off for you](https://react.dev/reference/react/ViewTransition).
- [ ] Never let an animation delay or block a claim.
- [ ] Give effects and music [separate volume or mute controls](https://gameaccessibilityguidelines.com/full-list/), and remember the choice.
- [ ] [Show everything a sound says](https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-103-additional-cues.md).
- [ ] Keep sounds [clear of the voice call](https://docs.discord.com/developers/activities/design-patterns).
- [ ] Start audio [from a tap](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices), or the browser keeps it suspended.
- [ ] Bundle every font, image and sound. Discord's content policy [blocks other domains](https://docs.discord.com/developers/activities/development-guides/networking).

## Evidence

### Game frameworks

| Library | State | Verdict |
| --- | --- | --- |
| [boardgame.io](https://github.com/boardgameio/boardgame.io) | 0.50.2, MIT. [Last npm release](https://www.npmjs.com/package/boardgame.io) November 2022, though the repo had commits in October 2026 | Skip. It provides state, multiplayer, lobby and bots, which the engine and Worker already do. It is not a set of UI components. The npm package declares no React range. |
| [Phaser](https://github.com/phaserjs/phaser) | 4.3.0, MIT, December 2026. 401 KB gzipped | Skip. Active, and it names Discord Activities as a target. But it draws to a canvas, so we would rebuild the layout, focus and labels that HTML gives us. |
| [PixiJS](https://github.com/pixijs/pixijs) and [@pixi/react](https://github.com/pixijs/pixi-react) | 8.24.0 and 9.0.1, MIT, December 2026. React 19 or later | Skip, for the same reason. Reconsider only if profiling shows HTML cannot keep up. |

[Excalibur](https://www.npmjs.com/package/excalibur) (1.0.1, BSD-2-Clause) and [KAPLAY](https://www.npmjs.com/package/kaplay) (3001.0.19, MIT) are also active engines, but they solve the same problem Phaser does.

### Small libraries

| Library | State | Verdict |
| --- | --- | --- |
| [Motion](https://www.npmjs.com/package/motion) | 15.0.3, MIT, supports React 19. [3.3 KB for the mini `useAnimate`, about 33 KB for the `motion` component](https://motion.dev/docs/react-reduce-bundle-size) | Later, if tiles must travel from hand to discards |
| View Transitions | [In all current browsers since October 2025](https://developer.mozilla.org/en-US/docs/Web/API/Document/startViewTransition). `<ViewTransition>` [arrived in React 19.3](https://github.com/facebook/react/blob/main/CHANGELOG.md), which the client uses | Fine between lobby, table and result. Not during play: elements being animated [cannot be tapped](https://www.w3.org/TR/css-view-transitions-1/), and a claim may last only 5 seconds. |
| [dnd-kit](https://github.com/clauderic/dnd-kit) | `@dnd-kit/react` 0.5.4, MIT, supports React 19. The older `core` last shipped in December 2024 | Skip. The spec uses taps. |
| [use-gesture](https://github.com/pmndrs/use-gesture) | 10.3.1, MIT, last release March 2024 | Skip. There is nothing to swipe. |
| [Base UI](https://github.com/mui/base-ui) | 1.10.0, MIT, supports React 19 | First choice if native elements fall short |
| [Radix](https://www.npmjs.com/package/radix-ui) and [React Aria](https://www.npmjs.com/package/react-aria-components) | 1.10.1, MIT; 1.23.0, Apache-2.0. Both support React 19 | Sound alternatives. Choose one at most. |
| [Howler](https://github.com/goldfire/howler.js) | 2.2.4, MIT, last release September 2023. 7 KB gzipped, unlocks audio on phones | Fallback only |
| [dice-box](https://github.com/3d-dice/dice-box) | npm 1.1.4, MIT, August 2024. 11 MB unpacked | Skip. It reports the result [after the dice stop](https://github.com/3d-dice/dice-box#usage), and its [options](https://fantasticdice.games/docs/usage/config) list no way to set one. Our server must roll. |
| [three](https://www.npmjs.com/package/three) and [React Three Fiber](https://www.npmjs.com/package/@react-three/fiber) | 0.188.0 and 9.8.2, MIT. Fiber needs React 19.0 to 19.3 | Only if CSS dice look poor |

### Tile art and sound

A full Singapore set needs 34 standard faces, 8 flowers and seasons, and 4 animals.

| Source | Licence | Standard | Flowers and seasons | Animals |
| --- | --- | --- | --- | --- |
| [FluffyStuff](https://github.com/FluffyStuff/riichi-mahjong-tiles) | [Public domain (CC0)](https://github.com/FluffyStuff/riichi-mahjong-tiles#license) | Yes | No | No |
| [Cangjie6 on Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:SVG_Oblique_illustrations_of_Mahjong_tiles) | CC BY-SA 4.0 on the files checked | Yes | Yes | [Cat](https://commons.wikimedia.org/wiki/File:MJat1-.svg), [mouse](https://commons.wikimedia.org/wiki/File:MJat2-.svg), [rooster](https://commons.wikimedia.org/wiki/File:MJat3-.svg), [centipede](https://commons.wikimedia.org/wiki/File:MJat4-.svg) |
| [perthmahjongsoc](https://github.com/perthmahjongsoc/mahjong-tiles-svg), a smaller copy of the Cangjie6 set | CC BY-SA 4.0 | Yes | Yes | No |
| [lietxia](https://github.com/lietxia/mahjong_graphic) | Permissive font licence, but the art comes from several projects | Yes | Yes | No |

Two workable routes:

1. **Recommended:** FluffyStuff, with 12 bonus tiles drawn to match. There are no licence conditions.
2. **Quicker:** the Cangjie6 set, which covers everything. It needs credit, and any edited tiles must be shared under the same licence. The centipede credits two other artists, so trace that one first or redraw it.

Avoid lietxia: its origins are mixed, and one folder is named after another game's style.

For sound, Kenney's [Casino Audio](https://kenney.nl/assets/casino-audio) (cards, dice, chips) and [Interface Sounds](https://kenney.nl/assets/interface-sounds) are listed as CC0. Neither listing mentions mahjong tiles, so record your own clacks.

### Skills

Public game-UI skills exist, but none is worth installing. I read these files and ran nothing.

| Skill | Finding |
| --- | --- |
| [game-ui-frontend](https://github.com/openai/plugins/blob/main/plugins/game-studio/skills/game-ui-frontend/SKILL.md) (OpenAI) | The closest fit. Its advice to keep text-heavy UI in HTML supports our approach, but much of it is about 3D scenes. |
| [game-ui-ux](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/game-ui-ux/SKILL.md) | Examples are for Godot and Unity |
| [game-ui](https://github.com/neotherapper/claude-plugins/blob/main/plugins/game-development/skills/game-ui/SKILL.md) | Sensible review steps, aimed at combat and maps; 2 GitHub stars |
| [game-ui-design](https://github.com/omer-metin/skills-for-antigravity/blob/main/skills/game-ui-design/SKILL.md) | Mostly a persona, and puts controllers before touch |

Use what you already have:

| Job | Skill |
| --- | --- |
| Fix announcements, focus and text size | `intent:include` |
| Test long names, crowded discards and many kongs | `break-ui` |
| Reconnecting, bot takeover and timeouts | `intent:fortify` |
| Phone and safe-area checks | `mobile-native` |
| Compare table layouts before choosing | `mattpocock-skills:prototype` |
| Give the table its own look | `frontend-design`; then `impeccable` to critique it |
| Final polish | `make-interfaces-feel-better` or `emil-design-eng`, not both |
| Discards, claims and dice, later | `animate`, then `choreograph`; `animation-performance` if frames drop |
| Dragging | `gestures`: not needed |

## Not verified

- **Kenney's licence text.** The site refused automated reading, so CC0 comes from search excerpts of its pages. Check the licence file in the download.
- **Apple's 44 pt minimum.** The page did not load as text. [Apple's design tips](https://developer.apple.com/design/tips/) appeared in search with that figure.
- **Bundle sizes** for PixiJS, Base UI, Radix, React Aria and three. I found no figure from their makers.
- **Cangjie6 set.** I opened the four animal files and one wind tile. Check the licence of every file you use.
- **Discord on phones.** I did not test View Transitions, audio or the small window inside Discord's app.
