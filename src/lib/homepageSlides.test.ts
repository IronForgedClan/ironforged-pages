/** homepageSlides: mapping API slide rows to slideshow slides. */

import { describe, expect, it } from 'vitest';
import { toSlides } from './homepageSlides';

describe('toSlides', () => {
  it('maps API rows to slider slides with alt text from the caption', () => {
    expect(
      toSlides([
        { id: 'a', image_url: '/clan-slideshow/a.webp', caption: 'Drop Party' },
        { id: 'b', image_url: 'https://imgs/x.png', caption: null },
      ]),
    ).toEqual([
      {
        id: 'a',
        imageUrl: '/clan-slideshow/a.webp',
        caption: 'Drop Party',
        alt: 'Iron Forged clan members: drop party',
      },
      {
        id: 'b',
        imageUrl: 'https://imgs/x.png',
        caption: undefined,
        alt: 'Iron Forged clan photo',
      },
    ]);
  });
});
