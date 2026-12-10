/**
 * The member profile's side rail: this month's XP against the requirement, clan ingots with a
 * sync button, and the member's Wise Old Man competitions. Rendered by ProfilePage.
 */

import { IngotIcon } from '@/components/IngotIcon';
import { formatRelativeTime as formatCacheAge } from '@/components/ClanActivityFeedShared';
import { StonePanel } from '@/components/if/Stone';
import { formatNumber, titleCase, type ProfileData } from './profileData';

export function ProfileRail({
  profile,
  syncingIngots,
  ingotsSyncMessage,
  onSyncIngots,
}: {
  profile: ProfileData;
  syncingIngots: boolean;
  ingotsSyncMessage: string | null;
  onSyncIngots: () => Promise<void>;
}) {
  const activity = profile.activity;
  const activityKnown =
    activity?.known !== false && !(profile.wom_error && !(Number(activity?.monthlyXp) > 0));

  return (
    <div className="if-prof__rail">
      <StonePanel as="section" className="if-prof__panel" aria-labelledby="prof-month">
        <h2 id="prof-month" className="if-title">
          This month
        </h2>
        {!activityKnown ? (
          <p className="if-small">Unavailable until Wise Old Man answers.</p>
        ) : (
          <>
            <div className="if-prof__big">
              <span className={activity?.meetsRequirement ? 'is-good' : 'is-warn'}>
                {formatNumber(activity?.monthlyXp || 0)}
              </span>
              <span className="if-small"> / {formatNumber(activity?.xpRequired || 0)} XP</span>
            </div>
            <span
              className="if-heatbar__track if-prof__track"
              role="progressbar"
              aria-label="Monthly XP requirement"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(Math.min(100, activity?.xpProgress || 0))}
            >
              <span
                className="if-heatbar__fill"
                style={{ width: `${Math.min(100, activity?.xpProgress || 0)}%` }}
              />
            </span>
            <p className="if-small">
              {activity?.meetsRequirement
                ? 'Requirement met.'
                : `${formatNumber((activity?.xpRequired || 0) - (activity?.monthlyXp || 0))} XP to go.`}
            </p>
          </>
        )}
      </StonePanel>

      <StonePanel as="section" className="if-prof__panel" aria-labelledby="prof-ingots">
        <div className="if-prof__panelhead">
          <h2 id="prof-ingots" className="if-title">
            Ingots
          </h2>
          <button
            type="button"
            className="if-link if-hit"
            onClick={() => void onSyncIngots()}
            disabled={syncingIngots}
          >
            {syncingIngots ? 'Syncing…' : 'Sync'}
          </button>
        </div>
        <div className="if-prof__big">
          <IngotIcon size={28} className="!mr-0" />
          <span>
            {profile.ironforged_mirror?.ingots != null
              ? Number(profile.ironforged_mirror.ingots.ingots || 0).toLocaleString('en-US')
              : '—'}
          </span>
        </div>
        <p className="if-small">
          {profile.ironforged_mirror?.ingots?.synced_at
            ? `Updated ${formatCacheAge(Date.parse(profile.ironforged_mirror.ingots.synced_at))}`
            : 'Not mirrored yet. Sync to pull it now.'}
          {ingotsSyncMessage ? ` · ${ingotsSyncMessage}` : ''}
        </p>
      </StonePanel>

      {profile.competitions && profile.competitions.length > 0 ? (
        <StonePanel as="section" className="if-prof__panel" aria-labelledby="prof-comps">
          <h2 id="prof-comps" className="if-title">
            Competitions
          </h2>
          <ul className="if-prof__comps">
            {profile.competitions.map((comp) => (
              <li key={comp.id}>
                <a
                  className="if-prof__comp if-hover-tile"
                  href={`https://wiseoldman.net/competitions/${comp.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={comp.title}
                >
                  <span className="if-prof__compname">
                    <b>{comp.competitionType}</b> {titleCase(comp.metric)}
                  </span>
                  <span className="if-prof__comprank">
                    {comp.rank != null ? `#${comp.rank}` : '—'}
                    {comp.totalParticipants > 0 ? (
                      <span className="if-small">
                        {' '}
                        of {comp.totalParticipants.toLocaleString()}
                      </span>
                    ) : null}
                  </span>
                  <span className="if-small">
                    {Number(comp.gained || 0).toLocaleString()}{' '}
                    {comp.gainedLabel || (comp.competitionType === 'BOTW' ? 'KC' : 'XP')} gained
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </StonePanel>
      ) : null}
    </div>
  );
}
