/**
 * ProtectedRoute: logged-out redirect home, signed-in fallback redirect, and rendering when
 * allowed.
 */

import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProtectedRoute } from '@/App';

const mockUseAuth = vi.fn();
const mockUseSiteAccess = vi.fn();
const mockUseResourceAccess = vi.fn();

vi.mock('@/contexts/AuthContext', async () => {
  const actual =
    await vi.importActual<typeof import('@/contexts/AuthContext')>('@/contexts/AuthContext');
  return {
    ...actual,
    useAuth: () => mockUseAuth(),
  };
});

vi.mock('@/hooks/useSiteAccess', () => ({
  useSiteAccess: () => mockUseSiteAccess(),
}));

vi.mock('@/hooks/useResourceAccess', () => ({
  useResourceAccess: () => mockUseResourceAccess(),
}));

describe('ProtectedRoute', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockUseResourceAccess.mockReturnValue({ loading: false, hasAccess: true });
  });

  it('redirects unauthenticated users to home when route access denied', () => {
    mockUseAuth.mockReturnValue({ user: null });
    mockUseSiteAccess.mockReturnValue({ loading: false, canAccessRoute: () => false });

    render(
      <MemoryRouter initialEntries={['/private']}>
        <Routes>
          <Route
            path="/private"
            element={
              <ProtectedRoute routeKey="staff.root">
                <div>private-page</div>
              </ProtectedRoute>
            }
          />
          <Route path="/" element={<div>home-page</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('home-page')).toBeInTheDocument();
  });

  it('redirects authenticated users to fallback when unauthorized', () => {
    mockUseAuth.mockReturnValue({ user: { id: '1' } });
    mockUseSiteAccess.mockReturnValue({ loading: false, canAccessRoute: () => false });

    render(
      <MemoryRouter initialEntries={['/leadership']}>
        <Routes>
          <Route
            path="/leadership"
            element={
              <ProtectedRoute routeKey="staff.leadership.workspace" fallbackPath="/staff">
                <div>leadership-page</div>
              </ProtectedRoute>
            }
          />
          <Route path="/staff" element={<div>staff-page</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('staff-page')).toBeInTheDocument();
  });

  it('renders children when allowed', () => {
    mockUseAuth.mockReturnValue({ user: { id: '1' } });
    mockUseSiteAccess.mockReturnValue({ loading: false, canAccessRoute: () => true });

    render(
      <MemoryRouter initialEntries={['/ok']}>
        <Routes>
          <Route
            path="/ok"
            element={
              <ProtectedRoute routeKey="site.home">
                <div>allowed-page</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('allowed-page')).toBeInTheDocument();
  });
});
