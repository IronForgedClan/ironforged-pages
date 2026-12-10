/**
 * Staff team landings: /staff/discord, /staff/recruitment, /staff/pvm-mentor, /staff/leadership,
 * /staff/web-admin. Each needs its workspace key: team + staff rank, leadership admiral+,
 * web-admin the developer or super_admin role.
 */
import { Link, Navigate } from 'react-router-dom';
import { type LucideIcon } from 'lucide-react';
import { useSiteAccess } from '@/hooks/useSiteAccess';
import { staffSurface } from '@/components/staff/staffTheme';
import { EventsAttendanceInsights } from './EventsAttendanceInsights';
import { orderStaffNavItems, STAFF_NAV_SECTIONS } from './staffNavConfig';

export type StaffLandingTeamKey =
  | 'events-team'
  | 'seasonal-team'
  | 'discord-team'
  | 'recruitment-team'
  | 'pvm-mentor-team'
  | 'leadership'
  | 'web-admin';

const LANDING_COPY: Record<
  StaffLandingTeamKey,
  {
    pathCode: string;
    callsign: string;
    headline: string;
    blurb: string;
    emptyNote?: string;
  }
> = {
  'events-team': {
    pathCode: 'staff.events',
    callsign: 'FLOOR',
    headline: 'Events floor',
    blurb: 'Clan nights end-to-end — calendar, attendance, graphics, mentions, and weekly recaps.',
  },
  'seasonal-team': {
    pathCode: 'staff.seasonal',
    callsign: 'SEASON',
    headline: 'Seasonal desk',
    blurb:
      'Review notable drops, toggle the live catalog, and set the Seasonal Event ID and Seasonal Event Passphrase.',
  },
  'discord-team': {
    pathCode: 'staff.discord',
    callsign: 'SIGNAL',
    headline: 'Discord ops',
    blurb:
      'Keep the server healthy. Jump into member accounts, IF sync, and role tooling from here.',
  },
  'recruitment-team': {
    pathCode: 'staff.recruitment',
    callsign: 'INTAKE',
    headline: 'Recruitment bay',
    blurb: 'Prospect intake and onboarding will land here. The channel is reserved for your team.',
    emptyNote: 'No tools online yet — this overview stays open so the team has a home base.',
  },
  'pvm-mentor-team': {
    pathCode: 'staff.pvm',
    callsign: 'FORGE',
    headline: 'Mentor forge',
    blurb: 'Raid teaching and learning-group tools will live here when they ship.',
    emptyNote: 'No tools online yet — check back as mentor workflows come online.',
  },
  leadership: {
    pathCode: 'staff.leadership',
    callsign: 'BRIDGE',
    headline: 'Leadership desk',
    blurb: 'Clan configuration and point controls for admirals and above.',
  },
  'web-admin': {
    pathCode: 'staff.web_admin',
    callsign: 'ROOT',
    headline: 'Web console',
    blurb: 'Developer and super-admin site levers — access preview, webhooks, and more.',
  },
};

/** Per-team hero art in `/public`. */
const TEAM_LANDING_BANNERS: Record<StaffLandingTeamKey, string> = {
  'events-team': '/staff-banner-events.png?v=1',
  'seasonal-team': '/staff-banner-seasonal.png?v=1',
  'discord-team': '/staff-banner-discord.png?v=1',
  'recruitment-team': '/staff-banner-recruitment.png?v=1',
  'pvm-mentor-team': '/staff-banner-pvm.png?v=1',
  leadership: '/staff-banner-leadership.png?v=1',
  'web-admin': '/staff-banner-web-admin.png?v=4',
};

/**
 * Animated team overview — landing pinned in nav; tools listed A–Z below.
 * Each team gets a distinct banner motif via `data-team`.
 */
