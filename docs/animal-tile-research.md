# Animal tiles: how to redraw the cat, rat, rooster and centipede

Researched 31 December 2026 for `apps/web/src/Art.tsx`. Licences were read from the licence file or file page on that day. Descriptions of tiles come from looking at the linked photos.

## Recommendation

**Draw all four from scratch, as whole animals in action, in the flat-ink style of the Discord cover.** Real tiles show a cat prowling with its tail up, a rat running, a rooster strutting and a centipede wriggling. Ours are a cat's face, a rat's face, a rooster's head and a cropped bug, all staring blankly.

| When | What | Why |
| --- | --- | --- |
| **First** | Four black silhouettes, viewed at 12, 20 and 40 px | If a shape fails in plain black, colour will not save it |
| **Then** | Flat colour, thick `INK` outline, one eye each | Matches `Print.tsx` and the cover |
| **Then** | Make each pair one chase: the cat faces right at a rat running off to the right, and the rooster faces right at the centipede | These pairs score, and this is the order we draw them in |
| **Only if drawing fails** | OpenMoji cat, rat and rooster, plus our own centipede | Closest open style, but it brings share-alike terms |
| **Skip** | Tracing Cangjie6's tiles, matchbox scans or generated art | Reasons below |

## Why the current ones look sad

I rendered the current art at 220, 60, 28 and 22 px. These reasons are our judgement, except where a source is linked.

| Tile | What is wrong |
| --- | --- |
| All four | No pose. Three are heads only, and nothing is happening. Google's emoji studies found people ["overwhelmingly prefer full-body animals over floating heads"](https://blog.google/products-and-platforms/platforms/android/world-emoji-day-noto-3d/). |
| Cat | Big round eyes, no brows and a small flat mouth. It looks worried. |
| Rat | Eyes set wide with nothing around them, and a heavy pointed face. The tail, its best feature, is missing. |
| Rooster | The liveliest, but it has no tail or feet. The beak is amber (`#eda81c`), a colour to avoid. |
| Centipede | The body is cut off by the edge of the tile, with about seven legs showing. At 22 px it reads as an ant. |

They also have no outline and a darker right half. The cover has a thick black outline and flat colour, so the two look like different games.

## How real sets draw them

