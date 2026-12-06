/**
 * The Seasonal console: the shared staff console frame with the Seasonal event header. Wraps every
 * /staff/seasonal/* route; each section adds its own key, and the shell needs staff rank (staff.root).
 */
import { StaffConsoleFrame } from '@/components/staff/console/StaffConsole';
import { SeasonalConsoleProvider, useSeasonalConsole } from './SeasonalConsoleContext';
import { SeasonalConsoleHeader } from './SeasonalConsoleHeader';
import { seasonalBadge } from './SeasonalConsoleRail';

function Console() {
  const value = useSeasonalConsole();
  return (
    <StaffConsoleFrame
      sectionKey="seasonal-team"
      label="Seasonal sections"
      header={<SeasonalConsoleHeader value={value} />}
      badgeFor={seasonalBadge(value.pending)}
    />
  );
}

export function SeasonalConsoleLayout() {
  return (
    <SeasonalConsoleProvider>
      <Console />
    </SeasonalConsoleProvider>
  );
}
