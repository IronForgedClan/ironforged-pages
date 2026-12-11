/** API clients page: list, create (key shown once), edit, renew, revoke, holders, target switch. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { SITE_ACCESS_POLICY } from '@/lib/siteAccessPolicy';
import { STAFF_NAV_SECTIONS } from './staffNavConfig';
import { StaffApiClientsPage } from './StaffApiClientsPage';

const in90 = new Date(Date.now() + 90 * 86_400_000).toISOString();
const active = {
  id: 'c1',
  name: 'Discord bot',
  scopes: ['events:read', 'metrics:read'],
  created_at: '2026-12-01T10:00:00.000Z',
  created_by: '1',
  last_used_at: '2026-12-08T09:00:00.000Z',
  revoked_at: null,
  expires_at: in90,
  issued_to: null,
  issued_to_name: null,
};
const holders = [
  { id: '11', name: 'Ada' },
  { id: '22', name: 'Bob' },
];
const adas = { ...active, id: 'c3', name: 'Ada bot', issued_to: '11', issued_to_name: 'Ada' };
const adasOld = { ...adas, id: 'c4', name: 'Ada old', revoked_at: '2026-12-05T10:00:00.000Z' };
const bobs = { ...active, id: 'c5', name: 'Bob bot', issued_to: '22', issued_to_name: 'Bob' };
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

/** Stubs fetch; /holders is answered here so handlers only deal with /admin/api-clients. */
function stub(handler: (url: string, init?: RequestInit) => ReturnType<typeof reply>) {
  const fn = vi.fn(async (url: string, init?: RequestInit) =>
    url.includes('/holders') ? reply(200, { holders }) : handler(url, init),
  );
  vi.stubGlobal('fetch', fn);
  return fn;
}

/** The GET /admin/api-clients body; one target by default, as staging answers today. */
const list = (clients: unknown[], target = 'staging', targets = [target]) =>
  reply(200, { clients, target, targets });

const writes = (fn: ReturnType<typeof stub>) =>
  fn.mock.calls.filter(([, init]) => init?.method && init.method !== 'GET');

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

describe('StaffApiClientsPage', () => {
  it('lists clients, marks revoked ones and shows expiry and holder', async () => {
    stub(() => list([{ ...adas }, revoked]));
    render(<StaffApiClientsPage />);
    expect(await screen.findByText('Ada bot')).toBeTruthy();
    const row = screen.getByText('Ada bot').closest('li') as HTMLElement;
    expect(within(row).getByText(/Expires /)).toBeTruthy();
    expect(within(row).getByText(/Ada/, { selector: 'p' })).toBeTruthy();
    const old = screen.getByText('Old script').closest('li') as HTMLElement;
    expect(within(old).getByText(/Revoked/)).toBeTruthy();
    expect(within(old).queryByRole('button', { name: /Revoke|Edit|Renew/ })).toBeNull();
  });

  it('creates a client with the chosen scopes and shows the key', async () => {
    const fetchFn = stub((_url, init) =>
      init?.method === 'POST'
        ? reply(200, { client: { ...active, id: 'c9', name: 'New' }, key: 'ifk_secret' })
        : list([]),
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
    const post = writes(fetchFn)[0];
    expect(post[0]).toMatch(/\/admin\/api-clients\?target=staging$/);
    expect(JSON.parse(post[1]!.body as string)).toEqual({
      name: 'New',
      scopes: ['events:read'],
      validDays: 90,
    });
  });

  it('defaults Valid for to 90 days and sends validDays; No expiry sends null', async () => {
    const fetchFn = stub((_url, init) =>
      init?.method === 'POST'
        ? reply(200, { client: { ...active, name: 'N' }, key: 'ifk_x' })
        : list([]),
    );
    render(<StaffApiClientsPage />);
    await screen.findByText(/No API clients yet/);
    expect((screen.getByLabelText('Valid for') as HTMLSelectElement).value).toBe('90');
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'N' } });
    fireEvent.click(screen.getByLabelText('events:read'));
    fireEvent.change(screen.getByLabelText('Valid for'), { target: { value: 'none' } });
    fireEvent.change(screen.getAllByLabelText('Holder')[0], { target: { value: '22' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create client' }));
    await screen.findByLabelText('API key');
    expect(JSON.parse(writes(fetchFn)[0][1]!.body as string)).toEqual({
      name: 'N',
      scopes: ['events:read'],
      validDays: null,
      issuedTo: '22',
    });
  });

  it('shows a plain message when the name is already taken (409)', async () => {
    stub((_url, init) => (init?.method === 'POST' ? reply(409, { error: 'x' }) : list([])));
    render(<StaffApiClientsPage />);
    await screen.findByText(/No API clients yet/);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Dup' } });
    fireEvent.click(screen.getByLabelText('events:read'));
    fireEvent.click(screen.getByRole('button', { name: 'Create client' }));
    expect(await screen.findByText('A client with that name already exists.')).toBeTruthy();
  });

  it('keeps Create disabled until a name and a scope are set', async () => {
    stub(() => list([]));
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
      return list([revokedNow ? { ...active, revoked_at: '2026-12-08T10:00:00Z' } : active]);
    });
    render(<StaffApiClientsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Revoke Discord bot' }));
    expect(writes(fetchFn)).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm revoke Discord bot' }));
    await waitFor(() => expect(screen.getByText(/Revoked/)).toBeTruthy());
    expect(writes(fetchFn)[0][0]).toMatch(/\/admin\/api-clients\/c1\?target=staging$/);
  });
});

