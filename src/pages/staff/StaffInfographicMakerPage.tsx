/**
 * /staff/events/infographic-maker: staff chrome around the infographic canvas tool. Events
 * team, staff rank and up (staff.events.infographic-maker), while INFOGRAPHIC_MAKER_ENABLED is on.
 */
import { useEffect } from 'react';
import { auditBeacon } from '@/lib/auditBeacon';
import { InfographicMakerPage } from './InfographicMakerPage';

/**
 * Events-team infographic maker — ember-ops chrome around the canvas tool.
 */
export function StaffInfographicMakerPage() {
  useEffect(() => {
    auditBeacon('infographic_maker_open');
  }, []);

  return (
    <div className="staff-infographic-fill flex min-h-0 flex-1 flex-col overflow-hidden py-2 sm:py-3">
      <InfographicMakerPage />
    </div>
  );
}
