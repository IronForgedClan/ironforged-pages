/**
 * Seasonal console, Sign-ups section: who signed up for the event, whether they can cover the entry cost,
 * and the groups they formed. Staff can remove a sign-up, edit group membership or disband a group.
 * The table collapses to stacked cards below 640px.
 * Route /staff/seasonal/signups; admiral+ or the seasonal team (staff.seasonal.config).
 */
import { useCallback, useEffect, useState } from 'react';
import { StaffButton } from '@/components/staff/StaffButton';
import { staffSurface } from '@/components/staff/staffTheme';
import {
  type ReportSignup,
  type SignupReport,
  fetchSignupReport,
  staffAddGroupMember,
  staffDisbandGroup,
  staffQueueIngotSync,
  staffRemoveGroupMember,
  staffRemoveSignup,
  payoutCommands,
  PAYOUT_BATCH as BATCH,
} from '@/lib/seasonalSignups';
import { RsnTypeahead } from '@/components/seasonal/RsnTypeahead';

const STALE_MS = 2 * 3600e3;
const msg = (e: unknown) => (e instanceof Error ? e.message : 'Request failed');
const chip = 'border border-current px-1.5 py-0.5 text-xs';

/** Relative age of the last ingot sync, e.g. "12m ago". */
function age(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (mins < 60) return `${mins}m ago`;
  if (mins < 2880) return `${Math.round(mins / 60)}h ago`;
  return `${Math.round(mins / 1440)}d ago`;
}

function Synced({ iso }: { iso: string | null }) {
  if (!iso) return <span className="text-[#f07178]">Missing</span>;
  const stale = Date.now() - Date.parse(iso) > STALE_MS;
  return (
    <span>
      {age(iso)}
      {stale ? <span className="ml-1 text-amber-300">Stale</span> : null}
    </span>
  );
}

const problemOf = (s: ReportSignup) =>
  s.roster_problem ?? (s.join_date_unknown ? 'join date unknown' : null);

function Problem({ s }: { s: ReportSignup }) {
  const p = problemOf(s);
  return p ? <span className={`${chip} text-[#f07178]`}>{p}</span> : null;
}

const PENDING = new Set(['pending', 'not_signed_up']);

type SortKey = 'rsn' | 'rank' | 'joined' | 'ingots' | 'synced' | 'pay' | 'problem' | 'group';
type Sort = { key: SortKey; dir: 'asc' | 'desc' } | null;
const LEADER_REPLACEMENT =
  ' Their group passes to the next member who accepted, or disbands if nobody has.';

/** Table columns in order; `key` is null for the actions column. */
const COLUMNS: Array<[string, SortKey | null]> = [
  ['RSN', 'rsn'],
  ['Rank', 'rank'],
  ['Joined', 'joined'],
  ['Ingots', 'ingots'],
  ['Synced', 'synced'],
  ['Can pay', 'pay'],
  ['Problem', 'problem'],
  ['Group', 'group'],
  ['', null],
];

/** Sorts a copy by `key`; blanks (no rank, no ingots, no group…) always go last, whichever way it runs. */
function sortSignups(
  list: ReportSignup[],
  sort: Sort,
  leaderOf: (s: ReportSignup) => string | null,
): ReportSignup[] {
  if (!sort) return list;
  const val = (s: ReportSignup): string | number | null => {
    switch (sort.key) {
      case 'rsn':
        return s.rsn.toLowerCase();
      case 'rank':
        return s.rank?.toLowerCase() ?? null;
      case 'joined':
        return s.joined_date || null;
      case 'ingots':
        return s.ingots;
      case 'synced':
        return s.ingots_synced_at;
      case 'pay':
        return s.can_pay ? 1 : 0;
      case 'problem':
        return problemOf(s);
      case 'group':
        return leaderOf(s)?.toLowerCase() ?? null;
    }
  };
  const sign = sort.dir === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    const x = val(a);
    const y = val(b);
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    return (x < y ? -1 : x > y ? 1 : 0) * sign;
  });
}

