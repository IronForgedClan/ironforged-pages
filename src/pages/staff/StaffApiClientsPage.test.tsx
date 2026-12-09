/** API clients page: list, create (key shown once), inline revoke, and super-admin-only nav. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { SITE_ACCESS_POLICY } from '@/lib/siteAccessPolicy';
import { STAFF_NAV_SECTIONS } from './staffNavConfig';
import { StaffApiClientsPage } from './StaffApiClientsPage';

const active = {
  id: 'c1',
  name: 'Discord bot',
  scopes: ['events:read', 'metrics:read'],
  created_at: '2026-12-01T10:00:00.000Z',
  created_by: '1',
  last_used_at: '2026-12-08T09:00:00.000Z',
  revoked_at: null,
};
const revoked = {
  ...active,
  id: 'c2',
  name: 'Old script',
  last_used_at: null,
  revoked_at: '2026-12-05T10:00:00.000Z',
};

const reply = (status: number, body: unknown) => ({
  ok: status < 400,
  status,
  json: async () => body,
});

function stub(handler: (url: string, init?: RequestInit) => ReturnType<typeof reply>) {
  const fn = vi.fn(async (url: string, init?: RequestInit) => handler(url, init));
  vi.stubGlobal('fetch', fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

describe('StaffApiClientsPage', () => {
  it('lists clients and marks revoked ones', async () => {
    stub(() => reply(200, { clients: [active, revoked] }));
    render(<StaffApiClientsPage />);
    expect(await screen.findByText('Discord bot')).toBeTruthy();
    const old = screen.getByText('Old script').closest('li') as HTMLElement;
    expect(within(old).getByText(/Revoked/)).toBeTruthy();
    expect(within(old).queryByRole('button', { name: /Revoke/ })).toBeNull();
    expect(screen.getAllByText('events:read, metrics:read')).toHaveLength(2);
  });

  it('creates a client with the chosen scopes and shows the key', async () => {
    const fetchFn = stub((_url, init) =>
      init?.method === 'POST'
        ? reply(200, { client: { ...active, id: 'c3', name: 'New' }, key: 'ifk_secret' })
        : reply(200, { clients: [] }),
    );
    render(<StaffApiClientsPage />);
    await screen.findByText(/No API clients yet/);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: ' New ' } });
    fireEvent.click(screen.getByLabelText('events:read'));
    fireEvent.click(screen.getByRole('button', { name: 'Create client' }));
    const keyField = (await screen.findByLabelText('API key')) as HTMLInputElement;
    expect(keyField.value).toBe('ifk_secret');
    expect(keyField.readOnly).toBe(true);
    expect(screen.getByText(/will not be shown again/)).toBeTruthy();
    const post = fetchFn.mock.calls.find(([, init]) => init?.method === 'POST')!;
    expect(post[0]).toMatch(/\/admin\/api-clients$/);
    expect(JSON.parse(post[1]!.body as string)).toEqual({ name: 'New', scopes: ['events:read'] });
  });

  it('shows a plain message when the name is already taken (409)', async () => {
    stub((_url, init) =>
      init?.method === 'POST' ? reply(409, { error: 'x' }) : reply(200, { clients: [] }),
    );
    render(<StaffApiClientsPage />);
    await screen.findByText(/No API clients yet/);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Dup' } });
    fireEvent.click(screen.getByLabelText('events:read'));
    fireEvent.click(screen.getByRole('button', { name: 'Create client' }));
    expect(await screen.findByText('A client with that name already exists.')).toBeTruthy();
  });

  it('keeps Create disabled until a name and a scope are set', async () => {
    stub(() => reply(200, { clients: [] }));
    render(<StaffApiClientsPage />);
    await screen.findByText(/No API clients yet/);
    const create = screen.getByRole('button', { name: 'Create client' }) as HTMLButtonElement;
    expect(create.disabled).toBe(true);
    expect(screen.getAllByRole('checkbox')).toHaveLength(7);
  });

  it('revokes after an inline confirm and marks the row revoked', async () => {
    let revokedNow = false;
    const fetchFn = stub((_url, init) => {
      if (init?.method === 'DELETE') {
        revokedNow = true;
        return reply(200, { ok: true });
      }
      return reply(200, {
        clients: [revokedNow ? { ...active, revoked_at: '2026-12-08T10:00:00Z' } : active],
      });
    });
    render(<StaffApiClientsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Revoke Discord bot' }));
    expect(fetchFn.mock.calls.some(([, i]) => i?.method === 'DELETE')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm revoke Discord bot' }));
    await waitFor(() => expect(screen.getByText(/Revoked/)).toBeTruthy());
    const del = fetchFn.mock.calls.find(([, i]) => i?.method === 'DELETE')!;
    expect(del[0]).toMatch(/\/admin\/api-clients\/c1$/);
  });
});

describe('StaffApiClientsPage revoke conflicts', () => {
  it('on 404 clears the confirm row, reloads the list and says so', async () => {
    let listCalls = 0;
    stub((_url, init) => {
      if (init?.method === 'DELETE') return reply(404, { error: 'Not found' });
      listCalls += 1;
      return reply(200, {
        clients: [listCalls > 1 ? { ...active, revoked_at: '2026-12-08T10:00:00Z' } : active],
      });
    });
    render(<StaffApiClientsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Revoke Discord bot' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm revoke Discord bot' }));
    expect(await screen.findByText('Client not found or already revoked.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Confirm revoke/ })).toBeNull();
    expect(listCalls).toBe(2);
    expect(screen.getByText(/Revoked/)).toBeTruthy();
  });

  it('on 404 with a failing reload keeps the reload error', async () => {
    let listCalls = 0;
    stub((_url, init) => {
      if (init?.method === 'DELETE') return reply(404, { error: 'Not found' });
      listCalls += 1;
      return listCalls > 1 ? reply(500, { error: 'List down' }) : reply(200, { clients: [active] });
    });
    render(<StaffApiClientsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Revoke Discord bot' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm revoke Discord bot' }));
    await screen.findByRole('alert');
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('List down'));
  });
});

describe('API clients nav', () => {
  it('is listed under Web Admin behind a super_admin-only key', () => {
    const web = STAFF_NAV_SECTIONS.find((s) => s.key === 'web-admin')!;
    const item = web.items.find((i) => i.to === '/staff/web-admin/api-clients')!;
    expect(item).toBeDefined();
    expect(
      (SITE_ACCESS_POLICY[item.accessKey] as { requiredRolesAny?: string[] }).requiredRolesAny,
    ).toEqual(['super_admin']);
  });
});
