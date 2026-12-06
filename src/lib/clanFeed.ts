/**
 * RuneProfile clan activities → the homepage feed's line templates.
 *
 * The gateway already hands us the structured payload (`data`) plus the names
 * it resolved for ids (`enriched`). Its `description` is a human line meant for
 * display elsewhere, so nothing here re-parses it — that is how a level up once
 * rendered as "has reached level 0 !". An activity we cannot build a real line
 * from is dropped rather than printed with placeholders.
 */

import { formatGp, type FeedItem } from '@/data/homepage.mock';
import type { RuneProfileActivity } from '@/lib/runeprofile';

const ORANGE = 'var(--if-osrs-orange)';
const YELLOW = 'var(--if-osrs-yellow)';
const CYAN = 'var(--if-osrs-cyan)';

/** Diary tiers in the order RuneProfile's `data.tier` indexes them. */
const DIARY_TIERS = ['Easy', 'Medium', 'Hard', 'Elite'];

/** A non-empty trimmed string, or ''. */
const str = (value: unknown): string =>
  typeof value === 'string' && value.trim() ? value.trim() : '';

/** A finite number, or null. */
function num(value: unknown): number | null {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

/**
 * One activity as a feed item.
 *
 * @param a - Activity from the gateway's clan feed.
 * @returns The feed item, or null when the payload cannot make a real line.
 */
export function toFeedItem(a: RuneProfileActivity): FeedItem | null {
  const rsn = str(a.accountUsername) || str(a.account?.username);
  if (!rsn) return null;

  const base = { id: a.id, at: a.createdAt, rsn };
  const data = (a.data ?? {}) as Record<string, unknown>;
  const enriched = (a.enriched ?? {}) as Record<string, unknown>;
  const item = str(enriched.itemName) || str(a.itemName);

  switch (a.type) {
    case 'valuable_drop': {
      if (!item) return null;
      const value = num(data.value);
      return { ...base, type: 'drop', item, ...(value && value > 0 ? { value } : {}) };
    }
    case 'new_item_obtained':
      return item ? { ...base, type: 'collectionLog', item } : null;
    case 'level_up': {
      const skill = str(data.name);
      const level = num(data.level);
      return skill && level ? { ...base, type: 'level', skill, level } : null;
    }
    case 'xp_milestone': {
      const skill = str(data.name);
      const xp = num(data.xp);
      return skill && xp ? { ...base, type: 'xpMilestone', skill, xp } : null;
    }
    case 'maxed':
      return { ...base, type: 'maxed' };
    case 'combat_achievement_task_completed': {
      const task = str(enriched.taskName);
      if (!task) return null;
      const tier = str(enriched.tierName);
      return { ...base, type: 'combatTask', task, ...(tier ? { tier } : {}) };
    }
    case 'combat_achievement_tier_completed':
    case 'combat_achievement_tier_reached': {
      const tier = str(enriched.tierName);
      return tier ? { ...base, type: 'combatTier', tier } : null;
    }
    case 'achievement_diary_tier_completed': {
      const area = str(enriched.areaName);
      const tier = str(enriched.tierName) || DIARY_TIERS[num(data.tier) ?? -1] || '';
      return area && tier ? { ...base, type: 'diary', area, tier } : null;
    }
    case 'quest_completed': {
      const quest = str(enriched.questName);
      return quest ? { ...base, type: 'quest', quest } : null;
    }
    default:
      return null;
  }
}

/**
 * The line printed after the RSN, and the colour it is printed in.
 *
 * @param item - A feed item.
 */
export function feedLine(item: FeedItem): { text: string; colour: string } {
  switch (item.type) {
    case 'drop':
      return {
        text: ` received a drop: ${item.item}${item.value ? ` (${formatGp(item.value)})` : ''}`,
        colour: ORANGE,
      };
    case 'collectionLog':
      return {
        text: ` received a new collection log item: ${item.item}`,
        colour: ORANGE,
      };
    case 'level':
      return { text: ` has reached level ${item.level} ${item.skill}!`, colour: YELLOW };
    case 'xpMilestone':
      return {
        text: ` has reached ${item.xp.toLocaleString('en-US')} XP in ${item.skill}.`,
        colour: YELLOW,
      };
    case 'maxed':
      return { text: ' has maxed every skill!', colour: YELLOW };
    case 'combatTask':
      return {
        text: ` has completed a${item.tier ? ` ${item.tier}` : ''} combat task: ${item.task}`,
        colour: YELLOW,
      };
    case 'combatTier':
      return { text: ` has completed the ${item.tier} combat achievements.`, colour: YELLOW };
    case 'diary':
      return {
        text: ` has completed the ${item.tier} ${item.area} achievement diary.`,
        colour: YELLOW,
      };
    case 'quest':
      return { text: ` has completed a quest: ${item.quest}`, colour: CYAN };
  }
}
