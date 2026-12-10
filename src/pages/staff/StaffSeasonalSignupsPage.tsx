/**
 * Seasonal console, Sign-ups section: the readiness fact first (how many can pay), stat tiles that
 * filter the list, staff actions beside them, then the sign-up table and the parties.
 * The table collapses to cards below 640px. Staff can remove a sign-up, edit party membership or disband one.
 * Route /staff/seasonal/signups; admiral+ or the seasonal team (staff.seasonal.config).
 */
import { useCallback, useEffect, useState } from 'react';
import { IngotIcon } from '@/components/IngotIcon';
import { StaffButton } from '@/components/staff/StaffButton';
import { staffSurface } from '@/components/staff/staffTheme';
import { downloadCsv } from '@/lib/downloadCsv';
import {
  type ReportSignup,
  type SignupReport,
  fetchSignupReport,
  staffQueueIngotSync,
  staffRemoveSignup,
  payoutCommands,
  PAYOUT_BATCH as BATCH,
} from '@/lib/seasonalSignups';
import { buildSignupsCsv, signupsCsvFilename } from './seasonal-signups/signupCsv';
import { GroupsSection } from './seasonal-signups/GroupsSection';
import { PayPill, ProblemPill, Synced } from './seasonal-signups/SignupPills';
import {
  COLUMNS,
  PENDING,
  type Filter,
  type Sort,
  type SortKey,
  makeFilterTest,
  partyReadiness,
  sortSignups,
} from './seasonal-signups/signupModel';

const msg = (e: unknown) => (e instanceof Error ? e.message : 'Request failed');
const LEADER_REPLACEMENT =
  ' Their group passes to the next member who accepted, or disbands if nobody has.';

/** A stat tile that is also a button: shows a count and applies a filter (or jumps) on click. */
function Tile({
  label,
  value,
  note,
  tone,
  onClick,
}: {
  label: string;
  value: number;
  note?: string;
  tone: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`staff-sheet flex min-h-[64px] flex-col items-start justify-center px-3 py-2 text-left hover:bg-[var(--if-button-lo)] ${staffSurface.focusRing}`}
    >
      <span className={staffSurface.mono}>{label}</span>{' '}
      <span className={`text-2xl font-bold tabular-nums ${tone}`}>{value}</span>{' '}
      {note ? <span className={staffSurface.mono}>{note}</span> : null}
    </button>
  );
}

/** Ingot amount with the icon, or a dash when the balance was never synced. */
function Ingots({ value }: { value: number | null }) {
  return value === null ? (
    <>—</>
  ) : (
    <>
      <IngotIcon size={16} /> {value.toLocaleString()}
    </>
  );
}

