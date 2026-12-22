/** Shared frame with folder tabs for the seasonal pages (Delve board, teams, sign-up, how to play). */
import { NavLink } from 'react-router-dom';
import { useSiteAccess } from '@/hooks/useSiteAccess';
import { HOW_TO_PLAY_ENABLED } from '@/lib/features';

const EDGE = 'rgba(255, 178, 92, 0.22)';
const FILL = 'rgba(20, 16, 12, 0.72)';

/**
 * One container for the seasonal pages with folder tabs on its top edge; the active tab merges into the
 * container. Board and Teams only show while the event itself is visible to the viewer.
 */
export function SeasonalFrame({ children }: { children: React.ReactNode }) {
  const { canAccessRoute } = useSiteAccess();
  const tabs = [
    ...(canAccessRoute('site.seasonal-event')
      ? [
          { to: '/seasonal-event', label: 'Board' },
          { to: '/seasonal-teams', label: 'Teams' },
        ]
      : []),
    { to: '/seasonal-signup', label: 'Sign-ups' },
    ...(HOW_TO_PLAY_ENABLED ? [{ to: '/seasonal-how-to-play', label: 'How to play' }] : []),
  ];
  return (
    <div className="flex min-w-0 flex-col">
      <nav aria-label="Seasonal event" className="relative z-[1] flex flex-wrap gap-1 px-3">
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.to !== '/seasonal-event'}
            className={({ isActive }) =>
              `if-hover-tab -mb-[2px] flex min-h-[44px] items-center border-2 px-5 text-lg [font-family:var(--if-font-ui)] ${
                isActive
                  ? 'text-[var(--if-osrs-yellow)]'
                  : 'text-[var(--if-text-muted)] hover:text-[var(--if-osrs-orange)]'
              }`
            }
            style={({ isActive }) => ({
              borderColor: EDGE,
              borderBottomColor: isActive ? FILL : EDGE,
              background: isActive ? FILL : 'rgba(20, 16, 12, 0.35)',
            })}
          >
            {t.label}
          </NavLink>
        ))}
      </nav>
      <div className="min-w-0 border-2 p-3 sm:p-5" style={{ borderColor: EDGE, background: FILL }}>
        {children}
      </div>
    </div>
  );
}
