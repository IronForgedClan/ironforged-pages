/** Tests for the Seasonal console rail, layout and index redirect. */
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SeasonalConsoleRail } from './SeasonalConsoleRail';

let allowed: (key: string) => boolean = () => true;
vi.mock('@/hooks/useSiteAccess', () => ({
  useSiteAccess: () => ({ loading: false, canAccessRoute: (k: string) => allowed(k) }),
}));

function Where() {
  const l = useLocation();
  return <p data-testid="where">{l.pathname + l.search}</p>;
}

function renderRail(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <SeasonalConsoleRail pending={3} />
      <Routes>
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  allowed = () => true;
});

describe('SeasonalConsoleRail', () => {
  it('lists the seven sections in console order with the pending count on Inbox', () => {
    renderRail('/staff/seasonal/config');
    const links = within(
      screen.getByRole('navigation', { name: 'Seasonal sections' }),
    ).getAllByRole('link');
    expect(links.map((l) => l.textContent?.replace(/\d+$/, '').trim())).toEqual([
      'Event',
      'Teams',
      'Sign-ups',
      'Board',
      'Live',
      'Inbox',
      'Submissions',
    ]);
    expect(links[5]).toHaveTextContent('3');
  });

  it('hides sections the viewer cannot open', () => {
    allowed = (k) => k !== 'staff.seasonal.integration';
    renderRail('/staff/seasonal/config');
    expect(screen.queryByRole('link', { name: /Submissions/ })).toBeNull();
  });

  it('marks the active section, matching Live over Board on /delve/live', () => {
    renderRail('/staff/seasonal/delve/live');
    expect(screen.getByRole('link', { name: /Live/ })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: /Board/ })).not.toHaveAttribute('aria-current');
  });
});

describe('SeasonalConsoleLayout', () => {
  it('wraps a deep link: title and summary of the section, outlet keeps the query', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ event: null }), { status: 200 })),
    );
    const { SeasonalConsoleLayout } = await import('./SeasonalConsoleLayout');
    render(
      <MemoryRouter initialEntries={['/staff/seasonal/delve?row=3']}>
        <Routes>
          <Route path="/staff/seasonal" element={<SeasonalConsoleLayout />}>
            <Route path="delve" element={<Where />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { level: 2, name: 'Board' })).toBeInTheDocument();
    expect(screen.getByText(/Delve tasks for each row/)).toBeInTheDocument();
    expect(screen.getByTestId('where')).toHaveTextContent('/staff/seasonal/delve?row=3');
    vi.unstubAllGlobals();
  });
});

describe('SeasonalIndexRedirect', () => {
  it('lands on Event when allowed, else on the first section the viewer can open', async () => {
    const { SeasonalIndexRedirect } = await import('./SeasonalConsoleRail');
    const at = (path: string) =>
      render(
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/staff/seasonal" element={<SeasonalIndexRedirect />} />
            <Route path="*" element={<Where />} />
          </Routes>
        </MemoryRouter>,
      );
    const first = at('/staff/seasonal');
    expect(screen.getByTestId('where')).toHaveTextContent('/staff/seasonal/config');
    first.unmount();
    allowed = (k) => k === 'staff.seasonal.drop-inbox';
    at('/staff/seasonal');
    expect(screen.getByTestId('where')).toHaveTextContent('/staff/seasonal/drop-inbox');
  });
});
