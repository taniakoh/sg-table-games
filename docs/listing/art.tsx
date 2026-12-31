/** @jsxRuntime automatic */
/**
 * Saves one of the pictures for the Discord listing as a page. `flying.tsx` draws them. From the root:
 *   npx tsx --tsconfig apps/web/tsconfig.json docs/listing/art.tsx cover cover.html
 * The first word is a name from `pictures`. Then save the page as a picture in a browser, at 1920 x 1080 for `cover`,
 * `background` and `invite`, or 1024 x 1024 for the rest. Discord also crops the cover to 13:11, so its title stays between
 * x = 322 and x = 1598.
 */
import { writeFileSync } from 'node:fs';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Background, Cover, Icon, Invite, InviteSquare, Lobby, Playing, Won } from './flying.js';

const pictures: Record<string, () => ReactNode> = { cover: Cover, background: Background, icon: Icon, invite: Invite, 'invite-square': InviteSquare, lobby: Lobby, mahjong: Playing, hu: Won };

const [name, file] = process.argv.slice(2);
const html = renderToStaticMarkup(<body style={{ margin: 0 }}>{pictures[name]()}</body>);
writeFileSync(file, `<!doctype html><meta charset="utf-8">${html}`);