export function StaffTeamLandingPage({ teamKey }: { teamKey: StaffLandingTeamKey }) {
  const { loading: accessLoading, canAccessRoute } = useSiteAccess();
  const section = STAFF_NAV_SECTIONS.find((entry) => entry.key === teamKey);
  const copy = LANDING_COPY[teamKey];

  if (!section || !copy) return null;
  if (section.disabled) return <Navigate to="/staff" replace />;

  const SectionIcon = section.icon as LucideIcon;
  // Never flash tools before auth finishes — empty until we know what they can open.
  const tools = accessLoading
    ? []
    : orderStaffNavItems(section.items)
        .filter((item) => !item.isLanding)
        .filter((item) => canAccessRoute(item.accessKey));
  const showAttendanceInsights =
    teamKey === 'events-team' && !accessLoading && canAccessRoute('staff.events.attendance');

  const headlineWords = copy.headline.split(' ');
  const bannerSrc = TEAM_LANDING_BANNERS[teamKey];

  return (
    <div className={staffSurface.page}>
      <section
        className="staff-landing-hero relative overflow-hidden border border-[#5c4037] bg-[#12100e]"
        data-team={teamKey}
        style={{ ['--landing-accent' as string]: section.accent }}
      >
        {bannerSrc ? (
          <div className="staff-landing-photo" aria-hidden>
            <img className="staff-landing-photo__img" src={bannerSrc} alt="" draggable={false} />
          </div>
        ) : null}
        <div className="staff-landing-veil" aria-hidden />
        <div className="staff-landing-motif" aria-hidden>
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
        <div className="staff-landing-heat" aria-hidden />
        <div className="staff-landing-frame" aria-hidden />

        {/* Copy stays on the faded left; image owns the right */}
        <div className="staff-landing-copy relative z-[1]">
          <div className="flex flex-wrap items-center gap-3">
            <p className="staff-landing-code staff-section-code">{copy.pathCode}</p>
            <span className="staff-landing-callsign staff-mono" style={{ color: section.accent }}>
              {copy.callsign}
            </span>
          </div>

          <div className="mt-4 flex items-start gap-3.5">
            <span
              className="staff-landing-icon mt-1 flex h-11 w-11 shrink-0 items-center justify-center border border-[#5c4037] bg-[#0e0c0a]/90"
              style={{ color: section.accent }}
            >
              <SectionIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h1 className="staff-serif text-3xl leading-tight text-[#f3e8df] sm:text-4xl md:text-5xl">
                {headlineWords.map((word, index) => (
                  <span
                    key={`${word}-${index}`}
                    className="staff-landing-word inline-block"
                    style={{ animationDelay: `${120 + index * 90}ms` }}
                  >
                    {word}
                    {index < headlineWords.length - 1 ? '\u00a0' : null}
                  </span>
                ))}
              </h1>
              <p
                className={`staff-landing-blurb mt-2.5 max-w-md text-sm sm:text-base ${staffSurface.prose}`}
              >
                {copy.blurb}
              </p>
            </div>
          </div>

          <div className="staff-landing-status mt-5 flex flex-wrap items-center gap-2.5">
            <span className="staff-landing-lamp" aria-hidden />
            <p
              className="staff-mono text-[11px] font-bold uppercase tracking-[0.2em]"
              style={{ color: section.accent }}
            >
              {section.title} · {tools.length} tool{tools.length === 1 ? '' : 's'} online
            </p>
          </div>
        </div>
      </section>

      <section className="pt-2">
        <h2 className="if-title">Tools</h2>
        {accessLoading ? (
          <p className="if-small">Checking access…</p>
        ) : tools.length > 0 ? (
          /* A grid of stone tiles rather than a list of full-width rows. The
             rows put a chevron a thousand pixels from the label they belonged
             to, and captioned each one with its own URL. */
          <div className="if-tools">
            {tools.map((tool) => {
              const Icon = tool.icon;

              if (tool.disabled) {
                return (
                  <div
                    key={tool.to}
                    className="if-tool is-disabled"
                    title={tool.disabledReason || 'Unavailable'}
                    aria-disabled="true"
                  >
                    <Icon className="if-tool__icon" aria-hidden />
                    <span className="if-tool__name">{tool.label}</span>
                    <span className="if-tool__note">
                      {tool.disabledReason || 'Temporarily unavailable'}
                    </span>
                  </div>
                );
              }

              return (
                <Link key={tool.to} to={tool.to} className="if-tool if-hover-tile">
                  <Icon className="if-tool__icon" aria-hidden />
                  <span className="if-tool__name">{tool.label}</span>
                </Link>
              );
            })}
          </div>
        ) : (
          <p className="if-small" style={{ maxWidth: '40rem' }}>
            {copy.emptyNote || 'No tools available for your rank in this workspace yet.'}
          </p>
        )}
      </section>

      {showAttendanceInsights ? <EventsAttendanceInsights /> : null}
    </div>
  );
}
