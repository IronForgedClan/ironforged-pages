/**
 * Completed-race end screen.
 *
 * Staging cannot serve `status: 'completed'` yet, so the contract is pinned here with the real
 * race's numbers. The two traps worth a regression test: contributors must come from
 * `contributorCount` (topContributors truncates at 200 — this race had 433), and the duration
 * must be derived from `startAt`/`endedAt` rather than `elapsedHours`.
 */
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ClanSkillsPage } from '@/pages/ClanSkillsPage';

vi.mock('@/hooks/useClanSkillsMeta', () => ({
  useClanSkillsMeta: () => ({
    displayName: 'John Ironforged',
    modelUrl: '/models/clan-skills.glb',
    hasCustomModel: false,
    visibilityScope: 'member',
    loading: false,
    refresh: async () => undefined,
  }),
}));

const SKILL_NAMES = [
  'attack',
  'strength',
  'defence',
  'ranged',
  'prayer',
  'magic',
  'runecrafting',
  'hitpoints',
  'crafting',
  'mining',
  'smithing',
  'fishing',
  'cooking',
  'firemaking',
  'woodcutting',
  'agility',
  'herblore',
  'thieving',
  'fletching',
  'slayer',
  'farming',
  'construction',
  'hunter',
  'sailing',
];

const COMPLETED_PAYLOAD = {
  status: 'completed',
  startAt: '2026-08-14T22:00:00.000Z',
  endedAt: '2026-08-21T03:20:00.000Z',
  displayName: 'John Ironforged',
  memberCount: 508,
  contributorCount: 433,
  totalGainedXp: 312826344,
  frozenSkillCount: 24,
  totalLevel: 2376,
  xpFor99Scaled: 13034431,
  skills: SKILL_NAMES.map((skill) => ({
    skill,
    xp: 13034431,
    level: 99,
    virtualLevel: 99,
    progress01: 1,
    xpTo99: 0,
    frozen: true,
    etaHours: null,
    etaLabel: null,
    leaders: [{ rsn: 'Alice', xp: 900000 }],
  })),
  // Deliberately truncated the way the API truncates it — must not be used as the count.
  topContributors: Array.from({ length: 200 }, (_, i) => ({ rsn: `Player${i}`, xp: 1000 })),
};

describe('ClanSkillsPage completed race', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(COMPLETED_PAYLOAD), { status: 200 })),
    );
  });

  it('renders the end screen with every skill, headline figures and local timestamps', async () => {
    render(
      <MemoryRouter>
        <ClanSkillsPage />
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByText(/Race complete/i)).toBeInTheDocument());

    // Per-skill breakdown leads: all 24 tiles, all flagged frozen at 99.
    expect(screen.getAllByRole('button', { name: /\(99 frozen\)$/ })).toHaveLength(24);

    const stats = screen.getByTestId('race-complete-stats');
    expect(stats.textContent).toContain('312.8M');
    expect(stats.textContent).toContain('24');
    expect(stats.textContent).toContain('433');
    expect(stats.textContent).toContain('508');
    // 2026-08-14T22:00Z -> 2026-08-21T03:20Z is 6 days 5h20m.
    expect(stats.textContent).toContain('6d 5h');

    // Timestamps are rendered, and via the viewer's own locale (not the raw ISO string).
    const started = screen.getByText(/^Started /);
    expect(started.textContent).not.toContain('2026-08-14T22:00:00.000Z');
    expect(screen.getByText(/^Race ended /)).toBeInTheDocument();
  });
});