| Animal | Pose | Colours seen | Seen in |
| --- | --- | --- | --- |
| **Cat** | Whole body, prowling. Head low and turned to you, front paws reaching, back end high, **tail straight up**. Long whiskers. | Black and white with blue paws; blue, green and red; black patches with a red and gold saddle cloth | [Malaysian/Singapore tiles](https://commons.wikimedia.org/wiki/File:Mala_tiles.png), [set 38c](https://www.themahjongtileset.co.uk/wp-content/uploads/IMG_0265-1000x1404.jpg), [Mahjong Treasures](https://www.mahjongtreasures.com/2014/01/26/737/) |
| **Rat** | Side view, low and hunched or running. Pointed nose, **very long curling tail**. Smaller than the cat. | Mostly blue, with green or red touches | The same three |
| **Rooster** | Side view, chest out, **huge arched tail**, big comb, large feet. | Red comb and feet, blue chest, green tail | [Malaysian/Singapore tiles](https://commons.wikimedia.org/wiki/File:Mala_tiles.png), [Sloperama's set](https://sloperama.com/mahjongg/malaysian.html), [a set on sale now](https://www.chopsueyclub.com/products/white-singaporean-mahjong-set) |
| **Centipede** | Seen from above, **upright in a gentle S**. Legs like a comb down both sides, two long feelers, a forked tail. No face. | Green or blue body, red feelers and tail | [Malaysian/Singapore tiles](https://commons.wikimedia.org/wiki/File:Mala_tiles.png), [Sloperama's set](https://sloperama.com/mahjongg/malaysian.html) |

- **Pairs.** One collector says [the rooster gets the centipede and the cat gets the rat](https://www.mahjongtreasures.com/category/mahjong-tiles/). Our [spec](mahjong-spec.md) scores the same pairs.
- **Numbers.** The two sets with all four animals that I could see have none, although the flowers in [one of them](https://sloperama.com/mahjongg/malaysian.html) do. Two older sets number their cat 3 and rat 4, after a rich man and a pot of treasure ([first](https://www.themahjongtileset.co.uk/wp-content/uploads/IMG_0265-1000x1404.jpg), [second](https://www.mahjongtreasures.com/understanding-the-makeup-of-the-tiles-in-your-mahjong-set/)). So no number is right for us.
- **Direction.** Cat and rat usually both face left, as if running the same way. The rooster faces either way.
- **Names.** None of these animal tiles has a name on it, which fits our rule.
- **Variation.** Sets differ a lot. Other pairs include [a bird and a spider](https://www.themahjongtileset.co.uk/?p=4964), and [a fisherman and a fish](https://www.mahjongtreasures.com/2016/10/16/singapore-in-the-1930s/). Another tray shows [pigs, a monkey, a turtle and a spider](https://commons.wikimedia.org/wiki/File:Animal_tiles.jpg).
- **Colour.** Real tiles use a few paints (red, green, blue, black), split by body part and not by what the animal really looks like. A blue rat and a green centipede are both true to the table.

These are poses to learn from. Do not trace the photos: each belongs to its photographer, and a tile design may belong to its maker.

## Openly licensed art

| Source | Licence, and where I read it | What it asks | Cat | Rat | Rooster | Centipede | Fits our style? |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [FluffyStuff](https://github.com/FluffyStuff/riichi-mahjong-tiles) | Public domain, CC0 ([LICENSE.md](https://raw.githubusercontent.com/FluffyStuff/riichi-mahjong-tiles/master/LICENSE.md)) | Nothing | No | No | No | No | Has no animals |
| [Cangjie6, Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Animals_(Mahjong)) | CC BY-SA 4.0 ([cat](https://commons.wikimedia.org/wiki/File:MJat1-.svg), [mouse](https://commons.wikimedia.org/wiki/File:MJat2-.svg), [rooster](https://commons.wikimedia.org/wiki/File:MJat3-.svg), [centipede](https://commons.wikimedia.org/wiki/File:MJat4-.svg)) | Credit, link, say what changed, [share changed art under the same licence](https://creativecommons.org/licenses/by-sa/4.0/legalcode.en) | Yes | Yes | Yes | **Doubtful** | No. Thin lines, stiff poses |
| [Gary1910, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:MJAT4.jpg) | Public domain, stated on the centipede's page | Nothing | Yes | Yes | Yes | Yes | No. About 45 x 56 px each, too small to use |
| [game-icons.net](https://game-icons.net/tags/animal.html) | CC BY 3.0, or CC0 for some artists; not these ([license.txt](https://raw.githubusercontent.com/game-icons/icons/master/license.txt)) | [Credit, link, say what changed](https://creativecommons.org/licenses/by/3.0/). A [menu page](https://game-icons.net/faq.html) is enough | [Yes](https://game-icons.net/1x1/lorc/cat.html) | [Yes](https://game-icons.net/1x1/delapouite/rat.html) | [Yes](https://game-icons.net/1x1/delapouite/rooster.html) | [Yes](https://game-icons.net/1x1/lorc/centipede.html) | Partly. One colour, by two artists. The centipede runs off the frame |
| [OpenMoji](https://github.com/hfg-gmuend/openmoji) | CC BY-SA 4.0 ([LICENSE.txt](https://raw.githubusercontent.com/hfg-gmuend/openmoji/master/LICENSE.txt)) | As Cangjie6 | [Yes](https://openmoji.org/library/emoji-1F408/) | [Yes](https://openmoji.org/library/emoji-1F400/) | [Yes](https://openmoji.org/library/emoji-1F413/) | No | Closest: thick outline, flat fill. But calm, and the cat has no face |
| [Twemoji](https://github.com/jdecked/twemoji) | CC BY 4.0 for the art ([LICENSE-GRAPHICS](https://raw.githubusercontent.com/jdecked/twemoji/main/LICENSE-GRAPHICS)) | Credit; an About page is fine | Yes | Yes | Yes | No | No. No outline; plain and still |
| [Noto Emoji](https://github.com/googlefonts/noto-emoji) | README: most images Apache 2.0. The root LICENSE is the font licence | [Include the licence, mark changed files, keep notices](https://www.apache.org/licenses/LICENSE-2.0.txt) | Yes | Yes | Yes | No | No. No outline, and the rooster uses gradients. Its strutting pose is the best of these |
| [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) | MIT ([LICENSE](https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/LICENSE)) | Keep the copyright and licence text | Yes | Yes | Yes | No | No. No outline in the `Flat` version; blocky and still |

**The centipede is the gap.** [Unicode's insect list](https://unicode.org/Public/emoji/latest/emoji-test.txt) has none, so no emoji set will. game-icons.net is the only usable source of all four that I found.

**Avoid Cangjie6's centipede.** Its page credits the drawing to [parkjisun on the Noun Project](https://thenounproject.com/icon/centipede-1026152/). That page says "Royalty-Free Icon" and shows no Creative Commons licence, so I could not confirm that it may be shared as CC BY-SA.

## What makes a small animal read, and look lively

On the table, animals are about 0.85 of the tile's width. In the working copy of `style.css` on the day, that is about 20 px on a 24 px tile, and 12 px in the most crowded row. The art is drawn on a 40-unit square, so a 3-unit line is 1.5 px at 20 px, and under 1 px at 12 px.

### From the people who make icons and characters

| Rule | Source | For our tiles |
| --- | --- | --- |
| Design the silhouette first; it must be "identifiable at first read". Solve problems "using silhouette only" | [Valve, Team Fortress 2](https://cdn.steamstatic.com/apps/valve/2008/GDC2008_StylizationWithAPurpose_TF2.pdf) | Give each its own outline: tail up, tail trailing, big fan, S with legs |
| Whole animals beat heads. Props hurt understanding | [Google, Noto 3D](https://blog.google/products-and-platforms/platforms/android/world-emoji-day-noto-3d/) | Bodies, and no fish, cheese or grass |
| Large-bodied animals are drawn from the side. Leave a gap at least as wide as the outline between two lines | [OpenMoji style guide](https://openmoji.org/styleguide/) | Side view for cat, rat and rooster |
| "Too many details can make an interface icon confusing or unreadable". Keep detail, line weight and view consistent across a set | [Apple, Icons](https://developer.apple.com/design/human-interface-guidelines/icons) | One outline width for all four |
| Fill about 80% of the canvas, and drop detail at small sizes | [Apple, Icons](https://developer.apple.com/design/human-interface-guidelines/icons), written for document icons | Keep the whole animal inside the edge |
| Simple symbols, "not too many extraneous details", last | [Susan Kare](https://creativebloq.com/apple/mac-os-icons-susan-kare-5132740) | Two or three features each |
| Check at real size as you draw | [Kare did, with MacPaint](https://web.stanford.edu/dept/SUL/sites/mac/primary/interviews/kare/trans.html) | Judge at 12 and 20 px, not zoomed in |

### Eyes and brows

Raised inner brows make eyes look bigger, and [resemble the face people make when sad](https://pubmed.ncbi.nlm.nih.gov/31209036/). That study is about dogs' faces, not drawings. Applying it here is our judgement:

- Slant the top of the eye **down towards the nose** for a sly or keen look. Never up towards the middle.
- Cut the top off the eye with a flat lid. A full round eye looks lost.
- Put the pupil to one side: the cat looks ahead at the rat, and the rat looks back.
- At 12 px an eye is one dot. Let the pose carry the mood.

### Brief for each tile

Our own designs. Use `INK`, `RED`, `GREEN`, `PAPER` and the tile blue (`#1d4fa3`). No amber.

| Tile | One idea | Keep | Leave out |
| --- | --- | --- | --- |
| Cat | About to pounce | Low chest, high rump, tail up in a hook, slanted eye, half a grin | Stripes beyond two or three, whiskers at small sizes |
| Rat | Getting away with it | Stretched run, big ear, long whip of a tail, a look back | Toes, fur |
| Rooster | Boss of the coop | Chest out, open beak, red comb, three fat tail feathers, one foot up | Small feathers |
| Centipede | Coming for you | Fat S from corner to corner, 5 or 6 thick pairs of legs, curved feelers, forked tail | A cute face, thin legs |

- Start with a 3-unit outline, and thicken it if it fades at 12 px.
- The cover prints colour slightly off the black line. Keep that slip under 1 unit here, or it will blur.
- Hand tiles are taller (40 x 52), so check the same drawing there. Animals are laid down at once, so the table size matters most.

## Public-domain style references

For looking at only. The style is what we want, not the picture.

| Reference | What to learn | Stated rights |
| --- | --- | --- |
| [Cock on Barrel matchbox label](https://commons.wikimedia.org/wiki/File:Matchbox_label_-_Rooster_on_Barrel_-_Sweden_(circa_1920s)_-_MBP1121287396.jpg), Sweden, circa 1920s | Two inks, proud pose, full tail | Commons: public domain in the US, as anonymous and published before 1931. The page dates it "1920s-1930s" |
| [Cat and Mouse matchbox label](https://commons.wikimedia.org/wiki/File:Matchbox_label_-_Cat_and_Mouse_(circa_1940s)_-_MBP1486921823.jpg) | The pair as one chase; slanted eye | **Do not rely on it.** Marked as published before 1931, but dated 1940s-1950s |
| [Black Cat matchbox label](https://commons.wikimedia.org/wiki/File:Matchbox_label_-_Black_Cat_-_Czechoslovakia_(circa_1940s)_-_MBP1214541241.jpg), Czechoslovakia | A solid black shape that reads at once | **Do not rely on it.** The same clash of dates |
| [Plaque with the five poisonous creatures](https://www.metmuseum.org/art/collection/search/40808), China, 19th century | A centipede as a lucky charm that guards the house | The Met: Public Domain, free for any use |
| [Five poisonous creatures gauze](https://www.metmuseum.org/art/collection/search/44109), China, 1573-1620 | A centipede as a flat pattern | The Met: Public Domain |
| [Hollyhocks and Cats](https://www.metmuseum.org/art/collection/search/51660), China, Ming dynasty (?) | Bold patches on a cat | The Met: Public Domain |
| [Rooster papercut](https://www.horniman.ac.uk/object/27.8.63/8viii), Guangdong | One colour, cut-out detail | No licence shown on the page. Look only |

I found no firecracker label with clear open rights. The Museum of Anthropology in Vancouver has [a rooster one](https://www.rrncommunity.org/items/509053), but its page refused automated reading. Getty [sells a licence](https://www.gettyimages.fi/detail/uutiskuva/an-original-firecracker-label-dating-from-between-1930-and-uutiskuva/90015691) for another.

## Three ways to do it

| | Draw from scratch | Adapt open art | Commission or generate |
| --- | --- | --- | --- |
| **Rights** | Ours, no conditions | Credit always. With CC BY-SA, changed art must stay CC BY-SA | A commission needs written rights. Generated art has unclear origins, which sits badly with "original or openly licensed" |
| **Centipede** | Yes | Only game-icons.net, and it needs redrawing | Yes |
| **Matches the cover** | Yes: the same inks and helpers | No. Pose, line and colour would all change, so most of the work remains | An illustrator could. Generated pictures are hard to keep consistent across four |
| **Works at 12 to 20 px** | We control it | Partly | Needs checking and cleaning into simple SVG |
| **Cost** | Several rounds of drawing | Less at first, then the same | Money and waiting, or cleaning up |
| **Risk** | The drawing may be weak | A mixed set | Copying someone without knowing |

**Draw from scratch.** The current problem is pose and expression, and no open set solves either. If two rounds still look weak, commission an illustrator with the brief above. The flowers and seasons are also flat shapes with no outline, so check that new animals do not look odd beside them.

## Not verified

- **Museum sets.** I found no museum record that shows animal tiles. The [National Museum of Singapore's set](https://www.roots.gov.sg/Collection-Landing/listing/1450583) does not mention any, and none show in its photo. The evidence is collectors, one shop and Commons photos.
- **How common each design is.** Only two photos show all four animals, and I found no manufacturer's own drawing. The shop's photo shows only its rooster.
- **Rooster and centipede on older tiles.** Collectors describe them, but I found no clear old photo.
- **parkjisun's centipede.** Its terms when it was copied are unknown.
- **Gary1910's other three tiles.** I saw the pictures but opened only the centipede's licence page.
- **Noto's image licence.** Only the README says Apache 2.0. I found no licence file in its `2D` folder.
- **Public domain outside the US.** Old labels may still be protected elsewhere, including Singapore.
- **The dog study.** I read a search extract of the abstract, not the paper.
- **The new designs.** The brief is untested until someone draws it. This is not legal advice.
