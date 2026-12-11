/** Rank and membership roles come from the Iron Forged roster, so only team and app roles toggle. */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PersonRoles } from './PersonRoles';
import type { Role, StaffUser } from './staffUsersData';

const role = (id: string, name: string): Role => ({ id, name, color: '#fff' });
const roles = [
  role('staff', 'Staff'),
  role('events_team', 'Events Team'),
  role('member', 'Member'),
  role('super_admin', 'Super Admin'),
];
const person: StaffUser = {
  discord_id: '1',
  username: 'a',
  global_name: null,
  rsn: null,
  is_banned: false,
  roles: [roles[0]],
};

function renderRoles(onToggle = vi.fn()) {
  render(<PersonRoles person={person} roles={roles} canManage busy={null} onToggle={onToggle} />);
  return onToggle;
}

describe('PersonRoles', () => {
  it('toggles a team role', () => {
    const onToggle = renderRoles();
    fireEvent.click(screen.getByRole('button', { name: /Events Team/ }));
    expect(onToggle).toHaveBeenCalledWith('1', 'events_team', true);
  });

  it('shows ranks, membership and super admin without a toggle', () => {
    renderRoles();
    for (const name of [/Staff/, /Member/, /Super Admin/]) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
    expect(screen.getByText('Staff')).toBeTruthy();
    expect(screen.getByText(/Iron Forged/)).toBeTruthy();
  });
});
