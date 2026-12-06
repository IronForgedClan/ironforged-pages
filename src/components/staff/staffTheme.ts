/**
 * Staff sub-page tokens — ember-ops duty-desk console on the forge.
 *
 * Horizontal width + padding live on the Staff shell (`.staff-content`).
 * Pages should use `staffSurface.page` and avoid their own max-width / side padding.
 */

/** Shared horizontal padding for the staff content column. */
export const STAFF_CONTENT_PAD = 'px-4 sm:px-6 lg:px-8';

export const staffSurface = {
  /** Vertical page rhythm only — shell owns horizontal padding/width. */
  page: 'w-full min-w-0 space-y-6 py-6 sm:py-8',
  panel: 'staff-sheet',
  panelMuted: 'staff-sheet',
  input:
    'staff-mono w-full rounded-none border border-[rgba(255,178,92,0.14)] bg-[var(--if-chat)] px-3 py-2.5 text-sm text-[var(--if-text)] placeholder:text-[var(--if-text-dim)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--if-osrs-yellow)]',
  /** Native <select> — extra right padding so the OS arrow isn't flush to the border. */
  select:
    'staff-mono w-full rounded-none border border-[rgba(255,178,92,0.14)] bg-[var(--if-chat)] py-2.5 pl-3 pr-9 text-sm text-[var(--if-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--if-osrs-yellow)]',
  prose: 'staff-prose-paper text-sm leading-relaxed',
  mono: 'staff-mono text-xs tabular-nums text-[var(--if-text-muted)]',
  focusRing:
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--if-osrs-yellow)]',
  title: 'staff-serif',
  sectionCode: 'staff-section-code',
} as const;

/** Role lamp colours on dark console panels. */
const ROLE_BADGE_STYLES: Record<string, { className: string; label?: string }> = {
  owners: { className: 'text-[#e8a060] border-[#e8a060]' },
  admirals: { className: 'text-[#f07178] border-[#f07178]' },
  marshal: { className: 'text-[#ffb454] border-[#ffb454]' },
  marshals: { className: 'text-[#ffb454] border-[#ffb454]' },
  brigadier: { className: 'text-[#e6b450] border-[#e6b450]' },
  staff: { className: 'text-[#c4b5a5] border-[#c4b5a5]' },
  events_team: { className: 'text-[#e8a060] border-[#e8a060]' },
  seasonal_team: { className: 'text-[#e24f12] border-[#e24f12]' },
  discord_team: { className: 'text-[#7aa2f7] border-[#7aa2f7]' },
  recruitment_team: { className: 'text-[#3dba7a] border-[#3dba7a]' },
  pvm_mentor_team: { className: 'text-[#d4a017] border-[#d4a017]' },
  developer: { className: 'text-[#39bae6] border-[#39bae6]' },
  super_admin: { className: 'text-[#c792ea] border-[#c792ea]' },
  member: { className: 'text-[#b9a89a] border-[#b9a89a]' },
  prospect: { className: 'text-[#59c2ff] border-[#59c2ff]' },
  applicant: { className: 'text-[#4fd6be] border-[#4fd6be]' },
  guest: { className: 'text-[#7d6c60] border-[#7d6c60]' },
  slag: {
    className: 'text-[#f07178] border-[#f07178]',
    label: 'Banned (slag)',
  },
};

/**
 * Resolves stamp styling for a role id.
 */
export function getRoleBadgeStyle(roleId: string): { className: string; label?: string } {
  const key = String(roleId || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');
  return (
    ROLE_BADGE_STYLES[key] || {
      className: 'text-[#b9a89a] border-[#b9a89a]',
    }
  );
}
