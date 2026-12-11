/** ThemedNavbar: the signed-out Login entry looks like the other nav links, not a highlighted call to action. */
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ThemedNavbar } from './ThemedNavbar';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    login: vi.fn(),
    logout: vi.fn(),
    isSuperAdmin: false,
    accessViewRank: 'actual',
    accessViewTeam: 'none',
    setAccessViewRank: vi.fn(),
    setAccessViewTeam: vi.fn(),
    accessViewEnabled: false,
  }),
}));
vi.mock('@/hooks/useSiteAccess', () => ({ useSiteAccess: () => ({ canAccessRoute: () => true }) }));

describe('ThemedNavbar signed out', () => {
  it('renders Login as a plain nav link, not the red primary button', () => {
    render(
      <MemoryRouter>
        <ThemedNavbar />
      </MemoryRouter>,
    );
    const login = screen.getByRole('button', { name: 'Login' });
    expect(login).toHaveClass('if-navlink');
    expect(login).not.toHaveClass('if-btn--primary');
  });
});
