# Milestone 5: public release

Final art and sound, a privacy policy and terms, then verification and discovery.

## Done when

- [ ] The app is verified and can be launched in a server with 25 or more members.
- [x] Every picture is original. Every sound is too, except the discard and claim recordings, which are free to use and credited in `apps/web/public/sounds-licence.txt`.
- [ ] The privacy policy and terms are public.

Milestones 3 and 4 still need their group game with real people. Play it before applying, because reviewers may open the game.

## Look and sound

- The name stays SG Table Games.
- The look is a kopitiam in the afternoon: one round-cornered marble table on a dark wooden base, seen from above on a green-tiled floor. The floor is darkest and the tiles are brightest. All light comes from the upper left, so shadows fall to the lower right. `marble.svg`, `floor.svg` and `sun.svg` in `apps/web/src` are drawn for this game. `docs/references.md` and `docs/depth-research.md` have the ideas behind it. `apps/web/src/style.css` holds the colours. All text has a contrast of at least 4.5:1.
- `apps/web/src/Art.tsx` draws all 46 faces. The Chinese characters are strokes, so they do not depend on a device's fonts.
- The suits look like real tiles: the right number of dots or sticks, or a Chinese number above 万. The dots are iced gem biscuits, the bamboo has the thick outlines of the animal tiles, and 1 bamboo is a mata puteh, the green songbird of void deck bird corners, so that it matches its suit. The flowers grow in Singapore: 1 is Vanda Miss Joaquim, the national flower, then bougainvillea, frangipani and ixora. The seasons are small scenes in a round frame, like old printed labels: blossom, sun over the sea, red hills under the moon, and snowy mountains. Positions, sizes and which colour goes where follow measurements of real sets in `docs/tile-research.md`. Real sets print 萬; ours has the simpler 万, which is clearer when small. Every pattern is centred on the tile, and a corner number never moves it. Tiles in your hand, and the larger one under the mouse, add a small number in the corner, and a letter on the winds. Small tiles have no number, except for flowers and seasons, and their dots and sticks leave out fine detail to stay readable at 24 px.
- `apps/web/src/sound.ts` plays recordings of real tiles for discards and claims, and makes every other sound from noise and tones. The recordings are from [T-STUDIO's mahjong pack](https://t-studio-tst.itch.io/free-sound-mahjong-sound-pack). They are free for commercial use but not openly licensed, an exception the owner agreed to. Commit only edited clips, never the pack. Music came in milestone 6. The Sound button is remembered on the device.

## Pages

`apps/web/public` holds the privacy policy and terms, served at `/privacy` and `/terms`. They describe what the server does today. Change them in the same commit as anything that stores, shares or logs more about a player. Nobody with legal training has reviewed them.

## Discord steps, for the app's owner

Discord's help pages could not be read automatically, so the portal's own checklist has the final say.

1. Release the game, then open `/privacy` and `/terms` on the live address.
2. In the [Developer Portal](https://discord.com/developers/applications), under General Information, add the icon, a description and both page addresses.
3. Under Activities, Art Assets, upload `cover.png` and `background.png` from `docs/listing`. The cover shows mahjong tiles and Chui Niu dice, and names neither game. All the pictures are in the style of an old printed label, drawn by `art.tsx`. A preview video is optional: 640 x 360 mp4, under 10 seconds and 0.5 MB. Under Rich Presence, use `invite.png` as the invite image, or `invite-square.png` if it wants a square, and add `lobby.png`, `mahjong.png` and `hu.png` as assets with those names as keys. The keys must match `presence.ts` in `apps/web/src`.
4. Open App Verification and complete its list. It includes confirming the owner's identity, which only the owner can do.
5. Once verified, open Discovery, Discovery Status and complete that list. The listing can take a day to appear.

Leave the Gambling label off while the game is points only: [Discord defines gambling](https://discord.com/safety/gambling-policy-explainer) as staking something of value. Labelled apps are [adults only and hidden from discovery](https://docs.discord.com/developers/platform/age-restricted-labels-for-apps). Discord makes the final decision and there is an appeal link.

## Not in this milestone

Chui Niu, music, tile themes, tile movement animations, statistics.
