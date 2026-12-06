/** Tests for disabled staff workspaces in the staff shell: greyed out, and no direct entry. */
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { StaffPage } from '@/pages/StaffPage';
import { StaffTeamLandingPage } from '@/pages/staff/StaffTeamLandingPage';

vi.mock('@/hooks/useSiteAccess', () => ({
  useSiteAccess: () => ({ loading: false, canAccessRoute: () => true }),
}));

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/staff" element={<StaffPage />}>
          <Route index element={<p>Staff home page</p>} />
          <Route path="leadership" element={<StaffTeamLandingPage teamKey="leadership" />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );

describe('disabled staff workspaces', () => {
  it('Leadership, PvM Mentor and Recruitment show greyed out with the reason and do not open', () => {
    renderAt('/staff');
    fireEvent.click(screen.getByRole('button', { name: /Home/ }));
    for (const name of ['Leadership', 'PvM Mentor', 'Recruitment']) {
      const option = screen.getByRole('option', { name: new RegExp(name) });
      const btn = option.querySelector('button')!;
      expect(btn).toBeDisabled();
      expect(btn.getAttribute('title')).toMatch(/isn't being used/);
    }
    fireEvent.click(screen.getByRole('option', { name: /Leadership/ }).querySelector('button')!);
    expect(screen.getByText('Staff home page')).toBeInTheDocument();
  });

  it('a direct visit to a disabled workspace goes back to Staff Home', () => {
    renderAt('/staff/leadership');
    expect(screen.getByText('Staff home page')).toBeInTheDocument();
  });
});
