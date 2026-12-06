/**
 * Presentational pieces of the member profile: the OSRS-style panel, the rank ladder and the
 * skills-tab / activities slot grids. Used by ProfilePage and PointSourcesPanel.
 */

import { ladderPosition, type LadderRank } from '@/lib/rankLadder';
import {
  OSRS_ICON_BASE,
  SKILL_ICONS,
  SKILL_ORDER,
  rankIcon,
  titleCase,
  type SkillPointData,
} from './profileData';

/**
 * OSRS-style bordered panel with an optional title bar and right-aligned header slot.
 *
 * @param props.children - Panel body content.
 * @param props.title - Optional uppercase panel title.
 * @param props.className - Extra classes for the outer wrapper.
 * @param props.headerRight - Optional element rendered at the right of the title bar.
 */
export function OsrsPanel({
  children,
  title,
  className = '',
  headerRight,
}: {
  children: React.ReactNode;
  title?: string;
  className?: string;
  headerRight?: React.ReactNode;
}) {
  return (
    <div className={`relative ${className}`}>
      <div className="absolute inset-0 rounded-lg bg-gradient-to-b from-amber-800/30 to-amber-900/30 border-2 border-amber-700/50" />
      <div className="absolute inset-[3px] rounded bg-gradient-to-b from-stone-800 to-stone-900" />
      <div className="relative">
        {title && (
          <div
            className="flex items-center justify-between px-3 py-2 border-b-2 border-amber-700/30 
                          bg-gradient-to-r from-amber-900/50 via-amber-800/30 to-amber-900/50"
          >
            <h3 className="text-amber-400 font-bold text-sm tracking-wide uppercase">{title}</h3>
            {headerRight}
          </div>
        )}
        <div className="p-3">{children}</div>
      </div>
    </div>
  );
}

/** The whole rank ladder with the member placed on it. */
export function RankLadder({ ranks, total }: { ranks: LadderRank[]; total: number }) {
  if (ranks.length < 2) return null;
  const { index, pct } = ladderPosition(ranks, total);
  const steps = ranks.length - 1;

  return (
    <div
      className="if-ladder"
      role="img"
      aria-label={`${ranks[index].name}, ${total.toLocaleString()} points${
        ranks[index + 1]
          ? `; ${ranks[index + 1].name} at ${ranks[index + 1].minPoints.toLocaleString()}`
          : ''
      }`}
    >
      <div className="if-ladder__track">
        <span className="if-ladder__fill" style={{ width: `${pct}%` }} />
        <span className="if-ladder__you" style={{ left: `${pct}%` }} />
      </div>
      <ol className="if-ladder__steps">
        {ranks.map((rank, i) => (
          <li
            key={rank.name}
            className={`if-ladder__step ${i <= index ? 'is-reached' : ''}`}
            data-state={i === index ? 'current' : i === index + 1 ? 'next' : undefined}
            style={{ left: `${(i / steps) * 100}%` }}
          >
            <img src={rankIcon(rank.key)} alt="" width={26} height={26} />
            <span className="if-ladder__name">{rank.name}</span>
            <span className="if-ladder__pts">
              {rank.minPoints >= 1000 ? `${rank.minPoints / 1000}K` : rank.minPoints}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * One slot in the game's skills-tab style: icon, points, and a small line under them.
 *
 * @param props.points - Clan points, or null when the activity is tracked but not scored.
 */
function PointSlot({
  icon,
  name,
  points,
  sub,
}: {
  icon: string;
  name: string;
  points: number | null;
  sub: string;
}) {
  const label = `${name}: ${points == null ? 'not scored yet' : `${Math.floor(points).toLocaleString()} points`}, ${sub}`;
  return (
    <div
      className={`if-slot ${!points ? 'is-empty' : ''}`}
      title={label}
      aria-label={label}
      role="listitem"
    >
      <img
        src={icon}
        alt=""
        width={26}
        height={26}
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.visibility = 'hidden';
        }}
      />
      <span className="if-slot__pts">
        {points == null ? '—' : Math.floor(points).toLocaleString()}
      </span>
      <span className="if-slot__sub">{sub}</span>
    </div>
  );
}

/** The in-game skills tab, with each skill's clan points where the level would be. */
export function SkillsTab({ skills }: { skills: Record<string, SkillPointData> }) {
  const rows = SKILL_ORDER.map((skill) => [skill, skills[skill]] as const);
  const points = rows.reduce((sum, [, d]) => sum + (d?.points ?? 0), 0);
  const levels = rows.reduce((sum, [, d]) => sum + (d?.level ?? 0), 0);
  return (
    <div className="if-skilltab">
      <div className="if-skilltab__grid" role="list" aria-label="Points per skill">
        {rows.map(([skill, d]) => (
          <PointSlot
            key={skill}
            icon={SKILL_ICONS[skill] ?? `${OSRS_ICON_BASE}/skills/${skill}.png`}
            name={titleCase(skill)}
            points={d ? d.points : 0}
            sub={d ? `Lvl ${d.level}` : 'Lvl —'}
          />
        ))}
      </div>
      <div className="if-skilltab__total">
        <span>
          Skill points: <b>{Math.floor(points).toLocaleString()}</b>
        </span>
        <span>Total level: {levels.toLocaleString()}</span>
      </div>
    </div>
  );
}

/** Everything else that scores, in the same slot style, one group per category. */
export function ActivitiesTab({
  groups,
}: {
  groups: {
    id: string;
    label: string;
    color: string;
    points: number;
    items: React.ComponentProps<typeof PointSlot>[];
    /** Set for raids: one header per column, and the grid keeps that many columns. */
    columns?: string[];
  }[];
}) {
  return (
    <div className="if-acttab">
      {groups.map((group) => (
        <section key={group.id} className="if-acttab__group" aria-label={group.label}>
          <h3 className="if-acttab__head">
            <i style={{ background: group.color }} />
            {group.label} <b>{Math.floor(group.points).toLocaleString()}</b>
          </h3>
          {group.columns ? (
            <div className="if-acttab__cols" aria-hidden="true">
              {group.columns.map((c) => (
                <span key={c}>{c}</span>
              ))}
            </div>
          ) : null}
          <div
            className={`if-acttab__grid ${group.columns ? 'if-acttab__grid--fixed' : ''}`}
            role="list"
          >
            {group.items.map((item) => (
              <PointSlot key={item.name} {...item} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