describe('StaffApiClientsPage target switch', () => {
  it('shows the switch on staging (Production through prod) and on prod', async () => {
    stub(() => list([active]));
    const one = render(<StaffApiClientsPage />);
    await screen.findByText('Discord bot');
    expect(screen.getByText('Managing: Staging')).toBeTruthy();
    const group = screen.getByRole('group', { name: 'Environment' });
    expect(within(group).getByRole('button', { name: 'Production' })).toBeTruthy();
    one.unmount();

    stub(() => list([active], 'prod', ['prod', 'staging']));
    render(<StaffApiClientsPage />);
    await screen.findByText('Discord bot');
    expect(screen.getByText('Managing: Production')).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Environment' })).toBeTruthy();
  });

  it('sends the selected target on every write', async () => {
    const fetchFn = stub((url, init) => {
      if (init?.method === 'POST')
        return reply(200, { client: { ...active, name: 'New' }, key: 'ifk_s' });
      if (init?.method === 'PATCH') return reply(200, { client: active });
      if (init?.method === 'DELETE') return reply(200, { ok: true });
      return url.endsWith('target=staging')
        ? list([active], 'staging', ['prod', 'staging'])
        : list([active], 'prod', ['prod', 'staging']);
    });
    render(<StaffApiClientsPage />);
    await screen.findByText('Discord bot');
    fireEvent.click(screen.getByRole('button', { name: 'Staging' }));
    await screen.findByText('Managing: Staging');

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'New' } });
    fireEvent.click(screen.getByLabelText('events:read'));
    fireEvent.click(screen.getByRole('button', { name: 'Create client' }));
    await screen.findByLabelText('API key');

    fireEvent.click(screen.getByRole('button', { name: 'Edit Discord bot' }));
    const sheet = screen.getByRole('region', { name: 'Edit client' });
    fireEvent.change(within(sheet).getByLabelText('Name'), { target: { value: 'Renamed' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Edit client' })).toBeNull());

    fireEvent.click(screen.getByRole('button', { name: 'Revoke Discord bot' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm revoke Discord bot' }));
    await waitFor(() => expect(writes(fetchFn)).toHaveLength(3));
    for (const [url] of writes(fetchFn)) expect(url).toMatch(/\?target=staging$/);
    const reloads = fetchFn.mock.calls.filter(([u]) => /api-clients\?target=/.test(u as string));
    expect(reloads.every(([u]) => /target=(prod|staging)$/.test(u as string))).toBe(true);
  });

  it('closes the key box and edit sheet when the target changes', async () => {
    stub((url, init) =>
      init?.method === 'POST'
        ? reply(200, { client: { ...active, name: 'New' }, key: 'ifk_s' })
        : list([active], url.endsWith('target=staging') ? 'staging' : 'prod', ['prod', 'staging']),
    );
    render(<StaffApiClientsPage />);
    await screen.findByText('Discord bot');
    fireEvent.click(screen.getByRole('button', { name: 'Edit Discord bot' }));
    expect(screen.getByRole('region', { name: 'Edit client' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Staging' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Edit client' })).toBeNull());
  });
});

describe('StaffApiClientsPage target switch during a write', () => {
  it('locks the switch while a renew is pending so a prod key never lands under Staging', async () => {
    let finish: (v: ReturnType<typeof reply>) => void = () => {};
    const fetchFn = stub((url, init) => {
      if (init?.method === 'POST') return new Promise((r) => (finish = r)) as never;
      if (init?.method === 'DELETE') return reply(200, { ok: true });
      return url.endsWith('target=staging')
        ? list([active], 'staging', ['prod', 'staging'])
        : list([active], 'prod', ['prod', 'staging']);
    });
    render(<StaffApiClientsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Renew Discord bot' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm renew Discord bot' }));
    const staging = screen.getByRole('button', { name: 'Staging' }) as HTMLButtonElement;
    await waitFor(() => expect(staging.disabled).toBe(true));
    fireEvent.click(staging);

    finish(reply(200, { client: { ...active, id: 'c8' }, key: 'ifk_prod', replaces: 'c1' }));
    await screen.findByLabelText('API key');
    expect(screen.getByText('Managing: Production')).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: "I've switched over — revoke the old key" }),
    );
    await waitFor(() => expect(writes(fetchFn)).toHaveLength(2));
    expect(writes(fetchFn)[1][0]).toMatch(/\/c1\?target=prod$/);
  });

  it('reports a 404 on the old key instead of claiming it is revoked', async () => {
    stub((_url, init) => {
      if (init?.method === 'POST')
        return reply(200, { client: { ...active, id: 'c8' }, key: 'ifk_new', replaces: 'c1' });
      if (init?.method === 'DELETE') return reply(404, { error: 'Not found' });
      return list([active]);
    });
    render(<StaffApiClientsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Renew Discord bot' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm renew Discord bot' }));
    await screen.findByLabelText('API key');
    fireEvent.click(
      screen.getByRole('button', { name: "I've switched over — revoke the old key" }),
    );
    expect(await screen.findByText('Old key not found. Check the list.')).toBeTruthy();
    expect(screen.queryByText('The old key is revoked.')).toBeNull();
  });
});

