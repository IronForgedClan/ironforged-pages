/**
 * "Where the points came from" on the member profile: the category mix, then every scored source
 * as a ranked list, the skills tab, or the activities grid. Rendered by ProfilePage.
 */

import { ChevronDown, ChevronUp, RefreshCw } from 'lucide-react';
import { StonePanel } from '@/components/if/Stone';
import { ActivitiesTab, SkillsTab } from './ProfileParts';
import {
  CLUE_ICONS,
  MINIGAME_IDS,
  OSRS_ICON_BASE,
  POINT_CATEGORIES,
  RAID_IDS,
  RAID_PAIRS,
  SKILL_ICONS,
  SOURCES_PREVIEW,
  SOURCE_VIEWS,
  WAVE_IDS,
  getBossIcon,
  titleCase,
  type BossPointData,
  type PointCategory,
  type PointSource,
  type ProfileData,
  type SourceView,
} from './profileData';

export function PointSourcesPanel({
  profile,
  allBosses,
  refreshing,
  onRetry,
  sourceFilter,
  setSourceFilter,
  showAllSources,
  setShowAllSources,
  sourceView,
  setSourceView,
}: {
  profile: ProfileData;
  /** Deduped boss rows, including the tracked-but-unscored ones. */
  allBosses: [string, BossPointData][];
  refreshing: boolean;
  onRetry: () => void;
  sourceFilter: PointCategory | 'all';
  setSourceFilter: (value: PointCategory | 'all') => void;
  showAllSources: boolean;
  setShowAllSources: React.Dispatch<React.SetStateAction<boolean>>;
  sourceView: SourceView;
  setSourceView: (value: SourceView) => void;
}) {
  const raidBosses = allBosses
    .filter(([name, data]) => data.category === 'raids' || RAID_IDS.includes(name.toLowerCase()))
    .sort((a, b) => {
      if (b[1].points !== a[1].points) return b[1].points - a[1].points;
      return a[0].localeCompare(b[0]);
    });

  const waveBosses = allBosses
    .filter(([name, data]) => data.category === 'waves' || WAVE_IDS.includes(name.toLowerCase()))
    .sort((a, b) => {
      if (b[1].points !== a[1].points) return b[1].points - a[1].points;
      return a[0].localeCompare(b[0]);
    });

  const minigameBosses = allBosses
    .filter(
      ([name, data]) => data.category === 'minigames' || MINIGAME_IDS.includes(name.toLowerCase()),
    )
    .sort((a, b) => {
      if (b[1].points !== a[1].points) return b[1].points - a[1].points;
      return a[0].localeCompare(b[0]);
    });

  const regularBosses = allBosses
    .filter(([name, data]) => {
      const n = name.toLowerCase();
      return (
        !RAID_IDS.includes(n) &&
        !WAVE_IDS.includes(n) &&
        !MINIGAME_IDS.includes(n) &&
        data.category !== 'raids' &&
        data.category !== 'waves' &&
        data.category !== 'minigames'
      );
    })
    .sort((a, b) => {
      // Sort by points first (descending), then alphabetically for 0 KC
      if (b[1].points !== a[1].points) return b[1].points - a[1].points;
      return a[0].localeCompare(b[0]);
    });

  const sortedClues = profile?.points?.details?.clues
    ? Object.entries(profile.points.details.clues)
        .filter(([, d]) => d.count > 0)
        .sort((a, b) => b[1].points - a[1].points)
    : [];

  const hasPointsDetails = Boolean(
    (profile?.points?.details &&
      (Object.keys(profile.points.details.skills || {}).length > 0 ||
        Object.keys(profile.points.details.bosses || {}).length > 0 ||
        Object.keys(profile.points.details.clues || {}).length > 0)) ||
    allBosses.length > 0,
  );

  // Every scored source in one list, so the biggest earners read first whatever their kind.
  const sources: PointSource[] = [
    ...Object.entries(profile.points?.details?.skills ?? {}).map(([skill, d]) => ({
      id: `skill:${skill}`,
      name: titleCase(skill),
      icon: SKILL_ICONS[skill] ?? `${OSRS_ICON_BASE}/skills/${skill}.png`,
      detail: `Lvl ${d.level}`,
      points: d.points,
      cat: 'skills' as const,
    })),
    ...(
      [
        [raidBosses, 'raids'],
        [waveBosses, 'waves'],
        [minigameBosses, 'minigames'],
        [regularBosses, 'bosses'],
      ] as const
    ).flatMap(([rows, cat]) =>
      rows
        .filter(([, d]) => !d.pointsUnused)
        .map(([name, d]) => ({
          id: `boss:${name}`,
          name: titleCase(name),
          icon: getBossIcon(name),
          detail: `${d.kills.toLocaleString()} KC`,
          points: d.points,
          cat,
        })),
    ),
    ...sortedClues.map(([tier, d]) => ({
      id: `clue:${tier}`,
      name: `${titleCase(tier)} clues`,
      icon: CLUE_ICONS[tier] ?? CLUE_ICONS.medium,
      detail: `${d.count.toLocaleString()} done`,
      points: d.points,
      cat: 'clues' as const,
    })),
  ]
    .filter((s) => s.points > 0)
    .sort((a, b) => b.points - a.points);

  const unscored = allBosses.filter(([, d]) => d.pointsUnused && d.kills > 0);
  const catTotals = POINT_CATEGORIES.map((c) => ({
    ...c,
    points: sources.filter((s) => s.cat === c.id).reduce((sum, s) => sum + s.points, 0),
  })).filter((c) => c.points > 0);
  const mixTotal = catTotals.reduce((sum, c) => sum + c.points, 0);
  const shown = sources.filter((s) => sourceFilter === 'all' || s.cat === sourceFilter);
  const visible = showAllSources ? shown : shown.slice(0, SOURCES_PREVIEW);
  const topPoints = shown[0]?.points || 1;
  /** `rows` plus a zero entry for every id in `ids` the API left out. */
  const withRoster = (
    rows: [string, BossPointData][],
    ids: string[],
  ): [string, BossPointData][] => [
    ...rows,
    ...ids
      .filter((id) => !rows.some(([name]) => name.toLowerCase() === id))
      .map((id): [string, BossPointData] => [id, { kills: 0, points: 0 }]),
  ];
  const raidRows = new Map(
    withRoster(raidBosses, RAID_IDS).map(([name, d]) => [name.toLowerCase(), d] as const),
  );
  const raidSlot = (id: string, label: string, tag?: string) => {
    const d = raidRows.get(id) ?? { kills: 0, points: 0 };
    return {
      icon: getBossIcon(id),
      name: label,
      points: d.points,
      sub: `${tag ? `${tag} · ` : ''}${d.kills.toLocaleString()} KC`,
    };
  };
  const activityGroups = [
    {
      id: 'raids' as const,
      columns: RAID_PAIRS.map((r) => r.name),
      // Row-major in a four-column grid: normal modes on top, hard modes below (none for the last raid).
      items: [
        ...RAID_PAIRS.map((r) => raidSlot(r.id, r.name)),
        ...RAID_PAIRS.flatMap((r) =>
          r.hard ? [raidSlot(r.hard, `${r.name} (${r.tag})`, r.tag)] : [],
        ),
      ],
    },
    ...(
      [
        // Waves is a short fixed list, so every one shows, greyed out at 0.
        ['bosses', regularBosses],
        ['waves', withRoster(waveBosses, WAVE_IDS)],
        ['minigames', minigameBosses],
      ] as const
    ).map(([id, rows]) => ({
      id,
      items: rows
        .filter(([, d]) => id === 'waves' || d.kills > 0 || d.points > 0)
        .map(([name, d]) => ({
          icon: getBossIcon(name),
          name: titleCase(name),
          points: d.pointsUnused ? null : d.points,
          sub: `${d.kills.toLocaleString()} KC`,
        })),
    })),
    {
      id: 'clues' as const,
      items: sortedClues.map(([tier, d]) => ({
        icon: CLUE_ICONS[tier] ?? CLUE_ICONS.medium,
        name: `${titleCase(tier)} clues`,
        points: d.points,
        sub: `${d.count.toLocaleString()} done`,
      })),
    },
  ]
    .filter((g) => g.items.length > 0)
    .map((g) => {
      const cat = POINT_CATEGORIES.find((c) => c.id === g.id)!;
      return {
        ...g,
        label: cat.label,
        color: cat.color,
        points: g.items.reduce((sum, i) => sum + (i.points ?? 0), 0),
      };
    });
  const catColor = (id: PointCategory) => POINT_CATEGORIES.find((c) => c.id === id)?.color;

  return (
    <StonePanel as="section" className="if-prof__panel" aria-labelledby="prof-sources">
      <h2 id="prof-sources" className="if-title">
        Where the points came from
      </h2>

      {!hasPointsDetails ? (
        <div className="if-prof__empty">
          <p className="if-small">
            {profile.points_source === 'ironforged'
              ? 'The breakdown is still catching up from the clan API. The total above may already be current.'
              : 'No Iron Forged breakdown exists for this account yet.'}
          </p>
          <button type="button" className="if-btn" onClick={() => onRetry()} disabled={refreshing}>
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} /> Retry
          </button>
        </div>
      ) : (
        <>
          <div className="if-mix" aria-hidden="true">
            {catTotals.map((c) => (
              <span
                key={c.id}
                style={{ width: `${(c.points / mixTotal) * 100}%`, background: c.color }}
                title={`${c.label}: ${Math.floor(c.points).toLocaleString()}`}
              />
            ))}
          </div>

          <div
            className="if-sidetabs if-prof__views"
            role="tablist"
            aria-label="How to show the points"
          >
            {SOURCE_VIEWS.map((v) => (
              <button
                key={v.id}
                type="button"
                role="tab"
                className="if-sidetab"
                aria-selected={sourceView === v.id}
                onClick={() => setSourceView(v.id)}
              >
                <img src={v.icon} alt="" width={22} height={22} />
                <span>{v.label}</span>
              </button>
            ))}
          </div>

          {sourceView === 'skills' ? (
            <SkillsTab skills={profile.points.details.skills ?? {}} />
          ) : sourceView === 'activities' ? (
            <ActivitiesTab groups={activityGroups} />
          ) : (
            <>
              <div className="if-mixkey" role="group" aria-label="Filter by category">
                <button
                  type="button"
                  className="if-mixkey__chip"
                  aria-pressed={sourceFilter === 'all'}
                  onClick={() => setSourceFilter('all')}
                >
                  All
                </button>
                {catTotals.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className="if-mixkey__chip"
                    aria-pressed={sourceFilter === c.id}
                    onClick={() => setSourceFilter(sourceFilter === c.id ? 'all' : c.id)}
                  >
                    <i style={{ background: c.color }} />
                    {c.label} <b>{Math.floor(c.points).toLocaleString()}</b>
                  </button>
                ))}
              </div>

              <ol className="if-src">
                {visible.map((s) => (
                  <li key={s.id}>
                    <img
                      src={s.icon}
                      alt=""
                      width={24}
                      height={24}
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.visibility = 'hidden';
                      }}
                    />
                    <span className="if-src__label">
                      <span className="if-src__name">{s.name}</span>
                      <span className="if-src__detail">{s.detail}</span>
                    </span>
                    <span className="if-src__pts">{Math.floor(s.points).toLocaleString()}</span>
                    <span className="if-src__bar">
                      <span
                        style={{
                          width: `${(s.points / topPoints) * 100}%`,
                          background: catColor(s.cat),
                        }}
                      />
                    </span>
                  </li>
                ))}
              </ol>

              {shown.length > SOURCES_PREVIEW ? (
                <button
                  type="button"
                  className="if-btn if-prof__more"
                  aria-expanded={showAllSources}
                  onClick={() => setShowAllSources((v) => !v)}
                >
                  {showAllSources ? 'Show fewer' : `Show all ${shown.length}`}
                  {showAllSources ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
              ) : null}
            </>
          )}

          {unscored.length > 0 && sourceView !== 'skills' ? (
            <p className="if-small if-prof__unscored">
              Not scored yet:{' '}
              {unscored
                .map(([name, d]) => `${titleCase(name)} ${d.kills.toLocaleString()} KC`)
                .join(', ')}
            </p>
          ) : null}
        </>
      )}
    </StonePanel>
  );
}
