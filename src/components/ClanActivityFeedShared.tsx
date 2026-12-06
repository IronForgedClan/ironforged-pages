/**
 * Shared RuneProfile clan-activity UI used by the homepage side tabs, HomePage, OneSurfacePage and the profile.
 */

import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { displayText } from '@/lib/displayText';
import type { RuneProfileActivity } from '@/lib/runeprofile';

/** OSRS Stats (overall) tab icon — fallback / maxed. */
const STATS_ICON_URL = 'https://oldschool.runescape.wiki/images/Stats_icon.png';

/** Combat Achievements detail icon (OSRS Wiki image, saved locally so page views don't hit the wiki). */
const COMBAT_ACHIEVEMENTS_ICON_URL = '/osrs-assets/map/Combat_achievements_detail.png';

/** Local skill icons under /public/osrs-icons/skills. */
const LOCAL_SKILL_ICON_BASE = '/osrs-icons/skills';

/**
 * Maps a RuneProfile skill display name to a WOM / local metric key.
 *
 * @param skillName - Skill name from a level_up / xp_milestone activity.
 */
function skillMetricKey(skillName: string | null | undefined): string | null {
  if (!skillName) return null;
  const key = skillName.trim().toLowerCase().replace(/\s+/g, '_');
  if (key === 'runecraft') return 'runecrafting';
  if (key === 'overall' || key === 'total' || key === 'stats') return 'overall';
  return key || null;
}

/**
 * Icon URL for a named skill (local pack), or Stats for overall / unknown.
 *
 * @param skillName - Skill display name from activity.data.name.
 */
function skillIconSrc(skillName: string | null | undefined): string {
  const key = skillMetricKey(skillName);
  if (!key || key === 'overall') return STATS_ICON_URL;
  return `${LOCAL_SKILL_ICON_BASE}/${key}.png`;
}

/**
 * Resolves the best icon URL for a RuneProfile activity row.
 *
 * @param activity - Enriched RuneProfile activity.
 */
function activityIconSrc(activity: RuneProfileActivity): string | null {
  if (activity.type.startsWith('combat_achievement')) {
    return COMBAT_ACHIEVEMENTS_ICON_URL;
  }

  if (activity.type === 'level_up' || activity.type === 'xp_milestone') {
    const skillName = typeof activity.data?.name === 'string' ? activity.data.name : null;
    return skillIconSrc(skillName);
  }

  if (activity.type === 'maxed') {
    return STATS_ICON_URL;
  }

  if (activity.itemIconUrl) return activity.itemIconUrl;

  return null;
}

/**
 * Relative time label for activity timestamps.
 *
 * @param createdAtMs - Epoch ms, or null.
 */
export function formatRelativeTime(createdAtMs: number | null): string {
  if (createdAtMs == null || !Number.isFinite(createdAtMs)) return '';
  const deltaSec = Math.max(0, Math.floor((Date.now() - createdAtMs) / 1000));
  if (deltaSec < 60) return 'just now';
  if (deltaSec < 3600) return `${Math.floor(deltaSec / 60)}m ago`;
  if (deltaSec < 86400) return `${Math.floor(deltaSec / 3600)}h ago`;
  const days = Math.floor(deltaSec / 86400);
  if (days < 7) return `${days}d ago`;
  return new Date(createdAtMs).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Short badge label for an activity type.
 *
 * @param type - RuneProfile activity type key.
 */
function activityTypeLabel(type: string): string {
  switch (type) {
    case 'level_up':
      return 'Level up';
    case 'new_item_obtained':
      return 'New item';
    case 'valuable_drop':
      return 'Drop';
    case 'xp_milestone':
      return 'XP milestone';
    case 'maxed':
      return 'Maxed';
    case 'quest_completed':
      return 'Quest';
    case 'achievement_diary_tier_completed':
      return 'Diary';
    case 'combat_achievement_tier_completed':
    case 'combat_achievement_tier_reached':
      return 'CA tier';
    case 'combat_achievement_task_completed':
      return 'CA task';
    default:
      return type.replace(/_/g, ' ');
  }
}

/**
 * Icon for a feed row — type-specific sprite, item icon, or sparkles fallback.
 *
 * @param activity - Enriched RuneProfile activity.
 */
function ActivityIcon({ activity }: { activity: RuneProfileActivity }) {
  const [failed, setFailed] = useState(false);
  const src = activityIconSrc(activity);

  if (!src || failed) {
    return <Sparkles className="h-5 w-5 text-[#f9bd22]" aria-hidden />;
  }

  return (
    <img
      src={src}
      alt=""
      className="h-7 w-7 object-contain"
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}

/**
 * One clan-activity list row (icon, name, description, relative time).
 *
 * @param activity - Enriched RuneProfile activity.
 */
export function ClanActivityRow({ activity }: { activity: RuneProfileActivity }) {
  const name = activity.accountUsername || 'Unknown';
  const profileUrl = activity.accountProfileUrl;

  return (
    <li className="clan-activity-row">
      <div className="clan-activity-icon">
        <ActivityIcon activity={activity} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          {profileUrl ? (
            <a
              href={profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="truncate font-medium text-[#ffe2d8] hover:text-[#f9bd22]"
            >
              {name}
            </a>
          ) : (
            <span className="truncate font-medium text-[#ffe2d8]">{name}</span>
          )}
          <span className="clan-activity-badge">{activityTypeLabel(activity.type)}</span>
        </div>
        <p className="truncate text-sm text-[#d8b6ab]">
          {displayText(activity.description, 'Activity update')}
        </p>
      </div>
      <time
        className="shrink-0 text-[11px] tabular-nums text-[#ad897e]"
        dateTime={activity.createdAt || undefined}
        title={activity.createdAt || undefined}
      >
        {formatRelativeTime(activity.createdAtMs)}
      </time>
    </li>
  );
}
