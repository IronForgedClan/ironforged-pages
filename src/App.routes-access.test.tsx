/**
 * Table-driven ProtectedRoute access tests for every catalogued ironforged route.
 */
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProtectedRoute } from '@/App';
import { APP_ROUTES } from '@/test/routeManifest';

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

function renderAt(path: string, routeKey: string, allowed: boolean) {
  mockUseAuth.mockReturnValue({ user: allowed || path === '/' ? { id: '1' } : { id: '1' } });
  if (path !== '/' && !allowed) {
    // keep authenticated for deny tests so we hit fallback, not home-for-null-user
    mockUseAuth.mockReturnValue({ user: { id: '1' } });
  }
  mockUseSiteAccess.mockReturnValue({
    loading: false,
    canAccessRoute: (key: string) => (key === routeKey ? allowed : true),
  });

  const marker = `view:${path}`;
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path={path}
          element={
            <ProtectedRoute routeKey={routeKey as never} fallbackPath="/denied">
              <div>{marker}</div>
            </ProtectedRoute>
          }
        />
        <Route path="/denied" element={<div>denied</div>} />
        <Route path="/" element={<div>home</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('route access matrix (ProtectedRoute)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockUseResourceAccess.mockReturnValue({ loading: false, hasAccess: true });
  });

  it.each(APP_ROUTES.filter((r) => r.routeKey))(
    'allows $path ($routeKey) when canAccessRoute is true',
    ({ path, routeKey }) => {
      renderAt(path, routeKey!, true);
      expect(screen.getByText(`view:${path}`)).toBeInTheDocument();
    },
  );

  it.each(APP_ROUTES.filter((r) => r.routeKey && r.access !== 'public'))(
    'denies $path ($routeKey) when canAccessRoute is false',
    ({ path, routeKey }) => {
      renderAt(path, routeKey!, false);
      expect(screen.getByText('denied')).toBeInTheDocument();
      expect(screen.queryByText(`view:${path}`)).not.toBeInTheDocument();
    },
  );
});
