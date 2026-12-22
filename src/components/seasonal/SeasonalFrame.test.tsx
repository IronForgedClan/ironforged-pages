/** Tests SeasonalFrame's Board / Teams / Sign-ups / How to play tabs and when each shows. */
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { SeasonalFrame } from '@/components/seasonal/SeasonalFrame';

let boardAllowed = true;
vi.mock('@/hooks/useSiteAccess', () => ({
  useSiteAccess: () => ({ canAccessRoute: () => boardAllowed }),
}));

const at = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <SeasonalFrame>
        <p>page body</p>
      </SeasonalFrame>
    </MemoryRouter>,
  );

describe('SeasonalFrame', () => {
  it('links the board and sign-ups, marking the current page', () => {
    boardAllowed = true;
    at('/seasonal-signup');
    expect(screen.getByRole('link', { name: 'Board' }).getAttribute('href')).toBe(
      '/seasonal-event',
    );
    expect(screen.getByRole('link', { name: 'Sign-ups' }).getAttribute('aria-current')).toBe(
      'page',
    );
  });

  it('shows How to play on staging hosts (tests run on localhost)', () => {
    boardAllowed = true;
    at('/seasonal-signup');
    expect(screen.getByRole('link', { name: 'How to play' }).getAttribute('href')).toBe(
      '/seasonal-how-to-play',
    );
  });

  it('shows Teams only while the event is visible', () => {
    boardAllowed = true;
    at('/seasonal-signup').unmount();
    boardAllowed = false;
    at('/seasonal-signup');
    expect(screen.queryByRole('link', { name: 'Teams' })).toBeNull();
  });

  it('links Teams to the teams page', () => {
    boardAllowed = true;
    at('/seasonal-signup');
    expect(screen.getByRole('link', { name: 'Teams' }).getAttribute('href')).toBe(
      '/seasonal-teams',
    );
  });

  it('wraps the page in the container under the tabs', () => {
    boardAllowed = true;
    at('/seasonal-event');
    expect(screen.getByText('page body')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Board' }).getAttribute('aria-current')).toBe('page');
  });

  it('hides Board while the event itself is locked', () => {
    boardAllowed = false;
    at('/seasonal-signup');
    expect(screen.queryByRole('link', { name: 'Board' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Sign-ups' })).toBeTruthy();
  });
});
