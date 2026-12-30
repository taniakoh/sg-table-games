# Sound: getting better tile clacks, dice and win cues

Researched 30 December 2026 for `apps/web/src/sound.ts`. "Judgement" means no source says it. I read pages and code only: I did not listen to any sound, download one, or install or test any tool.

**What we used instead:** discards and claims play edited clips from [T-STUDIO's mahjong pack](https://t-studio-tst.itch.io/free-sound-mahjong-sound-pack), found after this research. Freesound needs a login. The pack's [terms](https://tnosite.com/en/agreement-4/) allow commercial use but not passing the sounds on. In the comments on the pack's page, the author told another developer that edited tile sounds may be in a public repo. See `apps/web/public/sounds-licence.txt`.

## Recommendation

**Stop inventing the clack. Record a real one, and let the agent cut, level and check it.**

1. **Tiles and dice: record your own set on a phone.** Two minutes of audio is enough. It is original, needs no credit, and keeps "every picture and sound is original" in `milestone-5.md` true.
2. **If you cannot record, use CC0 domino recordings.** [Domino pieces 1](https://freesound.org/people/Macif/sounds/329099/) and [2](https://freesound.org/people/Macif/sounds/329100/) are domino pieces being placed on a table. I found no clean, close CC0 recording of single mahjong tiles.
3. **Turn, win and draw cues: keep them in code, but model a struck bar** instead of plain triangle tones.
4. **Best agent tool to try: [sfx-skill](https://github.com/owoevan-dev/sfx-skill)** (MIT). It cuts, layers, levels and measures sounds, and builds a page for you to listen on. It is new ([created November 2026](https://api.github.com/repos/owoevan-dev/sfx-skill)), so read it before installing.
5. **Do not start with an AI sound generator.** This repo is public, and ElevenLabs does not allow its output to be [made available as isolated audio files](https://elevenlabs.io/sound-effects-terms). Committing the clips here appears to break that (my reading, not legal advice).

**Why the current clack sounds thin** (judgement, from the code). It is one band of noise plus one falling triangle tone. A real struck object rings at [several frequencies, each with its own decay and loudness](https://persianney.com/kvdoelcsubc/publications/modalpaper.pdf). Each discard also changes only in pitch, so repeats sound alike.

## Comparison for a tile clack

The "Clack quality" column is judgement.

| Route | Clack quality | Licence for this game | Cost | Main problem |
| --- | --- | --- | --- | --- |
| **Own phone recording** | Best: it is the real thing | Yours | Free | Needs a quiet room and ten minutes |
| **CC0 recordings** | Good with dominoes | No credit needed, commercial use allowed | Free | Needs [a Freesound login](https://freesound.org/help/faq/) to download |
| **Better synthesis** | Fair to good for clacks, very good for chimes | Yours | Free | Takes many rounds of listening |
| **ElevenLabs** | Unknown; varies by attempt | [Paid plans only](https://elevenlabs.io/terms-of-use), and not as isolated files | [From $6 a month](https://elevenlabs.io/pricing) | Public repo; API key |
| **Stable Audio 3 Small SFX** | Unknown | [Free under $1M revenue](https://stability.ai/community-license-agreement), with registration and a notice | Free to run, or [$0.0206 a clip on fal](https://fal.ai/models/fal-ai/stable-audio-3/small/sfx/text-to-audio/api) | Extra terms; fal's minimum is 1 second |
| **AudioGen, Woosh** | Not considered | **Non-commercial** | Free | Licence rules them out |

## Evidence

### 1. Synthesis by code

**What to model**

- **Several decaying tones, not one.** This is called modal synthesis. Stanford's free textbook describes it as [a bank of filters, one per mode, driven by a strike](https://ccrma.stanford.edu/~jos/pasp/Modal_Expansion.html).
- **Decay tells the ear the material.** In a simple model, [damping rises in proportion to frequency](https://persianney.com/kvdoelcsubc/publications/modalpaper.pdf). Low damping sounds like metal, high damping like plastic or wood.
- **Hardness is contact time.** The exact shape of the strike [matters little; its length conveys hardness](https://www.cs.mcgill.ca/~kry/pubs/foleyautomatic/foleyautomatic.pdf).
- **Hard hits chatter.** The same paper says one clean impulse sounds too "clean" for a very hard hit. Real ones have tiny repeat collisions within about 15 ms. This is probably the biggest thing missing from our clack (judgement).
- **Values can be measured.** Modes can be [fitted to a recording](https://persianney.com/kvdoelcsubc/publications/modalpaper.pdf), so a real tile helps even if the final sound is synthetic.

**Libraries**

| Library | Licence | Fit |
| --- | --- | --- |
| Raw Web Audio | Built in | Enough at runtime. Nothing to add |
| [Faust physical models](https://faustlibraries.grame.fr/libs/physmodels/) | Not checked | Marimba, bell and drum models. Useful to study |
| [Tone.js](https://github.com/Tonejs/Tone.js) | MIT | Made for interactive music. More than six cues need |
| [Elementary](https://github.com/elemaudio/elementary) | MIT | Can render files in Node. A new way of working for little gain |
| [ZzFX](https://github.com/KilledByAPixel/ZzFX) | MIT | Under 1 KB, for small arcade-style effects. Wrong character (judgement) |
| [jsfxr](https://github.com/chr15m/jsfxr) | Unlicense | 8-bit and retro. Wrong character |

**Render offline.** [`OfflineAudioContext`](https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext) runs the same audio code without speakers and returns the samples. An agent can then measure exactly what `sound.ts` makes.

### 2. AI sound generators

**ElevenLabs** is the easiest for an agent to use.

- **Licence.** Free users may use it for [non-commercial purposes only](https://elevenlabs.io/terms-of-use). On a plan that permits commercial use, [games are allowed](https://elevenlabs.io/sound-effects-terms), but only with the sound combined with other material. You may not share it as isolated files or in a sound library. Those terms changed on 18 December 2026.
- **Price.** [200 credits a sound, or 40 a second](https://elevenlabs.io/pricing) if you set the length. Free gives 10,000 credits a month; Starter gives 30,000 and a commercial licence.
- **Minimum length.** The API page says [0.5 seconds](https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert); the overview says [0.1](https://elevenlabs.io/docs/overview/capabilities/sound-effects). A clack is shorter than 0.5 seconds, so expect to trim.
- **Model.** Ask for `eleven_text_to_sound_v3`. The default, v2, [is removed on 1 March 2027](https://elevenlabs.io/docs/overview/capabilities/sound-effects).
- **Agent access.** There are [official skills](https://github.com/elevenlabs/skills), including `sound-effects` (MIT). They need a key in `ELEVENLABS_API_KEY`, which must never be committed. The [local MCP server](https://github.com/elevenlabs/elevenlabs-mcp) is archived in favour of a hosted one.

**Stable Audio 3 Small SFX** (Stability AI, May 2026) is the best open-weight choice.

- You [own the output](https://stability.ai/community-license-agreement). Commercial use needs registration. Shipping a product that uses the model also needs a notice and "Powered by Stability AI". Whether that covers a game that ships only the clips is unclear to me.
- The model has [0.6B parameters](https://huggingface.co/stabilityai/stable-audio-3-small-sfx) and is aimed at consumer hardware. The download asks you to accept terms and share contact details.
- The older [Stable Audio Open 1.0](https://huggingface.co/stabilityai/stable-audio-open-1.0) makes up to 47 seconds under the same kind of licence. I see no reason to choose it now.

**Ruled out:** Meta's [AudioGen](https://huggingface.co/facebook/audiogen-medium) is CC BY-NC 4.0 and works at 16 kHz, which would dull a clack. Sony's [Woosh](https://ai.sony/blog/introducing-woosh-sony-ais-sound-effect-foundation-model) public release is non-commercial.

### 3. Openly licensed recordings

I opened each Freesound page and read its licence there.

| Recording | Licence | Length and format | Use |
| --- | --- | --- | --- |
| [Domino pieces 1](https://freesound.org/people/Macif/sounds/329099/), Macif | **CC0** | 23.8 s, 44.1 kHz, 32-bit | **Best tile stand-in** |
| [Domino pieces 2](https://freesound.org/people/Macif/sounds/329100/), Macif | **CC0** | 12.2 s, 44.1 kHz, 32-bit | Same set, more variants |
| [Tiles fall on corkboard](https://freesound.org/people/Detective_Lemons/sounds/785585/), Detective_Lemons | **CC0** | 3.2 s, 44.1 kHz, 16-bit | Tagged as mahjong tiles, but cork is soft. Perhaps for a claim |
| [Playing Mahjong at Apartment](https://freesound.org/people/al.barbosa/sounds/149041/), al.barbosa | **CC0** | 31 s, 44.1 kHz, 16-bit | Room recording. Reference only |
| [Mah jong parlor outside](https://freesound.org/people/rasfrecci_w_donna/sounds/347018/), rasfrecci_w_donna | **CC0** | 2 min 35 s, 48 kHz, 16-bit | From across a street, with voices. Reference only |
| [Mahjong.wav](https://freesound.org/people/RTB45/sounds/156668/), RTB45 | CC BY 4.0 | 4 min 14 s, 44.1 kHz, 16-bit | Needs credit. Real play; reference only |
| [Rolling dice, wooden surface](https://freesound.org/people/ARodLRU2018/sounds/662320/), ARodLRU2018 | **CC0** | 1.1 s, 48 kHz, 24-bit | Dice |
| [Dice roll on wood](https://freesound.org/people/jakubp.jp/sounds/558204/), jakubp.jp | **CC0** | 1.3 s, 96 kHz, 24-bit | One die, so single bounces are easier to cut |
| [diceland](https://freesound.org/people/Zaxtor99/sounds/147531/), Zaxtor99 | **CC0** | 0.7 s, 44.1 kHz, 16-bit | Three dice |

- **Freesound licences vary by sound.** Use CC0. [CC BY needs credit, and CC BY-NC cannot earn money](https://freesound.org/help/faq/). AI-made sounds should carry a GenAI tag.
- **Do not build on its API without asking.** The API is [free for non-commercial use only](https://freesound.org/docs/api/terms_of_use.html). Downloading by hand from the site avoids this.
- **Sonniss GDC bundle.** Free, with [no credit needed and games allowed](https://sonniss.com/gdc-bundle-license). The [2026 bundle](https://gdc.sonniss.com/) is 7.47 GB. It is not open: you may not pass the sounds on as sound effects, even edited, so do not commit them to this public repo.
- **Kenney.** `game-ui-research.md` lists Casino Audio as CC0. The site refused automated reading again, so check the licence file in the download.

### 4. Skills, and checking without ears

Claude's documented media input here is [images](https://platform.claude.com/docs/en/build-with-claude/vision), so an agent can read a spectrogram but not hear the sound. Measurements find faults. **They do not show that a sound is good; you must listen.** sfx-skill [says the same](https://raw.githubusercontent.com/owoevan-dev/sfx-skill/main/skills/sound-effects/SKILL.md) and tells the agent never to claim it listened.

| Tool | What it does | Notes |
| --- | --- | --- |
| [sfx-skill](https://github.com/owoevan-dev/sfx-skill) | Struck-object synthesis, layers, variants, levelling, checks, a listening page, web export | MIT. Python and NumPy. Goes online [only for recordings you agree to](https://raw.githubusercontent.com/owoevan-dev/sfx-skill/main/README.md). [No tile or dice recipe](https://raw.githubusercontent.com/owoevan-dev/sfx-skill/main/skills/sound-effects/references/categories.md), and I found none in its recording list. It can import your own files |
| [audio-analysis-mcp](https://github.com/zachswift615/audio-analysis-mcp) | Spectrograms, onsets, compares two files | No licence shown; last pushed December 2025. Skip |
| NumPy, SciPy, Matplotlib | [Spectrograms](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.ShortTimeFFT.html) and every measurement below | **Already on this computer** |
| [FFmpeg](https://ffmpeg.org/ffmpeg-filters.html) | Converts files; `aspectralstats` reports the spectral centroid | Not installed here. Optional |

**What to measure for each clip**

| Measure | What it shows |
| --- | --- |
| Time to the peak | Silence or a soft start, which feels like lag |
| Decay time in low, middle and high bands | Material: a tile should stop quickly |
| Spectral centroid | Brightness |
| Strongest peaks | The modes to copy in synthesis |
| Peak level and clipping | Distortion |
| Loudness over the loudest 200 ms | Whether cues match. The usual [400 ms window reads short sounds too low](https://raw.githubusercontent.com/owoevan-dev/sfx-skill/main/skills/sound-effects/references/checks.md) |

Always compare with a real tile recording. A number alone means little.

## Workflow for these sounds

The numbers here are starting points (judgement).

1. **Record.** Put the phone about 20 cm from the table, in a quiet room, with noise reduction off. Use WAV or lossless if the app offers it. Capture 15 single tiles put down, 5 sets of three, one short shuffle, and 10 dice rolls. Use the hard surface you want people to picture.
2. **Cut.** The agent finds each hit, trims to about 2 ms before it, fades the end, and makes it mono. Keep the untouched recording outside the repo.
3. **Pick.** Drop any clip with voices, clipping or a double hit. You choose the final ones by ear on one listening page, beside today's sound.
4. **Build each cue.**

| Cue | Make it from |
| --- | --- |
| `discard` | 5 or 6 single clacks, about 120 ms each. Never play the same one twice in a row. Vary speed by about 3% and level by about 1 dB |
| `claim` | Two or three different clacks close together, or one real set of three being pushed down |
| `dice` | 4 to 6 single bounces, played at the times already in `sound.ts`. Those match `dice.css`, which one long recording would not |
| `turn` | Two soft struck-bar notes. Quiet, because it plays most often |
| `win` | A firm set of clacks, then a short rising struck-bar phrase |
| `draw` | Two falling notes in the same voice as `win` |

5. **Check.** Measure every clip as above. Then listen on a phone speaker during a real voice call, at the current low volume.
6. **Ship.** Import the files from `apps/web/src` so they are bundled, because Discord [blocks other domains](https://docs.discord.com/developers/activities/development-guides/networking). Load them with [`decodeAudioData`](https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/decodeAudioData). Keep the synthetic clack as the fallback until they load.
7. **Record the source.** For any CC0 file, note its title, author, link and licence, and change the "every sound is original" line in `milestone-5.md`.

**Size.** A 120 ms mono clip at 44.1 kHz and 16 bits is about 11 KB as plain WAV. Fifteen clips are about 160 KB. MP3 would be smaller and [works in every listed browser](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Audio_codecs). Avoid Opus, because the same page lists only limited Safari support.

**A prompt to give the agent**

> Here is a recording of my mahjong tiles. Cut out each single hit, measure onset, decay by band, spectral centroid and peak, and drop the bad ones. Build one page where I can play each clip beside the current `discard` sound. Do not say which sounds better; I will choose. Change `sound.ts` only after I choose.

**What would change my mind**

- **Towards synthesis for tiles:** the clips sound pasted on, or the download matters more than realism. Fit the modes to your recording first.
- **Towards ElevenLabs:** the repo becomes private, or ElevenLabs confirms in writing that committed game files are fine.

## Not verified

- **How anything sounds.** The ranking rests on descriptions, licences and how each method works. Listen to the two domino recordings before choosing them.
- **Mahjong on Freesound.** Its search reported 8 results, but I could read only 6. Other sites may have a better CC0 tile recording.
- **ElevenLabs.** I could not open its help article on publishing or its hosted MCP page. I do not know whether the hosted server makes sound effects. Its own pages disagree on the shortest length. Whether a public repo counts as "isolated audio files" is my reading.
- **Stable Audio 3.** The model page does not state a minimum length or whether it runs well without a graphics card. Its own licence file needs a login, so the terms above come from Stability's website.
- **sfx-skill.** I read parts of its code and documents, not all of it, and did not run it. Its synthesis file cites the same research as section 1.
- **Kenney's licence text**, and the Faust library's licence.
- **librosa.** Its function pages gave "not found", so I left it out. NumPy and SciPy are enough.
- **Discord on phones.** I did not test loading or playing audio files there.
