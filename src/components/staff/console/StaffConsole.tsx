/**
 * Shared staff console frame: a header, a section rail built from one staff nav section, and the open section
 * under its title. Used by the Seasonal and Events consoles.
 */
import type { ReactNode } from 'react';
import { NavLink, Navigate, useLocation } from 'react-router-dom';
import { AnimatedOutlet } from '@/components/AnimatedOutlet';
import { staffSurface } from '@/components/staff/staffTheme';
import { useSiteAccess } from '@/hooks/useSiteAccess';
import { STAFF_NAV_SECTIONS, type StaffNavItem } from '@/pages/staff/staffNavConfig';

/** The sections of one staff nav group the viewer may open, in nav order. */
export function useConsoleSections(sectionKey: string): StaffNavItem[] {
  const { loading, canAccessRoute } = useSiteAccess();
  const group = STAFF_NAV_SECTIONS.find((s) => s.key === sectionKey);
  if (loading || !group) return [];
  return group.items.filter((item) => !item.disabled && canAccessRoute(item.accessKey));
}

/** The section whose path is the longest prefix of the current path (so /delve/live is Live, not Board). */
export function activeSection(items: StaffNavItem[], pathname: string): StaffNavItem | undefined {
  return items
    .filter((i) => pathname === i.to || pathname.startsWith(`${i.to}/`))
    .sort((a, b) => b.to.length - a.to.length)[0];
}

/** The console's index route: the first section this viewer can open, or /staff when none. */
export function ConsoleIndexRedirect({ sectionKey }: { sectionKey: string }) {
  const { loading } = useSiteAccess();
  const first = useConsoleSections(sectionKey)[0];
  if (loading) return null;
  return <Navigate to={first ? first.to : '/staff'} replace />;
}

export function ConsoleRail({
  sectionKey,
  label,
  badgeFor,
}: {
  sectionKey: string;
  /** Accessible name of the rail, e.g. "Seasonal sections". */
  label: string;
  /** A count shown on an item (e.g. pending claims on Inbox); null for none. */
  badgeFor?: (item: StaffNavItem) => number | null;
}) {
  const items = useConsoleSections(sectionKey);
  const active = activeSection(items, useLocation().pathname);
  return (
    <nav aria-label={label} className="staff-sheet min-w-0 p-2">
      <ul className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
        {items.map((item) => {
          const Icon = item.icon;
          const on = item === active;
          const badge = badgeFor?.(item);
          return (
            <li key={item.to} className="shrink-0">
              <NavLink
                to={item.to}
                end
                aria-current={on ? 'page' : undefined}
                className={() =>
                  `if-hover-tab flex min-h-11 items-center gap-2 border-2 px-3 text-sm font-semibold ${
                    on
                      ? 'if-breathe border-[var(--if-osrs-yellow)] bg-[var(--if-button-hi)] text-[var(--if-osrs-white)]'
                      : 'border-transparent text-[var(--if-text)] hover:border-[var(--if-edge)]'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                <span>{item.label}</span>
                {badge ? (
                  <span className="staff-mono ml-auto bg-amber-400 px-1.5 text-xs text-black">
                    {badge}
                  </span>
                ) : null}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The whole console: header, rail, and the open section under its title. */
export function StaffConsoleFrame({
  sectionKey,
  label,
  header,
  badgeFor,
}: {
  sectionKey: string;
  label: string;
  header: ReactNode;
  badgeFor?: (item: StaffNavItem) => number | null;
}) {
  const section = activeSection(useConsoleSections(sectionKey), useLocation().pathname);
  return (
    <div className="w-full min-w-0 space-y-4 py-6">
      {header}
      <div className="grid min-w-0 gap-4 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <ConsoleRail sectionKey={sectionKey} label={label} badgeFor={badgeFor} />
        <main className="min-w-0 space-y-4">
          {section ? (
            <div>
              <h2 className={`${staffSurface.title} text-xl`}>{section.label}</h2>
              {section.summary ? <p className={staffSurface.mono}>{section.summary}</p> : null}
            </div>
          ) : null}
          {/* Own Suspense boundary: a lazy section loads without hiding the header and rail. */}
          <AnimatedOutlet keyFor={(p) => p} />
        </main>
      </div>
    </div>
  );
}
