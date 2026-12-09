/**
 * Staging-only "preview as" controls for super admins, placed inside the existing site footer
 * (ThemedFooter): PreviewLink is the Preview item in its links row and owns the overlay to pick
 * a rank/team build or a real member (writes X-Preview-As via previewAs.ts and reloads);
 * PreviewStatus is the "Previewing as <label> / Back to me" item in its first row.
 */
import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { clearPreviewAs, writePreviewAs } from '@/lib/previewAs';
import {
  fetchPreviewMembers,
  fetchPreviewOptions,
  describeRankValue,
  PREVIEW_TEAMS,
  type PreviewOptions,
} from './previewApi';

const field =
  'min-h-[44px] w-full border border-[#5c4037] bg-[#0e0c0a] px-3 text-sm text-[#f3e8df] placeholder:text-[#7d6c60]';

function apply(value: string) {
  writePreviewAs(value);
  window.location.reload();
}

/** Rank-picker value for "my own view": Apply clears the preview instead of writing one. */
const ME = 'me';

function BuildTab({ options }: { options: PreviewOptions | null }) {
  const { user } = useAuth();
  const [rank, setRank] = useState(ME);
  const [team, setTeam] = useState('');
  const [teams, setTeams] = useState<string[]>([]);
  const noRank = rank === ME || rank === 'logged-out';

  const submit = () => {
    if (rank === ME) {
      clearPreviewAs();
      window.location.reload();
      return;
    }
    apply(
      rank === 'logged-out'
        ? 'logged-out'
        : `rank:${rank}${team ? `;team=${team}` : ''}${PREVIEW_TEAMS.filter((t) =>
            teams.includes(t.flag),
          )
            .map((t) => `;${t.flag}`)
            .join('')}`,
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <label className="text-xs text-[#b9a89a]">
        Rank
        <select
          aria-label="Rank"
          className={field}
          value={rank}
          onChange={(e) => setRank(e.target.value)}
        >
          <option value={ME}>Me ({user?.rsn ?? user?.username ?? 'no preview'})</option>
          <option value="logged-out">Logged out</option>
          {options?.ranks.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs text-[#b9a89a]">
        Team
        <select
          aria-label="Team"
          className={field}
          disabled={noRank}
          value={team}
          onChange={(e) => setTeam(e.target.value)}
        >
          <option value="">None</option>
          {options?.teams.map((t) => (
            <option key={t.slot} value={t.slot}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-x-3">
        {PREVIEW_TEAMS.map((t) => (
          <label
            key={t.flag}
            className="flex min-h-[44px] min-w-0 items-center gap-2 text-sm text-[#f3e8df]"
          >
            <input
              type="checkbox"
              aria-label={t.label}
              disabled={noRank}
              checked={teams.includes(t.flag)}
              onChange={(e) =>
                setTeams((cur) =>
                  e.target.checked ? [...cur, t.flag] : cur.filter((f) => f !== t.flag),
                )
              }
              className="h-5 w-5 shrink-0"
            />
            <span className="min-w-0">{t.label}</span>
          </label>
        ))}
      </div>
      <button
        type="button"
        onClick={submit}
        className="min-h-[44px] border border-[#e8a060] bg-[#e8a060] px-4 text-sm font-semibold text-[#0e0c0a]"
      >
        Apply
      </button>
    </div>
  );
}

function MemberTab() {
  const [query, setQuery] = useState('');
  const [members, setMembers] = useState<{ discord_id: string; rsn: string }[]>([]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPreviewMembers(query).then(setMembers, () => setMembers([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  return (
    <div className="flex flex-col gap-2">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search RSN…"
        className={field}
      />
      <ul className="flex max-h-64 flex-col overflow-y-auto">
        {members.map((m) => (
          <li key={m.discord_id}>
            <button
              type="button"
              onClick={() => apply(`member:${m.discord_id}`)}
              className="min-h-[44px] w-full px-3 text-left text-sm text-[#f3e8df] hover:bg-[#1a1512]"
            >
              {m.rsn}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Options are only needed for labels and the Build tab; one fetch is shared by both footer items. */
let optionsRequest: Promise<PreviewOptions> | null = null;
function usePreviewOptions(enabled: boolean) {
  const [options, setOptions] = useState<PreviewOptions | null>(null);
  useEffect(() => {
    if (!enabled) return;
    optionsRequest ??= fetchPreviewOptions();
    optionsRequest.then(setOptions, () => {
      optionsRequest = null;
    });
  }, [enabled]);
  return options;
}

/** Same size as the footer's other links (34px line, 5px side padding); the pseudo-element widens the tap area to 44px. */
const footerItem =
  'relative inline-flex min-h-[34px] items-center px-[5px] after:absolute after:inset-x-0 after:-inset-y-[5px] after:content-[""]';

/**
 * Ends the Cloudflare Access (staging gate) session; the next visit shows the gate's login. Hidden
 * while previewing so "Previewing as" keeps the room on a phone: Back to me first, then sign out.
 * Same 34px target as the footer's other links; the negative margin keeps the row's height.
 */
export function StagingSignOut() {
  const { preview } = useAuth();
  if (preview) return null;
  return (
    <a
      className="if-link -my-[7px] inline-flex min-h-[34px] shrink-0 items-center px-[5px] text-[#e8a060]"
      href="/cdn-cgi/access/logout"
    >
      Staging sign-out
    </a>
  );
}

/** "Previewing as <label>" and Back to me for the footer's first row; ellipsis keeps the row's height. */
export function PreviewStatus() {
  const { preview, user } = useAuth();
  const isRank = preview?.as.startsWith('rank:') ?? false;
  const options = usePreviewOptions(isRank);
  if (!preview) return null;

  const label = isRank
    ? describeRankValue(preview.as, options)
    : preview.as === 'logged-out'
      ? 'Logged out'
      : (user?.rsn ?? user?.username ?? 'a member');

  return (
    <>
      <span className="min-w-0 flex-1 truncate text-[#e8a060]" title={label}>
        Previewing as {label}
      </span>
      <button
        type="button"
        onClick={() => {
          clearPreviewAs();
          window.location.reload();
        }}
        // No min-height here: the first footer row is shorter than a link, so a 44px hit area comes from the pseudo-element.
        className="relative inline-flex shrink-0 items-center px-[5px] text-[#e8a060] underline after:absolute after:inset-x-0 after:-inset-y-3 after:content-['']"
      >
        Back to me
      </button>
    </>
  );
}

/** The Preview link for the footer's links row; opens the overlay. */
export function PreviewLink() {
  const { isSuperAdmin, preview } = useAuth();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'Build' | 'Member'>('Build');
  const options = usePreviewOptions(open);

  if (!isSuperAdmin && !preview) return null;

  return (
    <>
      <button
        type="button"
        aria-label="Preview as"
        onClick={() => setOpen(true)}
        className={`${footerItem} text-[#e8a060]`}
      >
        Preview
      </button>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-start bg-black/60 p-3 sm:items-center sm:justify-center"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-label="Preview as"
            className="flex max-h-[90dvh] w-full max-w-sm flex-col gap-3 overflow-y-auto border border-[#5c4037] bg-[#1a1512] p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#f3e8df]">Previewing as</h3>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setOpen(false)}
                className="min-h-[44px] min-w-[44px] text-[#b9a89a]"
              >
                ✕
              </button>
            </div>
            <div role="tablist" className="flex gap-2">
              {(['Build', 'Member'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                  className={`min-h-[44px] flex-1 border px-3 text-sm ${
                    tab === t
                      ? 'border-[#e8a060] text-[#e8a060]'
                      : 'border-[#5c4037] text-[#b9a89a]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            {tab === 'Build' ? <BuildTab options={options} /> : <MemberTab />}
          </div>
        </div>
      )}
    </>
  );
}