export default function StaffSeasonalSignupsPage() {
  const [report, setReport] = useState<SignupReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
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

  const matches = makeFilterTest(report);
  const count = (f: Filter) => report.signups.filter((s) => matches(s, f)).length;
  const total = report.signups.length;
  const canPay = total - count('cantpay');
  const parties = partyReadiness(report);
  const pendingInvites = report.groups.reduce(
    (n, g) => n + g.members.filter((m) => PENDING.has(m.state)).length,
    0,
  );
  const leaderOf = (s: ReportSignup) =>
    s.group_id ? (report.groups.find((g) => g.id === s.group_id)?.leader_rsn ?? null) : null;
  const groupOf = (s: ReportSignup) => {
    if (!s.group_id) return '—';
    const leader = leaderOf(s);
    return `${leader ? `${leader}'s group` : 'Group'} · ${s.group_state}`;
  };
  const needle = query.trim().toLowerCase();
  const shown = sortSignups(
    report.signups.filter(
      (s) => matches(s, filter) && (!needle || s.rsn.toLowerCase().includes(needle)),
    ),
    sort,
    leaderOf,
  );
  const toggleSort = (key: SortKey) =>
    setSort((cur) =>
      cur?.key === key && cur.dir === 'asc' ? { key, dir: 'desc' } : { key, dir: 'asc' },
    );
  const payers = report.signups.filter((s) => s.can_pay).map((s) => s.rsn);
  const commands = payoutCommands(payers, report.cost, report.event.name);
  const leftOut = total - payers.length;
  const cantPay = report.signups.filter((s) => !s.can_pay).map((s) => s.rsn);
  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
    } catch {
      setError('Could not copy; select the text and copy it by hand.');
    }
  };
  const chips: Array<[Filter, string]> = [
    ['all', 'All'],
    ['cantpay', "Can't pay"],
    ['problems', 'Problems'],
    ['solo', 'Not in a party'],
    ['pending', 'Pending invites'],
  ];

  const removeBtn = (s: ReportSignup) => (
    <StaffButton
      variant="danger"
      size="sm"
      className="min-h-[44px]"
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

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <section className="min-w-0 space-y-4">
          <div className={`${staffSurface.panel} space-y-3 p-4`}>
            <h2 className={`${staffSurface.title} text-lg`}>Sign-ups for {report.event.name}</h2>
            <p className="text-5xl font-bold leading-tight text-[var(--if-osrs-white)]">
              {`${canPay} of ${total} can pay`}
            </p>
            <div className="h-3 w-full bg-[var(--if-button-lo)]" aria-hidden="true">
              <div
                className="h-full bg-[#3dba7a]"
                style={{ width: `${total ? (canPay / total) * 100 : 0}%` }}
              />
            </div>
            <p className={staffSurface.prose}>
              Entry cost {report.cost.toLocaleString()} <IngotIcon /> each
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Tile
              label="Parties"
              value={parties.total}
              note={`${parties.ready} ready`}
              tone={parties.total > 0 && parties.ready === parties.total ? 'text-[#3dba7a]' : ''}
              onClick={() => document.getElementById('groups')?.scrollIntoView?.()}
            />
            <Tile
              label="Pending invites"
              value={pendingInvites}
              tone={pendingInvites ? 'text-amber-300' : ''}
              onClick={() => setFilter('pending')}
            />
            <Tile
              label="Problems"
              value={count('problems')}
              tone={count('problems') ? 'text-[#f07178]' : ''}
              onClick={() => setFilter('problems')}
            />
            <Tile
              label="Can't pay"
              value={count('cantpay')}
              tone={count('cantpay') ? 'text-amber-300' : ''}
              onClick={() => setFilter('cantpay')}
            />
          </div>
        </section>

        <aside className={`${staffSurface.panel} min-w-0 space-y-3 p-4`}>
          <h2 className={`${staffSurface.title} text-lg`}>Actions</h2>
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
          <StaffButton
            variant="secondary"
            className="min-h-[44px]"
            onClick={() =>
              downloadCsv(signupsCsvFilename(report.event.name), buildSignupsCsv(report))
            }
          >
            Export CSV
          </StaffButton>
          {notice ? (
            <p role="status" className={staffSurface.prose}>
              {notice}
            </p>
          ) : null}
          <h3 className="font-semibold">Entry fee commands</h3>
          <p className={staffSurface.prose}>
            {`${payers.length} players who can pay, ${BATCH} per command.`}
            {leftOut > 0
              ? ` ${leftOut} can't cover the cost and ${leftOut === 1 ? 'is' : 'are'} left out.`
              : ''}
          </p>
          {commands.length === 0 ? (
            <p className={staffSurface.prose}>Nobody to charge yet.</p>
          ) : null}
          {commands.map((c, i) => (
            <div key={i} className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={staffSurface.mono}
                >{`Command ${i + 1} of ${commands.length}`}</span>
                <StaffButton
                  size="sm"
                  className="min-h-[44px]"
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
                  className="min-h-[44px]"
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
        </aside>
      </div>

      <section className={`${staffSurface.panel} space-y-3 p-4`}>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            aria-label="Search sign-ups"
            placeholder="Search by RSN"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className={`${staffSurface.input} min-h-[44px] w-full min-w-0 sm:w-64`}
          />
          {chips.map(([f, label]) => (
            <StaffButton
              key={f}
              className="min-h-[44px]"
              variant={filter === f ? 'primary' : 'secondary'}
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
            >{`${label} (${count(f)})`}</StaffButton>
          ))}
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
          {needle || filter !== 'all' ? (
            <p className={staffSurface.prose}>{`${shown.length} of ${total} shown`}</p>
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
                      className="inline-flex min-h-[44px] items-center gap-1 lowercase hover:text-[var(--if-osrs-yellow)]"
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
                <td className="px-2 py-1 font-semibold">{s.rsn}</td>
                <td className="px-2 py-1">{s.rank ?? '—'}</td>
                <td className="px-2 py-1">{s.joined_date ?? '—'}</td>
                <td className="px-2 py-1 tabular-nums">
                  <Ingots value={s.ingots} />
                </td>
                <td className="px-2 py-1">
                  <Synced iso={s.ingots_synced_at} />
                </td>
                <td className="px-2 py-1">
                  <PayPill s={s} cost={report.cost} />
                </td>
                <td className="px-2 py-1">
                  <ProblemPill s={s} />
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
              className="space-y-2 border border-[var(--if-button-lo)] p-3 text-sm"
            >
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{s.rsn}</span>
                <PayPill s={s} cost={report.cost} />
                <ProblemPill s={s} />
              </p>
              <p className="text-[var(--if-text-muted)]">
                {s.rank ?? 'No rank'} · <Ingots value={s.ingots} /> ·{' '}
                <Synced iso={s.ingots_synced_at} />
              </p>
              <p className="text-[var(--if-text-muted)]">Group: {groupOf(s)}</p>
              {removeBtn(s)}
            </li>
          ))}
        </ul>
        {(needle || filter !== 'all') && shown.length === 0 ? (
          <p className={staffSurface.prose}>No sign-ups match.</p>
        ) : null}
      </section>

      <GroupsSection groups={report.groups} busy={busy} run={run} />
    </div>
  );
}
