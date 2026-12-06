/** Seasonal console rail and index redirect: the shared staff console frame for the Seasonal nav section. */
import {
  ConsoleIndexRedirect,
  ConsoleRail,
  activeSection,
  useConsoleSections,
} from '@/components/staff/console/StaffConsole';
import type { StaffNavItem } from '@/pages/staff/staffNavConfig';

export { activeSection };

const KEY = 'seasonal-team';

/** The Seasonal sections the viewer may open, in console order. */
export const useSeasonalSections = (): StaffNavItem[] => useConsoleSections(KEY);

/** Inbox carries the pending Delve claim count. */
export const seasonalBadge = (pending: number | null) => (item: StaffNavItem) =>
  item.label === 'Inbox' ? pending : null;

/**
 * `/staff/seasonal` lands on the first section this viewer can open (Event for most staff; the Seasonal Team
 * without Event access lands on the next one).
 */
export function SeasonalIndexRedirect() {
  return <ConsoleIndexRedirect sectionKey={KEY} />;
}

export function SeasonalConsoleRail({ pending }: { pending: number | null }) {
  return (
    <ConsoleRail sectionKey={KEY} label="Seasonal sections" badgeFor={seasonalBadge(pending)} />
  );
}