describe('StaffApiClientsPage edit, renew, holders', () => {
  it('edit sends only changed fields', async () => {
    const fetchFn = stub((_url, init) =>
      init?.method === 'PATCH' ? reply(200, { client: adas }) : list([adas]),
    );
    render(<StaffApiClientsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Ada bot' }));
    const sheet = screen.getByRole('region', { name: 'Edit client' });
    expect(
      (within(sheet).getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled,
    ).toBe(true);
    fireEvent.change(within(sheet).getByLabelText('Holder'), { target: { value: '' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(writes(fetchFn)).toHaveLength(1));
    const [url, init] = writes(fetchFn)[0];
    expect(url).toMatch(/\/admin\/api-clients\/c3\?target=staging$/);
    expect(JSON.parse(init!.body as string)).toEqual({ issuedTo: null });
  });

  it('renew shows the new key once and revokes the old one on confirm', async () => {
    const fetchFn = stub((_url, init) => {
      if (init?.method === 'POST')
        return reply(200, {
          client: { ...active, id: 'c8', name: 'Discord bot' },
          key: 'ifk_fresh',
          replaces: 'c1',
        });
      return list([active]);
    });
    render(<StaffApiClientsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Renew Discord bot' }));
    fireEvent.change(screen.getAllByLabelText('Valid for')[1], { target: { value: '365' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm renew Discord bot' }));
    const keyField = (await screen.findByLabelText('API key')) as HTMLInputElement;
    expect(keyField.value).toBe('ifk_fresh');
    const [url, init] = writes(fetchFn)[0];
    expect(url).toMatch(/\/admin\/api-clients\/c1\/renew\?target=staging$/);
    expect(JSON.parse(init!.body as string)).toEqual({ validDays: 365 });
    expect(writes(fetchFn)).toHaveLength(1);

    fireEvent.click(
      screen.getByRole('button', { name: "I've switched over — revoke the old key" }),
    );
    await waitFor(() => expect(writes(fetchFn)).toHaveLength(2));
    expect(writes(fetchFn)[1][1]!.method).toBe('DELETE');
    expect(writes(fetchFn)[1][0]).toMatch(/\/admin\/api-clients\/c1\?target=staging$/);
  });

  it('revoke all for a holder deletes only their live keys', async () => {
    const fetchFn = stub((_url, init) =>
      init?.method === 'DELETE' ? reply(200, { ok: true }) : list([adas, adasOld, bobs]),
    );
    render(<StaffApiClientsPage />);
    await screen.findByText('Ada bot');
    fireEvent.change(screen.getByLabelText('Filter by holder'), { target: { value: '11' } });
    expect(screen.queryByText('Bob bot')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Revoke all for Ada' }));
    expect(writes(fetchFn)).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm revoke all for Ada' }));
    await waitFor(() => expect(writes(fetchFn)).toHaveLength(1));
    expect(writes(fetchFn)[0][0]).toMatch(/\/admin\/api-clients\/c3\?target=staging$/);
  });
});

describe('StaffApiClientsPage revoke conflicts', () => {
  it('on 404 clears the confirm row, reloads the list and says so', async () => {
    let listCalls = 0;
    stub((_url, init) => {
      if (init?.method === 'DELETE') return reply(404, { error: 'Not found' });
      listCalls += 1;
      return list([listCalls > 1 ? { ...active, revoked_at: '2026-12-08T10:00:00Z' } : active]);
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
      return listCalls > 1 ? reply(500, { error: 'List down' }) : list([active]);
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

describe('StaffApiClientsPage: prod keys from staging', () => {
  const PROD = 'https://api.ironforged.gg/admin/api-clients';

  it('asks for a prod sign-in before Production loads, and calls nothing on prod', async () => {
    const fetchFn = stub(() => list([active]));
    render(<StaffApiClientsPage />);
    await screen.findByText('Discord bot');
    fireEvent.click(screen.getByRole('button', { name: 'Production' }));
    const link = (await screen.findByRole('link', {
      name: 'Sign in to production',
    })) as HTMLAnchorElement;
    const login = new URL(link.href);
    expect(login.origin + login.pathname).toBe('https://api.ironforged.gg/auth/login');
    const back = new URL(login.searchParams.get('return_url')!);
    expect(back.pathname).toBe('/staff/web-admin/api-clients');
    expect(back.searchParams.get('prod_keys')).toBe('1');
    expect(screen.queryByText('Discord bot')).toBeNull();
    expect(
      fetchFn.mock.calls.some(([u]) => String(u).startsWith('https://api.ironforged.gg')),
    ).toBe(false);
  });

  it('with a prod sign-in, loads and writes Production on prod with that token only', async () => {
    sessionStorage.setItem('ironforged_prod_keys_token', 'prodtok');
    sessionStorage.setItem('ironforged_keys_target', 'prod');
    const fetchFn = stub((url, init) =>
      init?.method === 'POST'
        ? reply(200, { client: { ...active, name: 'New' }, key: 'ifk_p' })
        : url.startsWith(PROD)
          ? list([{ ...active, name: 'Prod bot' }], 'prod', ['prod', 'staging'])
          : list([active]),
    );
    render(<StaffApiClientsPage />);
    expect(await screen.findByText('Prod bot')).toBeTruthy();
    expect(screen.getByText('Managing: Production')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'New' } });
    fireEvent.click(screen.getByLabelText('events:read'));
    fireEvent.click(screen.getByRole('button', { name: 'Create client' }));
    await screen.findByLabelText('API key');
    const [url, init] = writes(fetchFn)[0];
    expect(url).toBe(`${PROD}?target=prod`);
    expect((init!.headers as Record<string, string>).Authorization).toBe('Bearer prodtok');
    expect(init!.credentials).toBe('omit');
    const holderCall = fetchFn.mock.calls.find(([u]) => String(u).includes('/holders'));
    expect(String(holderCall![0])).toBe(`${PROD}/holders`);
  });

  it('forgets an expired prod sign-in (401) and asks again', async () => {
    sessionStorage.setItem('ironforged_prod_keys_token', 'old');
    sessionStorage.setItem('ironforged_keys_target', 'prod');
    stub((url) => (url.startsWith(PROD) ? reply(401, { error: 'Unauthorized' }) : list([active])));
    render(<StaffApiClientsPage />);
    expect(await screen.findByRole('link', { name: 'Sign in to production' })).toBeTruthy();
    expect(sessionStorage.getItem('ironforged_prod_keys_token')).toBeNull();
  });

  it('switching back to Staging uses the staging API again', async () => {
    sessionStorage.setItem('ironforged_prod_keys_token', 'prodtok');
    sessionStorage.setItem('ironforged_keys_target', 'prod');
    const fetchFn = stub((url) =>
      url.startsWith(PROD) ? list([{ ...active, name: 'Prod bot' }], 'prod') : list([active]),
    );
    render(<StaffApiClientsPage />);
    await screen.findByText('Prod bot');
    fireEvent.click(screen.getByRole('button', { name: 'Staging' }));
    await screen.findByText('Managing: Staging');
    const loads = fetchFn.mock.calls.filter(([u]) => !String(u).includes('/holders'));
    const last = loads[loads.length - 1];
    expect(String(last[0]).startsWith('https://api.ironforged.gg')).toBe(false);
    expect(sessionStorage.getItem('ironforged_keys_target')).toBe('staging');
  });
});
