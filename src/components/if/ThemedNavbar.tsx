/** Site header and navigation, rendered by App.tsx: sections, sign-in, profile and the super-admin View As control. */
import { useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { type BackgroundState } from '@/components/ProfileLink';

import { useAuth, type AccessViewRank, type AccessViewTeam } from '@/contexts/AuthContext';
import { useSiteAccess } from '@/hooks/useSiteAccess';
import type { SiteAccessKey } from '@/lib/siteAccessPolicy';
import { readCachedSeasonalSignups, seasonalNavTarget } from '@/lib/seasonalVisibilityScope';
import { ChooseOptionMenu, StoneButton, StoneLink, StonePanel, type MenuItem } from './Stone';

/**
 * The site header, in the same chrome the homepage uses.
 *
 * It is the homepage's own header on every page, so no page reads as a different
 * site: a stone panel of bevelled buttons with the game's own icons, and a
 * hamburger that opens the Choose Option menu.
 *
 * The `canAccessRoute` keys decide what is shown.
 */

const MAP = '/osrs-assets/map';
const TABS = '/osrs-assets/tabs';

type NavEntry = {
  to: string;
  label: string;
  icon: string;
  accessKey: SiteAccessKey;
};

/** Rank overlays for the super-admin "view access as" preview. */
const ACCESS_RANKS: { value: AccessViewRank; label: string }[] = [
  { value: 'actual', label: 'Actual rank' },
  { value: 'member', label: 'Member' },
  { value: 'staff', label: 'Staff' },
  { value: 'brigadier', label: 'Brigadier' },
  { value: 'admiral', label: 'Admiral' },
  { value: 'marshal', label: 'Marshal' },
  { value: 'owners', label: 'Owner / Deputy' },
];

/** Team overlays for the same preview. */
const ACCESS_TEAMS: { value: AccessViewTeam; label: string }[] = [
  { value: 'none', label: 'No team' },
  { value: 'events_team', label: 'Events team' },
  { value: 'discord_team', label: 'Discord team' },
  { value: 'recruitment_team', label: 'Recruitment team' },
  { value: 'pvm_mentor_team', label: 'PvM mentor team' },
  { value: 'seasonal_team', label: 'Seasonal team' },
];

export function ThemedNavbar() {
  const {
    user,
    login,
    logout,
    isSuperAdmin,
    accessViewRank,
    accessViewTeam,
    setAccessViewRank,
    setAccessViewTeam,
    accessViewEnabled,
  } = useAuth();
  const { canAccessRoute } = useSiteAccess();
  const location = useLocation();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const burgerRef = useRef<HTMLButtonElement | null>(null);

  const seasonalTo = seasonalNavTarget({
    board: canAccessRoute('site.seasonal-event'),
    signups: readCachedSeasonalSignups(),
    seasonalStaff: canAccessRoute('staff.seasonal.config'),
  });
  const entries: NavEntry[] = [
    { to: '/', label: 'Home', icon: `${MAP}/House_portal_icon.png`, accessKey: 'site.home' },
    // The board is gated by the event's visibility; sign-ups are not, so the entry falls back to them, and is
    // left out entirely when there's neither (off-season, or an event that takes no sign-ups).
    ...(seasonalTo
      ? [
          {
            to: seasonalTo,
            label: 'Seasonal',
            icon: `${TABS}/Leagues_icon.png`,
            accessKey: 'site.home' as const,
          },
        ]
      : []),
    {
      to: '/staff',
      label: 'Staff',
      icon: `${TABS}/Player_moderator_crown.png`,
      accessKey: 'staff.root',
    },
  ];

  const visible = entries.filter((e) => canAccessRoute(e.accessKey));

  const isActive = (path: string) =>
    path === '/'
      ? location.pathname === '/'
      : path.startsWith('/seasonal-')
        ? location.pathname.startsWith('/seasonal-')
        : location.pathname.startsWith(path);

  const toggleMenu = () => {
    setAnchor(burgerRef.current?.getBoundingClientRect() ?? null);
    setMenuOpen((open) => !open);
  };

  const closeMenu = () => {
    setMenuOpen(false);
    burgerRef.current?.focus();
  };

  // Everything that does not earn a button of its own.
  const menuItems: MenuItem[] = [
    ...(canAccessRoute('site.suggestions')
      ? [
          {
            verb: 'Open',
            target: 'Suggestions',
            targetKind: 'page' as const,
            href: '/suggestions',
          },
        ]
      : []),
    {
      verb: 'Join',
      target: 'Discord',
      targetKind: 'community' as const,
      href: 'https://discord.gg/ironforged',
    },
    {
      verb: 'Visit',
      target: 'Wise Old Man',
      targetKind: 'community' as const,
      href: 'https://wiseoldman.net/groups/4446',
    },
    ...(user && canAccessRoute('site.profile')
      ? [
          {
            verb: 'View',
            // Only the name is the target; the rest of the phrase is ordinary
            // menu text, the way the game colours a right-click option.
            target: user.rsn ?? user.global_name ?? user.username,
            targetKind: 'self' as const,
            suffix: "'s profile",
            // Opens as a dialog over this page, the way every other profile link does.
            onSelect: () =>
              navigate('/profile', {
                state: {
                  background: (location.state as BackgroundState | null)?.background ?? location,
                } satisfies BackgroundState,
              }),
          },
        ]
      : []),
    ...(user ? [{ verb: 'Logout', onSelect: logout }] : [{ verb: 'Login', onSelect: login }]),
  ];

  return (
    <>
      <StonePanel as="header" className="if-header if-header--site">
        <Link to="/" className="if-logo">
          <img src="/brand/mark.webp" alt="" width={32} height={32} />
          Iron Forged
        </Link>

        <nav className="if-nav" aria-label="Site">
          {visible.map((entry) => (
            <StoneLink
              key={entry.to}
              href={entry.to}
              className="if-navlink"
              title={entry.label}
              aria-label={entry.label}
              data-active={isActive(entry.to) ? '' : undefined}
            >
              <img className="if-ico" src={entry.icon} alt="" width={20} height={20} />
              <span className="if-navlink__label">{entry.label}</span>
            </StoneLink>
          ))}

          {user ? null : (
            <StoneButton
              variant="primary"
              className="if-navlink"
              title="Login"
              aria-label="Login"
              onClick={login}
            >
              <img
                className="if-ico"
                src={`${TABS}/Stats_icon.png`}
                alt=""
                width={20}
                height={20}
              />
              <span className="if-navlink__label">Login</span>
            </StoneButton>
          )}

          {/* Super-admin only: preview the site as another rank or team. Inline, because
              there is no profile dropdown to hold it. */}
          {isSuperAdmin && accessViewEnabled ? (
            <span className="if-accessview">
              <span className="if-small if-accessview__label">View as</span>
              <select
                className="if-select"
                aria-label="Preview the site as another rank"
                value={accessViewRank}
                onChange={(e) => setAccessViewRank(e.target.value as AccessViewRank)}
              >
                {ACCESS_RANKS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <select
                className="if-select"
                aria-label="Preview the site as a member of another team"
                value={accessViewTeam}
                onChange={(e) => setAccessViewTeam(e.target.value as AccessViewTeam)}
              >
                {ACCESS_TEAMS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </span>
          ) : null}

          <StoneButton
            ref={burgerRef}
            className="if-burger"
            aria-label="Open menu"
            aria-expanded={menuOpen}
            aria-controls="if-site-menu"
            onClick={toggleMenu}
          >
            <span className="if-burger__bars" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </StoneButton>
        </nav>
      </StonePanel>

      <ChooseOptionMenu open={menuOpen} anchorRect={anchor} items={menuItems} onClose={closeMenu} />
    </>
  );
}
