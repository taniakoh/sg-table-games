/** @jsxRuntime automatic */
/**
 * Saves one of the pictures for the Discord listing as a page. `flying.tsx` draws them. From the root:
 *   npx tsx --tsconfig apps/web/tsconfig.json docs/listing/art.tsx cover cover.html
 * The first word is a name from `pictures`. Then save the page as a picture in a browser, at 1920 x 1080 for `cover`,
 * `background`, `invite` and the screenshots, 2040 x 720 for `banner`, or 1024 x 1024 for the rest. Discord also crops the cover to 13:11, so its title stays between
 * x = 322 and x = 1598.
 */
import { writeFileSync } from 'node:fs';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Background, Banner, Cover, Icon, Invite, InviteSquare, Lobby, Playing, Won } from './flying.js';
import { Game, ShotClaim, ShotGuide, ShotHu, ShotTable } from './shots.js';

const pictures: Record<string, () => ReactNode> = { cover: Cover, banner: Banner, background: Background, icon: Icon, invite: Invite, 'invite-square': InviteSquare, lobby: Lobby, mahjong: Playing, hu: Won,
  'screenshot-1-table': ShotTable, 'screenshot-2-claim': ShotClaim, 'screenshot-3-hu': ShotHu, 'screenshot-4-guide': ShotGuide };

const [name, file] = process.argv.slice(2);
const Picture = pictures[name];
const html = renderToStaticMarkup(<body style={{ margin: 0 }}><Game value={new URL('game', import.meta.url).href}><Picture /></Game></body>);
writeFileSync(file, `<!doctype html><meta charset="utf-8">${html}`);