export default function StaffSeasonalSignupsPage() {
  const [report, setReport] = useState<SignupReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [adds, setAdds] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [unpaidOnly, setUnpaidOnly] = useState(false);
  const [sort, setSort] = useState<Sort>(null);

  const load = useCallback(async () => {
    try {
      setReport(await fetchSignupReport());
    } catch (e) {
      setError(msg(e));
    }
  }, []);
  useEffect(() => void load(), [load]);

  async function run(prompt: string | null, fn: () => Promise<unknown>) {
    if (prompt && !window.confirm(prompt)) return;
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(msg(e));
    } finally {
      await load();
      setBusy(false);
    }
  }

  if (!report) {
    return error ? (
      <p role="alert" className="border border-[#f07178] px-3 py-2 text-sm text-[#f07178]">
        {error}
      </p>
    ) : (
      <p className={staffSurface.prose}>Loading sign-ups…</p>
    );
  }

  const problems = report.signups.filter((s) => problemOf(s) || !s.can_pay).length;
  const pendingInvites = report.groups.reduce(
    (n, g) => n + g.members.filter((m) => PENDING.has(m.state)).length,
    0,
  );
  const groupOf = (s: ReportSignup) => {
    if (!s.group_id) return '—';
    const leader = report.groups.find((g) => g.id === s.group_id)?.leader_rsn;
    return `${leader ? `${leader}'s group` : 'Group'} · ${s.group_state}`;
  };
  const leaderOf = (s: ReportSignup) =>
    s.group_id ? (report.groups.find((g) => g.id === s.group_id)?.leader_rsn ?? null) : null;
  const needle = query.trim().toLowerCase();
  const shown = sortSignups(
    report.signups.filter(
      (s) => (!unpaidOnly || !s.can_pay) && (!needle || s.rsn.toLowerCase().includes(needle)),
    ),
    sort,
    leaderOf,
  );
  const toggleSort = (key: SortKey) =>
    setSort((cur) =>
      cur?.key === key && cur.dir === 'asc' ? { key, dir: 'desc' } : { key, dir: 'asc' },
    );
  const canPay = report.signups.filter((s) => s.can_pay).length;
  const payers = report.signups.filter((s) => s.can_pay).map((s) => s.rsn);
  const commands = payoutCommands(payers, report.cost, report.event.name);
  const leftOut = report.signups.length - payers.length;
  const cantPay = report.signups.filter((s) => !s.can_pay).map((s) => s.rsn);
  // can_pay is false for unknown ingots too, so say which it is.
  const whyNot = (s: ReportSignup) =>
    s.ingots === null ? 'No ingot data' : `Short by ${(report.cost - s.ingots).toLocaleString()}`;
  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
    } catch {
      setError('Could not copy; select the text and copy it by hand.');
    }
  };

  const removeBtn = (s: ReportSignup) => (
    <StaffButton
      variant="danger"
      size="sm"
      disabled={busy}
      aria-label={`Remove ${s.rsn}`}
      onClick={() =>
        run(
          `Remove ${s.rsn}'s sign-up?${s.group_state === 'leader' ? LEADER_REPLACEMENT : ''}`,
          () => staffRemoveSignup(s.discord_id),
        )
      }
    >
      Remove
    </StaffButton>
  );

  return (
    <div className="space-y-6">
      {error ? (
        <p role="alert" className="border border-[#f07178] px-3 py-2 text-sm text-[#f07178]">
          {error}
        </p>
      ) : null}

      <section className={`${staffSurface.panel} space-y-2 p-4`}>
        <h2 className={`${staffSurface.title} text-lg`}>Sign-ups for {report.event.name}</h2>
        <p className={staffSurface.prose}>
          {report.signups.length} signed up · {canPay} can pay ({report.cost.toLocaleString()}{' '}
          ingots) · {problems} problems · {pendingInvites} pending invites
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <StaffButton
            disabled={busy}
            onClick={() =>
              run(null, async () => {
                const { queued } = await staffQueueIngotSync();
                setNotice(
                  `Queued ${queued} players for the ingot refresh. Prod refreshes 10 a minute, so about ${Math.max(1, Math.ceil(queued / 10))} min. Staging has no refresh.`,
                );
              })
            }
          >
            Update ingots
          </StaffButton>
          {notice ? (
            <p role="status" className={staffSurface.prose}>
              {notice}
            </p>
          ) : null}
        </div>
      </section>

      <section className={`${staffSurface.panel} space-y-3 p-4`}>
        <h2 className={`${staffSurface.title} text-lg`}>Entry fee commands</h2>
        <p className={staffSurface.prose}>
          {`${payers.length} players who can pay, ${BATCH} per command.`}
          {leftOut > 0
            ? ` ${leftOut} can't cover the cost and ${leftOut === 1 ? 'is' : 'are'} left out.`
            : ''}
        </p>
        {commands.length === 0 ? <p className={staffSurface.prose}>Nobody to charge yet.</p> : null}
        {commands.map((c, i) => (
          <div key={i} className="space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={staffSurface.mono}>{`Command ${i + 1} of ${commands.length}`}</span>
              <StaffButton
                size="sm"
                aria-label={`Copy payout command ${i + 1}`}
                onClick={() => void copy(commands[i], `cmd${i}`)}
              >
                {copied === `cmd${i}` ? 'Copied' : 'Copy'}
              </StaffButton>
            </div>
            <textarea
              readOnly
              aria-label={`Payout command ${i + 1} of ${commands.length}`}
              value={c}
              rows={3}
              className={`${staffSurface.input} resize-y`}
              onFocus={(e) => e.currentTarget.select()}
            />
          </div>
        ))}
        {cantPay.length > 0 ? (
          <div className="space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={staffSurface.mono}>{`Can't pay (${cantPay.length})`}</span>
              <StaffButton
                size="sm"
                aria-label="Copy players who can't pay"
                onClick={() => void copy(cantPay.join(', '), 'cantpay')}
              >
                {copied === 'cantpay' ? 'Copied' : 'Copy'}
              </StaffButton>
            </div>
            <textarea
              readOnly
              aria-label="Players who can't pay"
              value={cantPay.join(', ')}
              rows={2}
              className={`${staffSurface.input} resize-y`}
              onFocus={(e) => e.currentTarget.select()}
            />
          </div>
        ) : null}
      </section>

      <section className={`${staffSurface.panel} space-y-3 p-4`}>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            aria-label="Search sign-ups"
            placeholder="Search by RSN"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className={`${staffSurface.input} min-h-[44px] w-full min-w-0 sm:w-64`}
          />
          <StaffButton
            variant={unpaidOnly ? 'primary' : 'secondary'}
            aria-pressed={unpaidOnly}
            onClick={() => setUnpaidOnly((v) => !v)}
          >{`Can't pay (${cantPay.length})`}</StaffButton>
          {/* Phones get the cards, which have no headers to click. */}
          <select
            aria-label="Sort sign-ups"
            value={sort ? `${sort.key}:${sort.dir}` : ''}
            onChange={(e) => {
              const [key, dir] = e.target.value.split(':');
              setSort(key ? { key: key as SortKey, dir: dir === 'desc' ? 'desc' : 'asc' } : null);
            }}
            className={`${staffSurface.input} min-h-[44px] w-full sm:hidden`}
          >
            <option value="">Sign-up order</option>
            {COLUMNS.filter(([, k]) => k).flatMap(([h, k]) => [
              <option key={`${k}:asc`} value={`${k}:asc`}>{`${h} ↑`}</option>,
              <option key={`${k}:desc`} value={`${k}:desc`}>{`${h} ↓`}</option>,
            ])}
          </select>
          {needle || unpaidOnly ? (
            <p
              className={staffSurface.prose}
            >{`${shown.length} of ${report.signups.length} shown`}</p>
          ) : null}
        </div>
        <table className="hidden w-full text-left text-sm sm:table">
          {/* No staff-section-code on thead/tr: its display:inline-flex pulls the header out of the columns. */}
          <thead>
            <tr>
              {COLUMNS.map(([h, key], i) => (
                <th
                  key={i}
                  aria-sort={
                    key && sort?.key === key
                      ? sort.dir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : undefined
                  }
                  className={`${staffSurface.mono} px-2 py-1 font-bold lowercase tracking-[0.08em]`}
                >
                  {key ? (
                    <button
                      type="button"
                      aria-label={`Sort by ${h.toLowerCase()}`}
                      onClick={() => toggleSort(key)}
                      className="inline-flex items-center gap-1 lowercase hover:text-[var(--if-osrs-yellow)]"
                    >
                      {h}
                      <span aria-hidden="true">
                        {sort?.key === key ? (sort.dir === 'asc' ? '▲' : '▼') : ''}
                      </span>
                    </button>
                  ) : (
                    h
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((s) => (
              <tr key={s.discord_id} className="border-t border-[var(--if-button-lo)]">
                <td className="px-2 py-1">{s.rsn}</td>
                <td className="px-2 py-1">{s.rank ?? '—'}</td>
                <td className="px-2 py-1">{s.joined_date ?? '—'}</td>
                <td className="px-2 py-1 tabular-nums">{s.ingots?.toLocaleString() ?? '—'}</td>
                <td className="px-2 py-1">
                  <Synced iso={s.ingots_synced_at} />
                </td>
                <td className="px-2 py-1">{s.can_pay ? 'Can pay ✓' : `✗ ${whyNot(s)}`}</td>
                <td className="px-2 py-1">
                  <Problem s={s} />
                </td>
                <td className="px-2 py-1">{groupOf(s)}</td>
                <td className="px-2 py-1">{removeBtn(s)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="space-y-3 sm:hidden">
          {shown.map((s) => (
            <li
              key={s.discord_id}
              className="space-y-1 border border-[var(--if-button-lo)] p-3 text-sm"
            >
              <p className="font-semibold">
                {s.rsn}{' '}
                <span className="font-normal text-[var(--if-text-muted)]">{s.rank ?? ''}</span>
              </p>
              <p>
                Ingots {s.ingots?.toLocaleString() ?? '—'} · <Synced iso={s.ingots_synced_at} />
              </p>
              <p>
                {s.can_pay ? 'Can pay ✓' : `Can pay ✗ ${whyNot(s)}`} <Problem s={s} />
              </p>
              <p>Group: {groupOf(s)}</p>
              {removeBtn(s)}
            </li>
          ))}
        </ul>
        {(needle || unpaidOnly) && shown.length === 0 ? (
          <p className={staffSurface.prose}>No sign-ups match.</p>
        ) : null}
      </section>

      <section className="space-y-3">
        <h2 className={`${staffSurface.title} text-lg`}>Groups</h2>
        {report.groups.length === 0 ? <p className={staffSurface.prose}>No groups yet.</p> : null}
        {report.groups.map((g) => {
          const name = g.leader_rsn ?? g.id;
          return (
            <div key={g.id} className={`${staffSurface.panel} space-y-2 p-4`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">{name}'s group</h3>
                <StaffButton
                  variant="danger"
                  size="sm"
                  disabled={busy}
                  aria-label={`Disband group of ${name}`}
                  onClick={() =>
                    run(`Disband the group of ${name}?`, () => staffDisbandGroup(g.id))
                  }
                >
                  Disband
                </StaffButton>
              </div>
              <ul className="space-y-1 text-sm">
                {g.members.map((m) => (
                  <li key={m.rsn} className="flex flex-wrap items-center gap-2">
                    <span>{m.rsn}</span>
                    <span
                      className={`${chip} ${PENDING.has(m.state) ? 'text-amber-300' : 'text-[var(--if-text-muted)]'}`}
                    >
                      {m.state.replace(/_/g, ' ')}
                    </span>
                    {m.state === 'leader' ? null : (
                      <StaffButton
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        aria-label={`Remove member ${m.rsn}`}
                        onClick={() =>
                          run(`Remove ${m.rsn} from this group?`, () =>
                            staffRemoveGroupMember(g.id, m.rsn),
                          )
                        }
                      >
                        Remove member
                      </StaffButton>
                    )}
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2">
                <RsnTypeahead
                  id={`add-${g.id}`}
                  ariaLabel={`Add signed-up player to group of ${name}`}
                  placeholder="Signed-up player RSN"
                  value={adds[g.id] ?? ''}
                  onChange={(v) => setAdds((a) => ({ ...a, [g.id]: v }))}
                  inputClassName={`${staffSurface.input} min-h-11`}
                  listClassName="border border-[rgba(255,178,92,0.14)] bg-[var(--if-chat)] text-sm"
                  optionClassName="hover:bg-[var(--if-button-lo)] focus:bg-[var(--if-button-lo)]"
                />
                <StaffButton
                  disabled={busy || !(adds[g.id] ?? '').trim()}
                  aria-label={`Add to group of ${name}`}
                  onClick={() =>
                    run(null, async () => {
                      await staffAddGroupMember(g.id, adds[g.id].trim());
                      setAdds((a) => ({ ...a, [g.id]: '' }));
                    })
                  }
                >
                  Add
                </StaffButton>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
