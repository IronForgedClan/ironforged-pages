/** Tests for the Delve how-to-play page: the rules it states and the FAQ. */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SeasonalHowToPlayPage from '@/pages/seasonal/SeasonalHowToPlayPage';

let signupsOn = true;
vi.mock('@/lib/features', async (orig) => ({
  ...(await orig<typeof import('@/lib/features')>()),
  get SIGNUPS_ENABLED() {
    return signupsOn;
  },
}));
vi.mock('@/components/seasonal/SeasonalFrame', () => ({
  SeasonalFrame: ({ children }: { children: React.ReactNode }) => children,
}));

const show = () =>
  render(
    <MemoryRouter>
      <SeasonalHowToPlayPage />
    </MemoryRouter>,
  );

describe('SeasonalHowToPlayPage', () => {
  beforeEach(() => {
    signupsOn = true;
  });

  it('while sign-ups are open, lets late joiners in and links to sign-ups', () => {
    show();
    expect(screen.getByText(/Join the clan any time before they close/)).toBeTruthy();
    expect(screen.queryByText(/before they open/)).toBeNull();
  });

  it('once sign-ups are closed, says so and drops the sign-up link', () => {
    signupsOn = false;
    show();
    expect(screen.getByText(/Sign-ups are closed/)).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Go to sign-ups' })).toBeNull();
  });

  it('walks through sign-ups, groups, the board, claims and pets', () => {
    show();
    for (const h of [
      'How to play',
      'Sign up',
      'Group up',
      'The board',
      'Claiming a tile',
      'Pets',
      'Prize',
      'Allowed pets (56)',
      'Not allowed',
    ]) {
      expect(screen.getByRole('heading', { name: h })).toBeTruthy();
    }
    expect(screen.getByRole('link', { name: 'Go to sign-ups' }).getAttribute('href')).toBe(
      '/seasonal-signup',
    );
  });

  it('states the unlock rule the board actually uses', () => {
    show();
    expect(screen.getByText(/row 1 is open from the start/i)).toBeTruthy();
    expect(screen.getAllByText(/beside it in the same row/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/every tile above it in its column/i).length).toBeGreaterThan(0);
  });

  it('FAQ answers open on click', () => {
    show();
    const q = screen.getByText('Can I see how other teams are doing?');
    fireEvent.click(q);
    expect(screen.getByText(/only show your own team/i)).toBeTruthy();
  });

  it('shows points per row, the duplicate-pet rule and sideways digging', () => {
    show();
    const points = screen.getByRole('list', { name: 'Points per row' });
    expect(
      within(points)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Row 11', 'Row 22', 'Row 33', 'Row 44', 'Row 56', 'Row 68', 'Row 710', 'Row 812']);
    expect(screen.getAllByText(/duplicate/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/within about 1 hour/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/count(s)? for one tile/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/open when the pet dropped/).length).toBeGreaterThan(0);
    expect(screen.getByText(/opens both its neighbours/)).toBeTruthy();
    expect(screen.getByText(/stays locked \(✕\)/)).toBeTruthy();
  });

  it('lists allowed pets in one list (any row) and the not-allowed ones with no reasons', () => {
    show();
    const allowed = screen.getByRole('list', { name: 'Allowed pets' });
    expect(within(allowed).getByText("Scorpia's offspring")).toBeTruthy();
    expect(within(allowed).getByText('Pet snakeling')).toBeTruthy();
    expect(screen.queryByText(/Rows 1–/)).toBeNull();
    expect(screen.getByText('Beef')).toBeTruthy();
    expect(screen.queryByText(/Already a row/)).toBeNull();
    expect(screen.queryByText(/Removed from the list/)).toBeNull();
  });
});
