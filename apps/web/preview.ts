import type { HtmlTagDescriptor } from 'vite';

/**
 * The picture that WhatsApp, Telegram and others show with a link. They want its whole address, which only a published
 * build knows, from SITE_ADDRESS. Without it a link shows the title and description alone.
 */
export function pictureTags(site: string | undefined): HtmlTagDescriptor[] {
  if (!site) return [];
  const image = new URL('/preview.jpg', site);
  if (image.protocol !== 'https:') throw new Error('SITE_ADDRESS must start with https://');
  const tag = (property: string, content: string): HtmlTagDescriptor => ({ tag: 'meta', attrs: { property, content }, injectTo: 'head' });
  return [
    tag('og:image', image.href), tag('og:image:width', '1200'), tag('og:image:height', '675'),
    tag('og:image:alt', 'SG Table Games, with mahjong tiles, cards and dice around it'),
    { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' }, injectTo: 'head' },
  ];
}
