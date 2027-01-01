import type { HtmlTagDescriptor } from 'vite';

/**
 * What WhatsApp, Telegram and others show with a link: a title, a line and a picture. They want the picture's whole
 * address, which only a published build knows, from SITE_ADDRESS. Until that is set, none of this is in the page.
 */
export function previewTags(site: string | undefined): HtmlTagDescriptor[] {
  if (!site) return [];
  const image = new URL('/preview.jpg', site);
  if (image.protocol !== 'https:') throw new Error('SITE_ADDRESS must start with https://');
  const tag = (property: string, content: string): HtmlTagDescriptor => ({ tag: 'meta', attrs: { property, content }, injectTo: 'head' });
  const line = 'Play Singapore mahjong with your friends.';
  return [
    { tag: 'meta', attrs: { name: 'description', content: line }, injectTo: 'head' },
    tag('og:type', 'website'), tag('og:title', 'SG Table Games'), tag('og:description', line),
    tag('og:image', image.href), tag('og:image:width', '1200'), tag('og:image:height', '675'),
    tag('og:image:alt', 'SG Table Games, with mahjong tiles, cards and dice around it'),
    { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' }, injectTo: 'head' },
  ];
}
