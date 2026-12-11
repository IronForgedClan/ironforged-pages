/** Tests AuthProvider's View Access As preview: member and team presets, and non-super-admins forced back. */
import { act, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';

/**
 * Test probe that snapshots selected auth context values.
 */
const AuthProbe = () => {
  const auth = useAuth();
  return (
    <div>
      <div data-testid="loading">{String(auth.loading)}</div>
      <div data-testid="mode">{auth.effectiveAccessViewMode}</div>
      <div data-testid="roles">{auth.effectiveRoleNames.join('|')}</div>
      <div data-testid="is-admin">{String(auth.isAdmin)}</div>
      <button data-testid="set-member" onClick={() => auth.setAccessViewRank('member')}>
        member
      </button>
      <button data-testid="set-events-team" onClick={() => auth.setAccessViewTeam('events_team')}>
        events
      </button>
    </div>
  );
};

/**
 * Creates a fetch mock aligned with AuthContext startup calls.
 */
function mockAuthFetch(options: {
  isSuperAdmin: boolean;
  roles?: Array<{ id: string; name: string }>;
  permissions?: string[];
}) {
  const roles = options.roles ?? [{ id: 'member', name: 'member' }];
  const permissions = options.permissions ?? [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/auth/me')) {
        return new Response(
          JSON.stringify({
            authenticated: true,
            is_super_admin: options.isSuperAdmin,
            roles,
            permissions,
            user: {
              id: '123456789012345678',
              username: 'tester',
              global_name: 'Tester',
              avatar: null,
              rsn: 'TestRsn',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/clan/member/')) {
        return new Response(JSON.stringify({ member: null }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
    }),
  );
}

describe('AuthContext access view behavior', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('superadmin preview mode drops bypass and uses member preset', async () => {
    // The "View Access As" preview tool is a master-switched dev aid that stays off until
    // explicitly enabled (from Web Admin). Enable it before mount so selecting a rank actually
    // activates preview mode.
    localStorage.setItem('ironforged_access_view_enabled', 'true');
    mockAuthFetch({
      isSuperAdmin: true,
      roles: [{ id: 'owner', name: 'owner' }],
      permissions: ['manage_users'],
    });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
    });

    await act(async () => {
      screen.getByTestId('set-member').click();
    });

    await waitFor(() => {
      expect(screen.getByTestId('mode')).toHaveTextContent('preview');
      expect(screen.getByTestId('is-admin')).toHaveTextContent('false');
    });
  });

  it('team preview includes base staff role plus team role', async () => {
    // Preview mode requires the dev tool to be enabled first (see note above).
    localStorage.setItem('ironforged_access_view_enabled', 'true');
    mockAuthFetch({
      isSuperAdmin: true,
      roles: [{ id: 'owner', name: 'owner' }],
      permissions: ['manage_users'],
    });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
    });

    await act(async () => {
      screen.getByTestId('set-events-team').click();
    });

    await waitFor(() => {
      expect(screen.getByTestId('roles')).toHaveTextContent('staff');
      expect(screen.getByTestId('roles')).toHaveTextContent('events team');
    });
  });

  it('non-superadmin is forced back to actual mode', async () => {
    localStorage.setItem('ironforged_access_view_rank', 'member');
    mockAuthFetch({
      isSuperAdmin: false,
      roles: [{ id: 'member', name: 'member' }],
      permissions: [],
    });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
      expect(screen.getByTestId('mode')).toHaveTextContent('actual');
    });
  });
});

describe('AuthContext sign-in token from the URL', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('keeps a prod sign-in for the API clients page, not as the staging token', async () => {
    mockAuthFetch({ isSuperAdmin: true });
    window.history.replaceState(
      {},
      '',
      '/staff/web-admin/api-clients?prod_keys=1&auth_token=prodtok',
    );
    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('loading').textContent).toBe('false'));
    expect(localStorage.getItem('staging_auth_token')).toBeNull();
    expect(sessionStorage.getItem('ironforged_prod_keys_token')).toBe('prodtok');
    expect(window.location.search).toBe('');
  });

  it('still stores a plain staging sign-in', async () => {
    mockAuthFetch({ isSuperAdmin: true });
    window.history.replaceState({}, '', '/?auth_token=stagetok');
    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('loading').textContent).toBe('false'));
    expect(localStorage.getItem('staging_auth_token')).toBe('stagetok');
  });
});
