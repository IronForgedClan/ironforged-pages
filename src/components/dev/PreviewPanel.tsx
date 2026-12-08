/**
 * Staging-only "preview as" controls for super admins, rendered as a row under the site footer:
 * a Preview button opens an overlay to pick a rank/team build or a real member (writes
 * X-Preview-As via previewAs.ts and reloads), and while previewing the row shows who and a
 * Back to me button.
 */
import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { clearPreviewAs, writePreviewAs } from '@/lib/previewAs';
import {
  fetchPreviewMembers,
  fetchPreviewOptions,
  describeRankValue,
  type PreviewOptions,
} from './previewApi';

const field =
  'min-h-[44px] w-full border border-[#5c4037] bg-[#0e0c0a] px-3 text-sm text-[#f3e8df] placeholder:text-[#7d6c60]';

function apply(value: string) {
  writePreviewAs(value);
  window.location.reload();
}

function BuildTab({ options }: { options: PreviewOptions | null }) {
  const [rank, setRank] = useState('logged-out');
  const [team, setTeam] = useState('');
  const [events, setEvents] = useState(false);
  const loggedOut = rank === 'logged-out';

  const submit = () =>
    apply(
      loggedOut
        ? 'logged-out'
        : `rank:${rank}${team ? `;team=${team}` : ''}${events ? ';events' : ''}`,
    );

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
          disabled={loggedOut}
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
      <label className="flex min-h-[44px] items-center gap-2 text-sm text-[#f3e8df]">
        <input
          type="checkbox"
          aria-label="Events team"
          disabled={loggedOut}
          checked={events}
          onChange={(e) => setEvents(e.target.checked)}
          className="h-5 w-5"
        />
        Events team
      </label>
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

export default function PreviewPanel() {
  const { isSuperAdmin, preview, user } = useAuth();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'Build' | 'Member'>('Build');
  const [options, setOptions] = useState<PreviewOptions | null>(null);
  const isRank = preview?.as.startsWith('rank:') ?? false;

  useEffect(() => {
    if ((open || isRank) && !options) fetchPreviewOptions().then(setOptions, () => {});
  }, [open, isRank, options]);

  if (!isSuperAdmin && !preview) return null;

  const label = !preview
    ? ''
    : isRank
      ? describeRankValue(preview.as, options)
      : preview.as === 'logged-out'
        ? 'Logged out'
        : (user?.rsn ?? user?.username ?? 'a member');

  return (
    <>
      <div className="if-foot if-foot--site mx-[var(--if-page-pad)] mb-[var(--if-page-pad)] flex-wrap gap-x-3">
        <button
          type="button"
          aria-label="Preview as"
          onClick={() => setOpen(true)}
          className="min-h-[44px] px-3 text-[#e8a060] underline"
        >
          Preview
        </button>
        {preview && (
          <>
            <span className="min-w-0 flex-1 basis-40 leading-tight">
              Previewing as: <strong>{label}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                clearPreviewAs();
                window.location.reload();
              }}
              className="min-h-[44px] shrink-0 px-3 font-semibold text-[#e8a060] underline"
            >
              Back to me
            </button>
          </>
        )}
      </div>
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
