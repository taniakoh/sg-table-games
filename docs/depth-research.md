# Depth: giving the table and background a real place

Researched 30 December 2026 for the client in `apps/web`. "Seen" means I looked at the picture and am describing it. "Judgement" means no source says it. Contrast figures are calculated from the colours in `apps/web/src/style.css`. Nothing here was built, or tested on a phone.

**Since then:** steps 1 to 5 below are built, with slightly different colours. Step 6 is not. "Now" in this file means the terrazzo table before that change.

## Recommendation

**Stay with illustrated 2D, drawn from slightly above, with one light.** Do not tilt the table, and do not use a photo as the background. The illustrated look is not enough by itself, though. Three things cause the flatness now, and more detail would not fix them:

1. **Everything is pale.** The table top against the wall is 1.2:1. The sun patch against the wall is 1.1:1. A tile against the table top is 1.5:1. Nothing separates near from far.
2. **The background is the wrong surface.** We look down on the table, so what lies behind it should be the floor, not a wall.
3. **The table has no side.** Its rim is a flat outline, so it reads as a drawn border, not a thick object.

One finding affects the current art. The museum tables I found are **marble on a wooden base**. No source I opened shows a terrazzo top or a mosaic rim in a kopitiam. Terrazzo and mosaic are recorded as [traditional floor finishes for the covered walkway](https://www.ura.gov.sg/conservation/conservation-resources/understanding-the-shophouse/) outside shophouses. So: marble on the table, pattern on the floor.

## What to do first

In this order. Each step can be judged alone. Colours are starting points to try, not final values.

1. **Fix the values before adding detail.** Make the floor darkest, the table top middle, and the tiles brightest. Darken the top from `#d6cebe` to about `#b4b9b1`, a marble in shade. Tiles against it go from 1.5:1 to 1.9:1, and `--text` on it is still 6.9:1. `--quiet` is only 3.6:1 there, so keep small grey text on plates and pills. Check the screen in greyscale.
2. **Turn the wall into a floor.** Replace the `html` gradient with a muted tiled floor, about `#7d4a38` terracotta, or a patterned cement tile. Keep the joints low in contrast and larger than a game tile. The lobby title and other text that sits straight on the background must then change: `--paint` on that floor is 1.0:1, while `--light` is 6.7:1.
3. **Give the table a thick edge.** Drop the brown ring and mosaic. Run the marble to the edge with a thin light lip, then show a dark wooden side below the **near** edge only, about 10 to 14 px on a phone. The tiles already show their near side this way.
4. **Set one light, from the upper left.** Give the table two shadows: a tight dark one where it meets the space below, and a wide soft one falling to the lower right. Move the tile, avatar, plate and button shadows to the same direction, with smaller offsets for lower things.
5. **Add a pool of light and quieter corners.** Use one soft highlight on the upper left of the marble and a gentle darkening at the screen edges. Break the sun on the floor into window-shaped patches, and stop them at the table's shadow.
6. **Put a few things at different heights.** Tuck chair seats and backs partly under the rim behind the players. On wide screens only, add one cup and saucer near a corner, away from tiles and buttons. Keep all of it still.

Steps 1 to 5 need only CSS and small SVG. Stop and look after step 5: step 6 may not be needed on a phone.

**How much of it shows.** At 844 x 390 the CSS leaves about 67 px of background at each side and a thin strip above. In portrait it is roughly 20 px at each side. Most of the depth must therefore come from the table's edge and shadow. A detailed room would mostly be hidden.

## Evidence

### 1. What makes a kopitiam recognisable

| Part | What a source states | Seen in pictures (for drawing) |
| --- | --- | --- |
| Table top | The usual set from the 1950s to 1980s was a wooden table with a marble top, [round, square or hexagonal](https://www.roots.gov.sg/Collection-Landing/listing/1336384). One 1960s top is [77 x 77 x 2 cm](https://www.roots.gov.sg/Collection-Landing/listing/1155343). | White marble with faint grey clouding, not bold veins. A [round one](https://www.roots.gov.sg/Collection-Landing/listing/1336384) and [one with cut corners](https://www.roots.gov.sg/Collection-Landing/listing/1077092) |
| Table edge | Not described | The slab sticks out past the base and has a stepped, rounded lip. Below is a dark wooden band, set back a little. |
| Legs | [Legs varied](https://www.roots.gov.sg/Collection-Landing/listing/1336384); [strong wooden legs](https://www.roots.gov.sg/stories-landing/stories/hawker-culture) | A thick turned centre post with four thinner turned posts, on scrolled feet |
| Chairs | Bentwood, with a [spindle back and moulded plywood seat](https://www.roots.gov.sg/Collection-Landing/listing/1336386), some with patterned seats. Made in Czechoslovakia; the first came in the late 1930s | Nearly black frame, round red-brown seat, three turned spindles, a hoop joining the legs. From above: a round seat and a slightly curved bar |
| Later furniture | [Plastic chairs and tables](https://www.roots.gov.sg/ich-landing/ich/traditional-breakfast-of-kaya-and-kopi) in many shops | Bright red or green plastic chairs, round tops on metal legs |
| Floor | Walkway floors: [cement screed, terracotta or clay tiles, terrazzo, mosaic, granite](https://www.ura.gov.sg/conservation/conservation-resources/understanding-the-shophouse/). Early ones were often red cement. This is about shophouses, not kopitiams alone. | Chin Mee Chin, an old Katong shop: a small black and white pattern under the tables, red tiles on the walkway |
| Walls | Chin Mee Chin kept its [original mosaic tiles](https://biblioasia.nlb.gov.sg/vol-5/issue-4/jan-2010/chin-mee-chin-coffee-cake/) | Tiles to about shoulder height, white with black marbling and a narrow border, and cream paint above |
| Windows | [Timber casements, some with shutters or louvres; iron bars](https://www.ura.gov.sg/conservation/conservation-resources/understanding-the-shophouse/) on ground-floor windows of homes | Many kopitiams are open at the front, so light comes in low from the street |
| Fans | Chin Mee Chin kept its [old ceiling fans](https://biblioasia.nlb.gov.sg/vol-5/issue-4/jan-2010/chin-mee-chin-coffee-cake/) | Three long blades on a short rod |
| Lights | Nothing found | Bare fluorescent tubes on a white ceiling |
| Cups | [Thick porcelain with floral prints or a supplier's logo](https://www.roots.gov.sg/Collection-Landing/listing/1101714) | Cream cup, dark green flowers, small round handle, wide saucer |
| Under the table | A [spittoon under every table](https://www.roots.gov.sg/Collection-Landing/listing/1101714) | Skip it (judgement) |

**The mosaic rim.** Its nearest relative is the void deck games table. A National Library photo record describes one as concrete covered in mosaic, but I saw that only in a search result: the page itself gave "not found". Keeping the rim is a fair choice for a game with this name. It is just not a kopitiam detail, and its small bright chips compete with the tiles (judgement).

**A white top would hurt.** Pure white marble against an ivory tile is about 1.0:1. That is why step 1 uses marble in shade.

### 2. Openly licensed references

I opened each item's own page and read the licence there. Flickr sizes come from Openverse and may not be the largest available.

| Item | Author | Licence | Size | Good for | Watch for |
| --- | --- | --- | --- | --- | --- |
| [Old-style Chinese marble table](https://www.flickr.com/photos/avlxyz/4580708777/) | Alpha (avlxyz) | CC BY-SA 2.0 | 686 x 1024 | **Best table reference:** lip, wooden band, turned legs, shadow below | A restaurant in a Kuala Lumpur mall. Blurred people behind |
| [Cup and eggs on marble](https://www.flickr.com/photos/49503031667@N01/52380650) | Tym | CC BY-SA 2.0 | 768 x 1024 | Real marble colour in shade, soft contact shadows | None seen |
| [Marble top against a bright doorway](https://www.flickr.com/photos/49503031667@N01/52380648) | Tym | CC BY-SA 2.0 | 1024 x 768 | Light from one side, dim room, sheen on stone | Identifiable people |
| [Wall tiles](https://www.flickr.com/photos/49503031667@N01/52380649) | Tym | CC BY-SA 2.0 | 768 x 1024 | Marbled wall tile and border | A business name on a calendar |
| [Closed coffee shop, tables stacked](https://www.flickr.com/photos/102748040@N03/49752683181) | Jnzl's Photos | CC BY 2.0 | 1024 x 768 | **Best room reference:** fans, low sun across a tiled floor, long shadows | No people. Posters on a pillar |
| [Chin Mee Chin, seating outside](https://commons.wikimedia.org/wiki/File:Chin_Mee_Chin_Confectionery_(2025)_-_img_07.jpg) | Chainwit. | CC BY 4.0 | 4032 x 3024 | Patterned floor, fan, painted wall, striped awning | Large shop name, one person. Do not copy the sign or mural |
| [Void deck in the sun](https://commons.wikimedia.org/wiki/File:Voiddecksg.jpg) | Gizer Esigues | CC BY-SA 4.0 | 6630 x 5304 | **Best light reference:** cream walls, hard-edged sun, soft shade | None seen |
| [Stone table for checkers](https://commons.wikimedia.org/wiki/File:Stone_table_for_checkers.jpg) | ProjectManhattan | CC BY-SA 3.0 | 3143 x 2204 | How a thick slab looks from above, with a visible side | A void deck, not a kopitiam |
| [Kopi O cup](https://commons.wikimedia.org/wiki/File:Kopi_O.jpg) | Digital Terrorist | CC BY-SA 2.0 | 1024 x 768 | Cup, saucer and green floral print | Draw our own flowers |
| [Marble 012](https://ambientcg.com/view?id=Marble012) | ambientCG (no person named) | CC0 | 1K to 8K; 1K JPG set is 4 MB | Pale grey marble that could be used directly | Patches are stronger than on the museum tables; lower the contrast |
| [Teak Veneer](https://polyhaven.com/a/teak_veneer) | Jenelle van Heerden | CC0 | 1K to 8K, 1 m wide | Wood grain for the table's side | Lighter than the museum tables; darken it |

**What the licences mean here.** [CC BY](https://creativecommons.org/licenses/by/4.0/) needs credit. [CC BY-SA](https://creativecommons.org/licenses/by-sa/4.0/) needs credit, and an adapted version must carry the same licence. CC0 needs neither. My judgement, not legal advice: look at the BY and BY-SA photos to learn how things look, but do not trace, crop or paint over them. Ship only our own drawings, or the two CC0 textures. Using even a CC0 texture would mean changing "Every picture and sound is original" in `docs/milestone-5.md`.

The Roots museum pictures are the best table and chair references of all. Their pages show a National Heritage Board copyright notice and no open licence, so look at them but do not use them.

### 3. Techniques, and what they cost

The cost column is judgement unless linked. Two facts matter most. Anything with a blur, [shadows included, takes longer to paint](https://web.dev/articles/simplify-paint-complexity-and-reduce-paint-areas) than a plain shape. And Discord [keeps using the CPU, memory and GPU](https://docs.discord.com/developers/activities/design-patterns) beside the game.

| Technique | Why it gives depth | Cost on a phone | Use it? |
| --- | --- | --- | --- |
| Light to dark order | Valve's art guide says lightness and darkness [create the illusion of depth](https://help.steampowered.com/en/faqs/view/0688-7692-4D5A-1935) and suggests checking in greyscale | None | **Yes, first** |
| One light, two shadows | Material Design pairs a [sharp directional shadow with a soft ambient one](https://m2.material.io/design/environment/light-shadows.html), and says higher things cast larger shadows | Low while still. `box-shadow` takes [several layers and does not affect layout](https://www.w3.org/TR/css-backgrounds-3/#box-shadow) | **Yes** |
| Rim lip and thick side | Shows the table is an object. Seen on the museum tables | Very low: solid shapes, gradients or unblurred shadows | **Yes** |
| Light pool and vignette | Draws the eye to the middle | Very low: one or two gradients. Check for visible bands on dark ones | **Yes, gently** |
| Texture | Gives a surface scale and material | Low as a small repeating SVG. Today's `terrazzo.svg` is 3.8 KB, 1.4 KB gzipped | **Yes, faint.** Valve advises [areas of rest](https://help.steampowered.com/en/faqs/view/0688-7692-4D5A-1935) with little detail |
| Things in front and behind | Overlap is a strong depth cue. Your hand already lies in front | Low | **A little** |
| Blurred background | Suggests focus. Apple uses blur to [separate foreground from background](https://developer.apple.com/design/human-interface-guidelines/materials) | Live `filter: blur()` on a full screen is a poor trade. Draw it soft instead | **Only if drawn in** |
| `backdrop-filter` | Frosted panels | High over a large area. [In all current browsers only since September 2024](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/backdrop-filter) | **No.** Solid plates read better |
| Large background picture | Rich detail | At two pixels per point, 844 x 390 takes about 5 MB of memory once decoded, and a 1920 x 1080 one about 8 MB, however small the file | **Avoid**; it is mostly hidden |
| Parallax | Layers shift at different speeds | Moves large layers, and needs a pointer or motion sensor | **No** |
| Slight perspective | Stronger sense of a room | See section 4 | **No**, but show the near side |

**Performance rules**

- Keep the scene still, and separate from anything that changes. A small change can make the browser [repaint a much larger area](https://web.dev/articles/simplify-paint-complexity-and-reduce-paint-areas).
- If something must move, animate only [`transform` and `opacity`](https://web.dev/articles/animations-guide). Do not animate a shadow's blur.
- Keep tile shadows to one or two small layers, because a late game shows dozens of tiles.
- Do not add `will-change` until a profile shows a need. Extra layers [use memory](https://web.dev/articles/simplify-paint-complexity-and-reduce-paint-areas).

**Motion.** The safest choice is none.

- Movement that starts by itself, lasts over five seconds and runs beside other content [needs a way to pause, stop or hide it](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html) (Level A). A turning fan or its shadow would count, so draw the fan's shadow still.
- W3C's guidance on [motion set off by a user's action](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html) (Level AAA) names parallax as often not essential.
- Anything added later must respect [`prefers-reduced-motion`](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion). The current rule in `style.css` stops transitions only, not keyframe animations.

**Text.** Pictures behind text [must still leave enough contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html). Check against the lightest and darkest part of the floor, or keep text on solid pills and plates.

**Discord limits**

- Everything goes through Discord's proxy, and [requests to other domains are blocked](https://docs.discord.com/developers/activities/development-guides/networking) unless mapped. Bundle all art with the client.
- That page does not mention `data:` or `blob:` pictures. Keep `assetsInlineLimit: 0` in `vite.config.ts`.
- I found no size limit for an Activity's own files. Discord only asks for [load times as low as possible](https://docs.discord.com/developers/activities/design-patterns). Cloudflare allows [25 MiB a file](https://developers.cloudflare.com/workers/platform/limits/), far above what we need. A sensible budget is under 50 KB for the whole scene (judgement).
- Discord can report [when a phone is getting hot](https://docs.discord.com/developers/activities/development-guides/mobile). A still scene should not need it.

**From other games.** Blizzard gave a [talk on Hearthstone's interface](https://gdcvault.com/play/1022036/Hearthstone-How-to-Create-an) at GDC 2015. I read only its summary, so I draw nothing from it. It is worth watching for how a flat game is made to feel like an object. Take no art from it.

### 4. Three directions compared

Mostly judgement, apart from the linked facts and the calculations.

| | Illustrated 2D | Photo-realistic 2D | Tilted 3D |
| --- | --- | --- | --- |
| **Tile readability** | Best. We control every value behind the tiles | Risky. Real marble is near white, like the tiles, and its veins add noise | Worse. Tiles get shorter: 9% at a 25° tilt, 18% at 35°. Perspective also shrinks the far ones, and they are already 24 px wide |
| **Existing SVG tiles** | Match as they are | Look pasted on unless redrawn with photo-like light | Need thickness and sides, or they look like stickers |
| **File size** | A few KB to tens of KB | Likely hundreds of KB, for several screen shapes | None extra in CSS. A 3D library is large |
| **Effort** | Small: steps 1 to 5 change the CSS, `TableTop.tsx` and one or two SVGs | Medium: finding, lighting, cropping and licensing pictures | Large: layout, tap areas, tile fitting and every screen size |
| **Main risk** | Looks bland if the values stay close together | Mixed styles, licences, shop names and faces | Breaks what works. CSS also [flattens 3D](https://www.w3.org/TR/css-transforms-2/#grouping-property-values) inside elements using `isolation: isolate` or scrolling `overflow`, and `.table` and the side players use them |
| **Fits all screens** | Yes. CSS and SVG stretch | Needs separate crops | Portrait suffers most |

**Choose illustrated 2D.** It is the only one that improves depth and tile readability together. The middle path is allowed: a faint CC0 marble or wood texture under drawn light, if plain gradients look like plastic.

**What would change my mind**

- **Towards photo textures:** after step 5, players still call the table flat, and a trial texture keeps tiles at least as easy to read.
- **Towards a tilt:** tiles grow to about 40 px or the game becomes desktop only, and a trial shows people read discards as fast as they do now.
- **Towards less:** a mid-range phone drops frames or gets hot. Remove the wide shadow and props first.

A cheap test before building all of it: show two screenshots at 844 x 390, now and after steps 1 to 4, to a few players. Ask which tile was thrown last, then ask which one feels like a table.

## Not verified

- **Terrazzo and mosaic tables.** Not finding them in a kopitiam does not prove there were none. The National Library's photo record, the National Heritage Board's void deck booklet and one planning page on walkway floors gave "not found".
- **National Archives.** I searched but did not open any of its photos.
- **Floors, walls and lights** inside kopitiams rest mainly on pictures of one shop, Chin Mee Chin, from 2005 to 2025. It may have been renovated in between.
- **Phone cost.** Nothing was measured. The memory figures are width x height x 4 bytes.
- **Discord.** I did not test how it treats inline pictures.
- **Pictures with people or shop signs.** A photo's licence does not cover a person's likeness or a shop's trademark. This is another reason to look and not ship.
