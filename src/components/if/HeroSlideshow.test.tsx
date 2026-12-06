/** Tests HeroSlideshow's landing slide and photo captions. */
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { HeroSlideshow } from './HeroSlideshow';

const photos = [
  { id: 'a', imageUrl: '/a.webp', alt: 'a', caption: 'First photo' },
  { id: 'b', imageUrl: '/b.webp', alt: 'b', caption: 'Second photo' },
];

describe('HeroSlideshow landing slide', () => {
  it('shows only the landing slide when there are no photos', () => {
    render(<HeroSlideshow slides={[]} />);
    expect(screen.getByRole('heading', { name: 'Iron Forged' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Next slide' })).toBeNull();
  });

  it('opens on the landing slide, then shows clean photos with their caption', () => {
    render(<HeroSlideshow slides={photos} />);
    expect(screen.getByRole('heading', { name: 'Iron Forged' })).toBeTruthy();
    expect(screen.getByText('1 / 3')).toBeTruthy();
    expect(screen.queryByText('First photo')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Next slide' }));
    expect(screen.queryByRole('heading', { name: 'Iron Forged' })).toBeNull();
    expect(screen.getByText('First photo')).toBeTruthy();
    expect(screen.getByText('2 / 3')).toBeTruthy();
  });
});
