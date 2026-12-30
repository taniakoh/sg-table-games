# Tile faces: how real mahjong tiles are laid out

Researched 31 December 2026 for `apps/web/src/Art.tsx`. All positions are percentages of the tile face (W = width, H = height) unless they say "units", which means our 40 x 52 viewBox.

- **Measured**: read from SVG geometry, or from an exact render of the SVG.
- **Approximate**: measured on a photo. The tile edges include the rounded rim, so allow about 2 points either way.
- **Recommended** and **judgement**: my choice, not a source's.

## What was wrong with ours

This describes the tiles before they were redrawn from this research the same day.

1. **The corner number pushes the pattern off centre.** In the hand, `Picture` moved the middle of the pattern from (20, 26) to (24.4, 29.2): 11% of the width to the right and 6% of the height down. None of the three numbered sets I could measure shifts it sideways.
2. **8 bamboo is upside down.** Ours is an M above a W. Every modern set I looked at has the W shape on top (slanted sticks meeting at the top, `Λ`) and the M below (meeting at the bottom, `V`).
3. **7 dots is spread too wide.** The four dots below should sit in a tight block, and the three above should slope at about 30°, almost touching. Ours slope at 23° with wide gaps.
4. **The bamboo is too fat.** On the two photographed sets closest to a Singapore set, a stick is about 14% W wide. Ours is up to 20%.
5. **One colour per suit is not how tiles look.** Red, green and blue mark positions on most ranks. See [Colours](#colours).

## Recommended layout, 40 x 52

Everything is centred on **(20, 26)**. Positions follow the two photographed sets in blue, green and red, rounded to an even grid. Gaps are slightly wider than on real tiles so that they survive at 24 px. I drew this table as plain shapes at 100 px and 24 px wide: nothing collided, and the shapes stayed separate.

### Dots

| Rank | Radius | Centres (x, y) |
| --- | --- | --- |
| 1 | 13 | (20, 26) |
| 2 | 8.8 | (20, 15) (20, 37) |
| 3 | 6.2 | (12, 14) (20, 26) (28, 38) |
| 4 | 5.6 | x 12, 28 by y 15, 37 |
| 5 | 5.6 | the four of rank 4, plus (20, 26) |
| 6 | 5.2 | x 14.5, 25.5 by y 11.5, then 29.5, 40.5 |
| 7 | 5.2 | (10.4, 9.7) (20, 15.3) (29.6, 20.9), then x 14.5, 25.5 by y 31.3, 42.3 |
| 8 | 5.2 | x 14.5, 25.5 by y 9.5, 20.5, 31.5, 42.5 |
| 9 | 5.2 | x 9, 20, 31 by y 12, 26, 40 |

Smallest margins: 3.8 at the sides (rank 9) and 4.3 at top and bottom (rank 8). In a block, dots are 11 apart, which leaves a gap of 0.6. For 7, the diagonal is 30° from horizontal.

### Bamboo

Length includes the rounded ends.

| Rank | Length x width | Centres (x, y) |
| --- | --- | --- |
| 1 | about 28 x 38 | Bird centred on (20, 26) |
| 2 | 17.6 x 6 | (20, 15.8) (20, 36.2) |
| 3 | 17.6 x 6 | (20, 15.8), then x 10.4, 29.6 at y 36.2 |
| 4 | 17.6 x 6 | x 12.8, 27.2 by y 15.8, 36.2 |
| 5 | 17.6 x 6 | x 10.4, 29.6 by y 15.8, 36.2, plus (20, 26) |
| 6 | 17.6 x 6 | x 10.4, 20, 29.6 by y 15.8, 36.2 |
| 7 | 12 x 5.6 | (20, 13), then x 10.4, 20, 29.6 by y 26, 39 |
| 8 | 17.6 x 5.6 | Upright: x 10.6, 29.4 by y 15.8, 36.2. Slanted: (15.9, 16.2) at **+40°**, (24.1, 16.2) at **-40°**, (15.9, 35.8) at **-40°**, (24.1, 35.8) at **+40°** |
| 9 | 12 x 5.6 | x 10.4, 20, 29.6 by y 13, 26, 39 |

Angles are SVG `rotate()` values, clockwise from upright. Ranks 2 to 9 all fill y 7 to 45, so they look the same height in a row.

### Characters

| Part | Box | Centre | Stroke |
| --- | --- | --- | --- |
| Number | x 9.5 to 30.5, y 6.5 to 21.5 | (20, 14) | 2.8 to 3.2 |
| 萬 | x 8 to 32, y 23 to 45.5 | (20, 34.3) | 2 to 2.4 |

一, 二 and 三 do not fill the number box. Centre them on y 14 and leave the space. Keep 萬 in the same place on all nine tiles.

### With a corner number (hand only)

- Scale the whole pattern **about its own centre**: `translate(3.2 4.16) scale(.84)`. Do not move it.
- Put the number in x 2.5 to 7.5, y 2.5 to 9.5. It clears every dot and stick, with at least 0.9 to spare on 7 dots. I tested the box, not real digits.
- This number is larger than on real sets (13% H against about 10%), because ours is read on a phone (judgement).

## Evidence

### Sources

| Key | Source | Licence | Used for |
| --- | --- | --- | --- |
| **F** | [FluffyStuff tiles](https://github.com/FluffyStuff/riichi-mahjong-tiles), Japanese style, 300 x 400 | [Public domain (CC0)](https://github.com/FluffyStuff/riichi-mahjong-tiles#license) | SVG, measured |
| **J** | [Shizhao's set, "MJ2bing" and so on](https://commons.wikimedia.org/wiki/File:MJ2bing.svg), 75 x 95 | Public domain | SVG, measured |
| **Z** | [碧海风's set, "0202二餅" and so on](https://commons.wikimedia.org/wiki/File:0202二餅.svg), 140 x 200 | CC BY-SA 4.0 | SVG, measured |
| **SG** | [Full set for Malaysia and Singapore, 164 tiles](https://commons.wikimedia.org/wiki/File:MJTiles_Fullset_Malay.png), Cangjie6 | CC BY-SA 4.0 | Photo, approximate |
| **B** | [A full set in blue, green and red](https://commons.wikimedia.org/wiki/File:Mahjong_Tiles.jpg), Hlfxcuc | CC BY-SA 4.0 | Photo, approximate. Origin not stated |
| **HK** | [Canton mahjong tiles](https://commons.wikimedia.org/wiki/File:CantonMahjongTiles.jpg), Cangjie6 | CC BY-SA 4.0 | Photo, looked at |
| **JP** | [A common Japanese set](https://commons.wikimedia.org/wiki/File:Mahjong_Tiles_(1).jpg), バーレンムール | CC BY-SA 4.0 | Photo, looked at |
| **BM** | [Brooklyn Museum 28.779](https://commons.wikimedia.org/wiki/File:28.779_SL1.jpg), bone and bamboo, late 19th century | CC BY 4.0 | Photo, looked at |
| **N1** | [Yellow Mountain Imports "The Classic"](https://www.ymimports.com/products/us-cm003-a), Chinese set with numbers | Shop photo, no open licence | Photo, approximate |
| **N2** | [Yellow Mountain Imports "Rosehill"](https://www.ymimports.com/collections/american-mahjong-tiles/products/fx-at015-a), American set | Shop photo, no open licence | Photo, approximate |
| **N3** | [An ordinary mahjong](https://commons.wikimedia.org/wiki/File:Ordinary_mahjong.jpg), Tage Olsin | CC BY-SA 2.0 | Photo, approximate |
| **N4** | [Set with numbers in the corner](https://commons.wikimedia.org/wiki/File:Mahjong_tiles_(2317500747).jpg), Priscilla | CC BY 2.0 | Photo, looked at |

Learn proportions from these. Do not trace any of them. The set named ["Mahjong 2p" and so on](https://commons.wikimedia.org/wiki/File:Mahjong_2p.svg) on Commons looks like F drawn smaller, so I did not count it as independent.

### Dots

Diameter as % of W:

| Rank | F | J | Z | SG | B |
| --- | --- | --- | --- | --- | --- |
| 1 | 98 | 73 | 79 | 70 | 65 |
| 2 | 59 | 55 | 44 | 40 | 46 |
| 3 | 41 | 36 | 33 | 31 | not measured |
| 4, 5 | 41 | 36 | 33 | 25 | 28 |
| 6 | 41 | 36 | 33 | 24 | 26 |
| 7 | 41 | 29 | 33 | about 25 | 25 to 29 |
| 8 | 41 | 28 | 33 | about 26 | about 29 |
| 9 | 41 | 27 | 33 | about 26 | not measured |

- **Size.** F and Z use one size from 3 to 9. J shrinks from 7. The photographed sets have a large 1, a medium 2, a slightly larger 3, then nearly one size.
- **Centre.** The whole pattern is centred on the face in F, J and Z, to within half a point. On the photos it is centred to within the error.
- **4 and 5.** The corners of 5 match those of 4 in F and Z, and closely in SG and B. J pulls its 4 together, so its 4 and 5 do not match.
- **6 and 7.** The four red dots touch, or nearly touch, as one block in F, Z, SG, B, HK and JP. The green pair on 6 stands clear above it. J spaces its 6 as three even rows.
- **7.** The slope from horizontal is 32° in F, about 33° in SG, about 28° in B, but only 18° in J. The three dots nearly touch, and the last one sits just above the block.
- **8.** Two columns of four, touching on SG, B, HK, JP, F and Z. J leaves gaps.
- **9.** Dots touch in each row, with clear space between rows. Row pitch is 28% H in SG, 34% in F, 30% in Z and J.

Exact centres, as x, y in %:

| Rank | F | J | Z |
| --- | --- | --- | --- |
| 2 | 50 by 24.7, 75.3 | 50 by 26.9, 73.1 | 50 by 30.7, 69.3 |
| 3 | 25, 19 / 50, 50 / 75, 81 | 30.5, 19 / 50, 50 / 69.5, 81 | 29.4, 23 / 50, 50 / 70.6, 77 |
| 4 | 26, 74 by 22.5, 77.4 | 30, 70 by 33.6, 66.4 | 29.4, 70.6 by 22.9, 77.1 |
| 6 | 33.5, 66.5 by 18.5, 59.6, 81.4 | 30, 70 by 18.8, 50, 80.9 | dots touch, so not separated |
| 7 | 22.6, 16 / 50, 28.7 / 77.4, 41.5, then 33.5, 66.5 by 62.1, 84 | 19.5, 15.5 / 50, 23.2 / 80.5, 30.9, then 30.5, 69.8 by 57.3, 82.7 | dots touch |
| 8 | 32.6, 67.4 by 16.4, 38.9, 61.1, 83.6 | 31.8, 68.3 by 14.8, 38.1, 61.9, 85.3 | dots touch |
| 9 | 21, 50, 79 by 15.8, 50, 84.2 | 19.4, 50, 80.6 by 20.5, 50, 79.5 | rows at 20.2, 50, 79.8 |

**How a dot is built** (measured; 1.0 is the outer radius):

- **Outer band**: solid, from 1.0 in to 0.75 (F), 0.84 (Z) or 0.92 (J).
- **White ring**: about 0.1 thick, just inside it.
- **Flower**: petals or slots cut into the middle, reaching about 0.65 to 0.75.
- **Eye**: a white ring at about 0.06 to 0.2, with a small solid dot inside it.
- SG, B and HK have **no flower**. They show plain rings around a small centre, which is easier to draw and to read small.
- Rank 1 is its own design: a wide patterned outer ring and a red middle. The red reaches 0.44 (F) to 0.62 (Z, J). On SG and B it is a blue ring, a green ring, a thin red ring and a white centre.

### Bamboo

| | F | J | Z | SG | B |
| --- | --- | --- | --- | --- | --- |
| Long stick, W x H (ranks 2 to 6) | 28 x 46 | 13.5 x 35 | 21 x 33 | 14 x 33 | 14 x 35 |
| Short stick, W x H (ranks 7 and 9) | 23 x 29 | 13.5 x 27 | 20 x 26 | 13 x 22 | 13 x 24 |
| Long rows, distance from middle, % H | 26 | 21.5 | 21.1 | 19.4 | 19.6 |
| Short rows, pitch, % H | 33 | 31 | 29 | 24 | 25 |
| Outer columns, distance from middle, % W (5, 6) | 34 | 26 | 25 to 27 | 23 | 24 |

- **Two lengths, one width.** 7 and 9 use sticks about 20 to 35% shorter. The width barely changes.
- **4 bamboo** disagrees. Its columns stand closer than those of 5 in Z, SG, B and F. In J they match.
- **7 bamboo** is a 9 with the outer two missing from the top row.
- **8 bamboo** is two mirrored halves. Slanted sticks lean from upright by 50° in F, about 45° in Z, about 40° in SG and about 30° in J. Their outer ends run into the upright sticks.
- **BM is different.** Its 8 bamboo fans out slanted sticks, with no upright pair. Do not copy it: players today expect the W over M.

**How a stick is built** (measured on F and Z; 1.0 is the full width): three knobs, at the top, middle and bottom, each about 0.9 to 1.0 wide, with a waist of 0.57 to 0.63 between them. The middle knob is a joint, about 15% of the length. Each half has one pale line down its middle. SG and B look like a chain of three rounded beads with one thin pale line running through. That suits small tiles best.

### Characters

| | Number, W x H | 萬, W x H | 萬 top to bottom | Stroke of 一 | 萬 stroke |
| --- | --- | --- | --- | --- | --- |
| F | 66 to 83 x up to 36 | 74 x 58 | 36 to 94 | 8.5% W | 6% W |
| J | 51 to 59 x up to 40 | 46 x 43 | 47 to 91 | 3.5% W | 3% W |
| Z | 57 to 71 x up to 30 | 59 x 43 | 43 to 87 | 4.3% W | 4.8% W |
| SG | 46 to 54 x up to 32 | 58 x 44 | about 45 to 89 | not measured | not measured |
| B | 49 to 52 x about 30 | 61 x 44 | about 43 to 87 | not measured | not measured |

- **Share of the face.** The number takes about 30% H and 萬 about 44%, which is near 40:60. 萬 is as wide as the number or wider, except in J.
- **Gap.** About 1 to 2% H under tall numbers such as 伍, and over 10% under 一. In Z tall numbers just touch the height of 萬's top stroke.
- **Position.** 萬 never moves between ranks in F and Z, and by about 1% in J.
- **Centring.** Number and 萬 together are centred on the face. The number's centre is near 27 to 30% H, and 萬's near 65 to 69%.
- **Five** is written 伍 on every set I looked at. Ours draws 五.
- **Form.** All use 萬, except BM, which uses 万.

### Colours

Top to bottom, left to right. G green, R red, B blue. HK, N1 and N2 use black where SG and B use blue.

| Dots | SG | Other sets |
| --- | --- | --- |
| 1 | B ring, G ring, thin R ring, white centre | Red in the middle everywhere, as a ring or a flower |
| 2 | G / B | HK, N1, N2: black / G |
| 3 | G / R / B | HK, N1, N2: black / R / G |
| 4 | B G / G B | B, N2: G first |
| 5 | B G / R / G B | B, N2: G first |
| 6 | G G / R R R R | Same |
| 7 | G G G / R R R R | Same |
| 8 | all B | Same, or black |
| 9 | G / R / B rows | HK, N1, N2: black / R / G |

| Bamboo | SG and B | Other sets |
| --- | --- | --- |
| 2, 3, 4, 6, 8 | all G | N1 mixes in black |
| 5 | middle R, rest G | Same |
| 7 | top R, the two below it **B**, rest G | HK, N1, N2: blue or black below. F, J, Z, JP: G |
| 9 | middle column R, sides G | Same |

- **Characters:** 萬 is red on every set. The number is **blue** on SG, B and J, and black on HK, F, Z, JP, N1 and N2.
- **Two-colour style:** F, Z and JP use only dark blue and red for dots, with red on the middle of 3 and 5, the lower four of 6 and 7, and the middle row of 9. J does the same in a lighter blue.
- **Which way up:** 2, 3 and 9 dots look the same turned round, so loose photos cannot show which colour is on top. SG is a tidy display, so I trust its order more.

Recommendation: use the SG column. It is the only source labelled for Singapore and Malaysia.

### Corner numbers

| | Corner | Number height | Main pattern |
| --- | --- | --- | --- |
| N1, Chinese set | Top left, dark red | about 10% H | **Centred.** About 48 to 51% W and 45 to 49% H |
| N2, American set | Top right, red | about 12% H | **Centred** sideways, within about 1% W. About 2% H low on some ranks |
| N3 | Top left, black on suits | about 13% H | Centred sideways. **Moved down** about 4 to 8% H |
| N4 | One corner, colours vary | small | Looks centred. The angle is too steep to measure |

- **The number fits into spare space. The pattern does not make room by moving sideways.** The dots are smaller instead: about 20% W on N1's 9, against 26% on SG.
- The number is small and close to the edge. N1's centre is about 16% W and 14% H from the corner.
- One corner only. No set I saw repeats it at the bottom.
- N3 is the nearest to what ours does now, and even it moves only down.
- Yellow Mountain describes N1's numbers as [help for people learning the characters](https://www.ymimports.com/products/us-cm003-a). That is our reason too.

### Small sizes, about 20 to 34 px

I drew F, J and Z at 20, 24 and 34 px and looked at them.

- **Solid shapes last. Outlines do not.** F's filled dots and sticks still read at 20 px. J's thin outlines turn pale and grey.
- **Detail inside a dot is lost** at 24 px. Only the solid colour and one light spot remain.
- **Gaps matter more than size.** F's 8 dots merge into a block because its dots overlap. [GNOME Mahjongg's theme](https://github.com/GNOME/gnome-mahjongg/tree/main/data/themes) (GPL-3.0-or-later, look only) leaves clear gaps on 6, 8 and 9 instead.
- **Digital sets fill more of the face.** F's dots are 41% W, against 24 to 31% on SG.
- For ours at 24 px, a 0.6 unit gap is only 0.4 px, so it shows as a lighter line. If 8 dots still blur, cut the radius to 4.9 and keep the centres (judgement).
- Use the **same centres** at both sizes. Change only the detail: a solid dot with one pale eye when small, rings when large.

## Singapore and Malaysia against Hong Kong

- **Layout is the same.** SG and HK have the same arrangement on all 27 suit tiles. I found no rule that Singapore tiles place dots or sticks differently.
- **Colour differs in these two sets:** blue in SG, black in HK. This is not a firm rule. B is also blue, and its origin is not stated.
- **The extra tiles are the real difference.** SG adds cat, mouse, rooster and centipede animals, faces and 飛 tiles.
- **Corner numbers** on SG and B appear only on the flowers and seasons, not on the suits. So a number on suit tiles is a help for new players, not a Singapore habit.
- The National Museum of Singapore has a [mid-20th-century set used in Singapore](https://www.roots.gov.sg/Collection-Landing/listing/1450583). In its photo the dots and bamboo look like the usual layout, but it is too small to measure. No open licence is shown.

## Not verified

- **Photo figures** come from one tile per rank, with edges placed by eye. SG tiles are only about 100 px wide in the photo.
- **SG is one set by one uploader.** I did not find a Singapore maker's own drawing or a close-up from a museum.
- **N1, N2 and N3** are Western or export sets. I found no Singapore set with numbers on the suit tiles, which does not prove there are none.
- **The recommended characters** were not drawn, only given as boxes. Check their balance by eye.
- **Phones.** The table was tested in a desktop browser only.
- **Commercial apps** were not checked, so "digital sets" here means F, J, Z and GNOME.
