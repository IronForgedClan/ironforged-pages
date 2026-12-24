/** Seasonal integration page: the Delve auto-approve switch loads from and saves to the inbox settings. */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StaffSeasonalIntegrationPage } from '@/pages/staff/StaffSeasonalIntegrationPage';

afterEach(() => vi.unstubAllGlobals());

describe('StaffSeasonalIntegrationPage', () => {
  it('shows the auto-approve switch as saved and sends it on save', async () => {
    const fetchMock = vi.fn(async (u: string, _init?: RequestInit) => {
      const body = String(u).endsWith('/submission-target')
        ? { submission_target: 'discord', seasonal_event_passphrase: 'Forge', auto_approve: false }
        : { items: [] };
      return new Response(JSON.stringify(body), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);
    render(
      <MemoryRouter>
        <StaffSeasonalIntegrationPage />
      </MemoryRouter>,
    );
    const box = (await screen.findByLabelText(
      /Let Claude approve Delve claims/,
    )) as HTMLInputElement;
    expect(box.checked).toBe(false);
    fireEvent.click(box);
    fireEvent.click(screen.getByRole('button', { name: /Save event identity/ }));
    await waitFor(() => {
      const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT');
      expect(JSON.parse(String(put![1]!.body))).toMatchObject({
        auto_approve: true,
      });
    });
  });
});
