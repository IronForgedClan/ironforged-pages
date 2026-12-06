/** heroFit: when a hero slideshow photo is covered vs shown whole. */

import { describe, expect, it } from 'vitest';

import { heroFit } from './heroFit';

const desktop1080 = { width: 1472, height: 516 };
const phone = { width: 338, height: 231 };

describe('heroFit', () => {
  it('covers a wide photo that is big enough', () => {
    expect(heroFit(desktop1080, { width: 1920, height: 1080 }, 1)).toBe('cover');
  });

  it('shows a tall photo whole rather than a thin band of it', () => {
    expect(heroFit(desktop1080, { width: 777, height: 994 }, 1)).toBe('contain');
  });

  it('shows a small photo whole rather than blowing it up', () => {
    expect(heroFit(desktop1080, { width: 942, height: 505 }, 1)).toBe('contain');
  });

  it('counts display scaling as upscaling', () => {
    const img = { width: 1243, height: 580 };
    expect(heroFit(desktop1080, img, 1)).toBe('cover');
    expect(heroFit(desktop1080, img, 1.5)).toBe('contain');
  });

  it('covers on a phone, where every photo is big enough', () => {
    expect(heroFit(phone, { width: 1093, height: 607 }, 2)).toBe('cover');
  });

  it('covers until sizes are known', () => {
    expect(heroFit({ width: 0, height: 0 }, { width: 500, height: 500 })).toBe('cover');
  });
});
