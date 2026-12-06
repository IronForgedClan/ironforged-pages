/**
 * clanFeed: how each RuneProfile activity type becomes a homepage feed line, and which activities
 * are dropped.
 */

import { describe, expect, it } from 'vitest';

import { feedLine, toFeedItem } from '@/lib/clanFeed';
import type { RuneProfileActivity } from '@/lib/runeprofile';

/** A RuneProfile activity as the gateway actually returns it. */
function activity(patch: Partial<RuneProfileActivity>): RuneProfileActivity {
  return {
    id: 'id-1',
    type: 'level_up',
    data: {},
    createdAt: '2026-10-09 03:42:05.940466',
    createdAtMs: 1791517325940,
    description: '',
    itemId: null,
    itemName: null,
    itemIconUrl: null,
    itemWikiUrl: null,
    accountUsername: 'SGAisafloppa',
    accountProfileUrl: null,
    accountOgImageUrl: null,
    ...patch,
  } as RuneProfileActivity;
}

/** The feed line for one activity, or null when it is not renderable. */
function render(patch: Partial<RuneProfileActivity>): string | null {
  const item = toFeedItem(activity(patch));
  return item ? feedLine(item).text : null;
}

describe('toFeedItem / feedLine', () => {
  it('renders a level up from data, not from the prose description', () => {
    expect(
      render({
        type: 'level_up',
        data: { name: 'Herblore', level: 50 },
        description: 'Herblore level 50',
      }),
    ).toBe(' has reached level 50 Herblore!');
  });

  it('renders an xp milestone with a grouped number', () => {
    expect(
      render({
        type: 'xp_milestone',
        data: { name: 'Strength', xp: 75000000 },
        description: 'Strength — 75,000,000 xp',
      }),
    ).toBe(' has reached 75,000,000 XP in Strength.');
  });

  it('renders maxed without inventing a total level', () => {
    expect(render({ type: 'maxed', data: {}, description: 'Maxed!' })).toBe(
      ' has maxed every skill!',
    );
  });

  it('renders a valuable drop with its value', () => {
    expect(
      render({
        type: 'valuable_drop',
        data: { itemId: 30628, value: 5149784 },
        enriched: { itemName: 'Ice element staff crown' },
        itemName: 'Ice element staff crown',
        description: 'Ice element staff crown (5,149,784 gp)',
      }),
    ).toBe(' received a drop: Ice element staff crown (5.1M)');
  });

  it('renders a collection log unlock', () => {
    expect(
      render({
        type: 'new_item_obtained',
        data: { itemId: 23218 },
        enriched: { itemName: 'Rune platebody (h4)' },
        itemName: 'Rune platebody (h4)',
        description: 'Unlocked Rune platebody (h4)',
      }),
    ).toBe(' received a new collection log item: Rune platebody (h4)');
  });

  it('renders a quest without repeating the verb', () => {
    expect(
      render({
        type: 'quest_completed',
        data: { questId: 82 },
        enriched: { questName: "King's Ransom" },
        description: "Completed King's Ransom",
      }),
    ).toBe(" has completed a quest: King's Ransom");
  });

  it('renders a combat achievement task with its tier', () => {
    expect(
      render({
        type: 'combat_achievement_task_completed',
        data: { taskIndex: 646 },
        enriched: { taskName: 'Mad Angel Adept', tierName: 'Medium' },
        description: 'Mad Angel Adept (Medium)',
      }),
    ).toBe(' has completed a Medium combat task: Mad Angel Adept');
  });

  it('renders a combat achievement tier', () => {
    expect(
      render({
        type: 'combat_achievement_tier_completed',
        data: { tierId: 3 },
        enriched: { tierName: 'Hard' },
        description: 'Hard combat achievements',
      }),
    ).toBe(' has completed the Hard combat achievements.');
  });

  it('renders an achievement diary as a diary, not a combat achievement', () => {
    expect(
      render({
        type: 'achievement_diary_tier_completed',
        data: { areaId: 9, tier: 0 },
        enriched: { areaName: 'Wilderness', tierName: 'Easy' },
        description: 'Wilderness — Easy',
      }),
    ).toBe(' has completed the Easy Wilderness achievement diary.');
  });

  it('drops an activity with no usable payload rather than rendering a placeholder', () => {
    expect(render({ type: 'level_up', data: {}, description: '' })).toBeNull();
    expect(render({ type: 'valuable_drop', data: {}, itemName: null })).toBeNull();
    expect(render({ type: 'quest_completed', data: {} })).toBeNull();
    expect(render({ type: 'something_new', data: {} })).toBeNull();
  });

  it('drops an activity with no account name', () => {
    expect(
      toFeedItem(
        activity({
          type: 'level_up',
          data: { name: 'Herblore', level: 50 },
          accountUsername: null,
        }),
      ),
    ).toBeNull();
  });

  it('never renders a placeholder level, an undefined, or a doubled space', () => {
    const samples: Partial<RuneProfileActivity>[] = [
      { type: 'level_up', data: { name: 'Herblore', level: 50 } },
      { type: 'xp_milestone', data: { name: 'Strength', xp: 75000000 } },
      { type: 'maxed', data: {} },
      { type: 'quest_completed', data: {}, enriched: { questName: 'Swan Song' } },
      {
        type: 'combat_achievement_task_completed',
        data: {},
        enriched: { taskName: 'Mad Angel Adept', tierName: 'Medium' },
      },
      { type: 'combat_achievement_tier_completed', data: {}, enriched: { tierName: 'Hard' } },
      {
        type: 'achievement_diary_tier_completed',
        data: {},
        enriched: { areaName: 'Wilderness', tierName: 'Easy' },
      },
    ];
    for (const sample of samples) {
      const text = render(sample);
      expect(text).not.toBeNull();
      expect(text).not.toMatch(/level 0|undefined|NaN| {2}| !/);
    }
  });
});
