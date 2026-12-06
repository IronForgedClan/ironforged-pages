/**
 * Clan-skills route shell with a seasonal-style subnav.
 * Left: Skills + How to Participate. Right: Configuration (admiral+).
 */

import { useEffect, useMemo, useState } from 'react';
import { BarChart3, HelpCircle, Loader2, Settings2, Trophy } from 'lucide-react';
import { AnimatedOutlet } from '@/components/AnimatedOutlet';
import { IconNavLink } from '@/components/SubNavTooltip';
import { useSiteAccess } from '@/hooks/useSiteAccess';
import { API_URLS } from '@/lib/api-config';
import {
  normalizeClanSkillsDisplayName,
  writeCachedClanSkillsDisplayName,
} from '@/lib/clanSkillsDisplayName';
import {
  normalizeClanSkillsModelPath,
  writeCachedClanSkillsModelPath,
} from '@/lib/clanSkillsModelUrl';
import {
  normalizeClanSkillsVisibilityScope,
  readCachedClanSkillsVisibilityScope,
  writeCachedClanSkillsVisibilityScope,
} from '@/lib/clanSkillsVisibilityScope';

/** A clan-skills sub-navigation tab. */
interface ClanSkillsNavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  /** When true, tab needs Skills access (visibility scope). */
  requiresSkillsAccess?: boolean;
  /** When true, tab requires admiral+ config access. */
  requiresConfigAccess?: boolean;
}

/**
 * Layout for `/clan-skills` nested routes.
 *
 * @returns Subnav shell that renders the active child page.
 */
export function ClanSkillsLayoutPage() {
  const { canAccessRoute, loading: authLoading } = useSiteAccess();

  const [scopeVersion, setScopeVersion] = useState(() =>
    readCachedClanSkillsVisibilityScope() ? 1 : 0,
  );
  const scopeConfirmed = scopeVersion > 0;

  useEffect(() => {
    let cancelled = false;
    async function loadVisibilityScope() {
      try {
        const headers: Record<string, string> = {};
        const stagingToken = localStorage.getItem('staging_auth_token');
        if (stagingToken) headers.Authorization = `Bearer ${stagingToken}`;
        const visibilityRes = await fetch(`${API_URLS.API}/clan/xp-race/visibility`, {
          credentials: 'include',
          headers,
        });
        if (visibilityRes.ok) {
          const payload = await visibilityRes.json();
          writeCachedClanSkillsVisibilityScope(
            normalizeClanSkillsVisibilityScope(
              payload?.visibility_scope ?? payload?.visibilityScope,
            ),
          );
          writeCachedClanSkillsDisplayName(
            normalizeClanSkillsDisplayName(payload?.displayName ?? payload?.display_name),
          );
          writeCachedClanSkillsModelPath(
            normalizeClanSkillsModelPath(payload?.modelUrl ?? payload?.model_url),
          );
        } else {
          // Default admiral until a successful fetch confirms member scope.
          writeCachedClanSkillsVisibilityScope(readCachedClanSkillsVisibilityScope() ?? 'admiral');
        }
      } catch {
        writeCachedClanSkillsVisibilityScope(readCachedClanSkillsVisibilityScope() ?? 'admiral');
      } finally {
        if (!cancelled) {
          setScopeVersion((version) => version + 1);
        }
      }
    }
    void loadVisibilityScope();
    return () => {
      cancelled = true;
    };
  }, []);

  const leftNavItems: ClanSkillsNavItem[] = useMemo(
    () => [
      {
        to: '/clan-skills/skills',
        label: 'Skills',
        icon: BarChart3,
        requiresSkillsAccess: true,
      },
      {
        to: '/clan-skills/leaderboard',
        label: 'Leaderboard',
        icon: Trophy,
        requiresSkillsAccess: true,
      },
      {
        to: '/clan-skills/how-to-participate',
        label: 'How to Participate',
        icon: HelpCircle,
      },
    ],
    [],
  );

  const rightNavItems: ClanSkillsNavItem[] = useMemo(
    () => [
      {
        to: '/clan-skills/configuration',
        label: 'Configuration',
        icon: Settings2,
        requiresConfigAccess: true,
      },
    ],
    [],
  );

  const accessResolved = !authLoading && scopeConfirmed;
  const hasSkillsAccess = accessResolved && canAccessRoute('site.clan-skills.skills');
  const hasConfigAccess = accessResolved && canAccessRoute('staff.clan-skills.config');

  /**
   * Renders one clan-skills subnav tab (live link, or disabled shell).
   *
   * @param item - Nav item definition.
   * @returns Tab element.
   */
  const renderNavItem = (item: ClanSkillsNavItem) => {
    if (item.requiresConfigAccess && (!accessResolved || !hasConfigAccess)) {
      return null;
    }
    const locked = Boolean(item.requiresSkillsAccess) && !hasSkillsAccess;
    if (!locked) {
      return (
        <IconNavLink
          key={item.to}
          to={item.to}
          label={item.label}
          Icon={item.icon}
          className={({ isActive }) =>
            `relative flex select-none items-center gap-2 rounded-md px-3 py-1.5 text-sm transition-colors ${
              isActive
                ? 'ember-active-box bg-amber-500/20 text-amber-200 border border-[#ffb59e]/40'
                : 'text-stone-300 hover:bg-stone-800 hover:text-white'
            }`
          }
        />
      );
    }
    const Icon = item.icon;
    const title = accessResolved ? 'Requires Admiral rank or higher' : 'Checking access…';
    return (
      <span
        key={item.to}
        aria-disabled="true"
        title={title}
        className="relative flex cursor-not-allowed select-none items-center gap-2 rounded-md px-3 py-1.5 text-sm text-stone-500 opacity-60"
      >
        {accessResolved ? (
          <Icon className="h-4 w-4" />
        ) : (
          <Loader2 className="h-4 w-4 animate-spin text-amber-400/70" />
        )}
        <span className="hidden sm:inline">{item.label}</span>
      </span>
    );
  };

  return (
    <div className="flex w-full flex-col">
      <div className="shrink-0 border-b border-[#5c4037] bg-[#171717]/92 backdrop-blur-md">
        <nav className="mx-auto flex w-full max-w-7xl items-center justify-between gap-1.5 px-4 py-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            {leftNavItems.map((item) => renderNavItem(item))}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {rightNavItems.map((item) => renderNavItem(item))}
          </div>
        </nav>
      </div>
      <div className="w-full">
        <AnimatedOutlet />
      </div>
    </div>
  );
}

export default ClanSkillsLayoutPage;
