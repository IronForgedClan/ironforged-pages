/** Staff Users page: problem tiles filter the list, the person is held in the URL, phone Back closes the panel. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { StaffUsersPage } from './StaffUsersPage';

// Stable object: the page reloads whenever `user` changes identity.
const auth = { user: { id: '1' }, isAdmin: true, hasPermission: () => true };
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }));

const id = (n: number) => `1000000000000000${String(n).padStart(2, '0')}`;
const recent = new Date(Date.now() - 86_400_000).toISOString();
const old = '2025-01-01T00:00:00.000Z';
const staffRole = {
  id: 'staff',
  name: 'Staff',
  color: '#fff',
  permissions: [{ id: 'p', name: 'view_admin' }],
};

const users = [
  {
    discord_id: id(1),
    username: 'alpha',
    global_name: 'Alpha',
    rsn: 'AlphaRS',
    is_banned: false,
    created_at: old,
    roles: [staffRole],
  },
  {
    discord_id: id(2),
    username: 'bravo',
    global_name: 'Bravo',
    rsn: 'BravoRS',
    is_banned: false,
    created_at: old,
    roles: [],
  },
  {
    discord_id: id(3),
    username: 'ghost',
    global_name: 'Ghost',
    rsn: null,
    is_banned: false,
    created_at: old,
    roles: [],
  },
  {
    discord_id: id(4),
    username: 'newbie',
    global_name: 'Newbie',
    rsn: null,
    is_banned: false,
    created_at: recent,
    roles: [],
  },
  {
    discord_id: id(5),
    username: 'banned',
    global_name: 'Baddie',
    rsn: 'BaddieRS',
    is_banned: true,
    created_at: old,
    roles: [],
  },
];
const roster = [id(1), id(2), id(5)].map((discord_id) => ({ discord_id, rank: 'Gold', rsn: 'x' }));

/** Serves roles, users and roster; every other call is a 200 with an empty body. */
function stubApi() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const body = url.includes('/auth/admin/roles')
        ? { roles: [staffRole] }
        : url.includes('/auth/admin/users')
          ? { users, total: users.length }
          : url.includes('/clan/members')
            ? { members: roster }
            : {};
      return { ok: true, status: 200, json: async () => body };
    }),
  );
}

/** Shows the current search string so tests can read the URL. */
function Where() {
  return <p data-testid="where">{useLocation().search}</p>;
}

/** Mounts the page at a URL. */
function mount(url = '/staff/users') {
  render(
    <MemoryRouter initialEntries={[url]}>
      <StaffUsersPage />
      <Where />
    </MemoryRouter>,
  );
}

const list = () => screen.getByRole('list', { name: 'People' });
afterEach(() => vi.unstubAllGlobals());

describe('StaffUsersPage', () => {
  it('counts each problem on its tile', async () => {
    stubApi();
    mount();
    await screen.findByText('Ghost');
    const strip = screen.getByRole('group', { name: 'Problems' });
    expect(within(strip).getByRole('button', { name: /Not on the roster/ })).toHaveTextContent('2');
    expect(within(strip).getByRole('button', { name: /Banned/ })).toHaveTextContent('1');
    expect(within(strip).getByRole('button', { name: /New this week/ })).toHaveTextContent('1');
  });

  it('filters the list from a tile and clears on a second press', async () => {
    stubApi();
    mount();
    await screen.findByText('Ghost');
    const tile = screen.getByRole('button', { name: /Not on the roster/ });
    fireEvent.click(tile);
    expect(within(list()).getAllByRole('listitem')).toHaveLength(2);
    expect(within(list()).queryByText('Alpha')).toBeNull();
    expect(tile).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(tile);
    expect(within(list()).getAllByRole('listitem')).toHaveLength(5);
  });

  it('searches by name and RSN', async () => {
    stubApi();
    mount();
    await screen.findByText('Ghost');
    fireEvent.change(screen.getByPlaceholderText(/Search/), { target: { value: 'badd' } });
    expect(within(list()).getAllByRole('listitem')).toHaveLength(1);
  });

  it('opens a person from the URL and keeps the choice in the URL', async () => {
    stubApi();
    mount(`/staff/users?user=${id(3)}`);
    expect(await screen.findByRole('heading', { name: 'Ghost' })).toBeInTheDocument();
    fireEvent.click(within(list()).getByText('Alpha'));
    expect(screen.getByTestId('where')).toHaveTextContent(`user=${id(1)}`);
    expect(await screen.findByRole('heading', { name: 'Alpha' })).toBeInTheDocument();
  });

  it('shows what the roles allow', async () => {
    stubApi();
    mount(`/staff/users?user=${id(1)}`);
    expect(await screen.findByText('view admin')).toBeInTheDocument();
  });

  it('Back closes the panel and drops the person from the URL', async () => {
    stubApi();
    mount(`/staff/users?user=${id(3)}`);
    await screen.findByRole('heading', { name: 'Ghost' });
    fireEvent.click(screen.getByRole('button', { name: 'Back to list' }));
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Ghost' })).toBeNull());
    expect(screen.getByTestId('where')).toHaveTextContent('');
  });

  it('opens the import sheet from the Import button', async () => {
    stubApi();
    mount();
    await screen.findByText('Ghost');
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    expect(screen.getByRole('dialog', { name: 'Import from Discord' })).toBeInTheDocument();
  });
});
