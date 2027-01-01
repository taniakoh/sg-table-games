import { describe, expect, it } from 'vitest';
import { previewTags } from '../preview.js';

describe('what a link shows', () => {
  it('has a title, a line and the whole address of the picture', () => {
    const shown = previewTags('https://game.test').map(({ attrs }) => attrs?.property);
    for (const part of ['og:title', 'og:description', 'og:image']) expect(shown).toContain(part);
    expect(previewTags('https://game.test')).toContainEqual(expect.objectContaining({ attrs: { property: 'og:image', content: 'https://game.test/preview.jpg' } }));
  });
  it('is nothing at all until the site has an address, which must be secure', () => {
    expect(previewTags(undefined)).toEqual([]);
    expect(previewTags('')).toEqual([]);
    expect(() => previewTags('http://game.test')).toThrow('https');
  });
});
