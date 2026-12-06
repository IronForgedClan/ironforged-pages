/** Tests the staff console rail and the console index redirect. */
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConsoleIndexRedirect, ConsoleRail } from './StaffConsole';

let allowed: (key: string) => boolean = () => true;
vi.mock('@/hooks/useSiteAccess', () => ({
  useSiteAccess: () => ({ loading: false, canAccessRoute: (k: string) => allowed(k) }),
}));

function Where() {
  const l = useLocation();
  return <p data-testid="where">{l.pathname}</p>;
}

beforeEach(() => {
  allowed = () => true;
});

describe('ConsoleRail (events-team)', () => {
  it('lists the Events sections in nav order and marks the open one', () => {
    render(
      <MemoryRouter initialEntries={['/staff/events/calendar']}>
        <ConsoleRail sectionKey="events-team" label="Events sections" />
      </MemoryRouter>,
    );
    const nav = screen.getByRole('navigation', { name: 'Events sections' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((l) => l.textContent?.trim())).toEqual([
      'Attendance',
      'Calendar',
      'Event Photos',
      'Infographic',
      'Mentions',
      'Parser',
      'Weekly Recap',
    ]);
    expect(links[1].getAttribute('aria-current')).toBe('page');
  });

  it('hides sections the viewer cannot open', () => {
    allowed = (k) => k !== 'staff.events.photos';
    render(
      <MemoryRouter initialEntries={['/staff/events/calendar']}>
        <ConsoleRail sectionKey="events-team" label="Events sections" />
      </MemoryRouter>,
    );
    expect(screen.queryByRole('link', { name: 'Event Photos' })).toBeNull();
  });
});

describe('ConsoleIndexRedirect', () => {
  const at = () =>
    render(
      <MemoryRouter initialEntries={['/staff/events']}>
        <Routes>
          <Route path="/staff/events" element={<ConsoleIndexRedirect sectionKey="events-team" />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>,
    );

  it('goes to the first section the viewer can open', () => {
    allowed = (k) => k !== 'staff.events.attendance';
    at();
    expect(screen.getByTestId('where').textContent).toBe('/staff/events/calendar');
  });

  it('goes to /staff when the viewer can open none', () => {
    allowed = () => false;
    at();
    expect(screen.getByTestId('where').textContent).toBe('/staff');
  });
});
