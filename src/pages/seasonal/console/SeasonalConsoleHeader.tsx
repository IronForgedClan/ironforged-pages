/** Seasonal console header: the event at a glance, shown above every section. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { staffSurface } from '@/components/staff/staffTheme';
import type { SeasonalConsoleValue } from './SeasonalConsoleContext';
import { eventPhase, readiness } from './seasonalConsoleData';
import { useSeasonalSections } from './SeasonalConsoleRail';

const PHASE_LABEL = { none: '', not_started: 'Not started', live: 'Live', ended: 'Ended' } as const;
const PHASE_TONE = {
  none: '',
  not_started: 'border-[var(--if-edge)] text-[var(--if-text-muted)]',
  live: 'border-[#3dba7a] text-[#3dba7a]',
  ended: 'border-[var(--if-edge)] text-[var(--if-text-dim)]',
} as const;
const BOARD_COPY = { none: 'no boards yet', current: 'up to date', stale: 'out of date' } as const;

const fmt = (iso: string) => {
  const t = Date.parse(iso);
  return Number.isFinite(t)
    ? new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
    : '—';
};

export function SeasonalConsoleHeader({ value }: { value: SeasonalConsoleValue }) {
  const [openList, setOpenList] = useState(false);
  const { event } = value;
  const phase = eventPhase(event);
  const isDelve = event?.event_type === 'delve';
  const ready = readiness({
    event,
    teams: value.teams,
    tasks: value.tasks,
    rows: value.rows,
    cols: value.cols,
    board: value.board,
    visibility: value.visibility,
  });
  const okCount = ready.filter((r) => r.ok).length;
  // Only staff who can open Event get a link to change visibility.
  const canEditEvent = useSeasonalSections().some((i) => i.to === '/staff/seasonal/config');
  const membersText = `Members: ${value.visibility === 'member' ? 'visible' : value.visibility === 'admiral' ? 'hidden' : '—'}`;

  if (value.eventState === 'loading') {
    return (
      <header className="staff-sheet p-4" aria-busy="true">
        <p className={staffSurface.mono}>Loading event…</p>
      </header>
    );
  }
  if (!event) {
    const failed = value.eventState === 'error';
    return (
      <header className="staff-sheet p-4">
        <h1 className={`${staffSurface.title} text-2xl`}>
          {failed ? 'Event unknown' : 'No seasonal event'}
        </h1>
        <p className={staffSurface.mono}>
          {failed ? "The event couldn't be loaded. Try again shortly." : 'Create one in Event.'}
        </p>
      </header>
    );
  }

  return (
    <header className="staff-sheet flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className={`${staffSurface.title} min-w-0 truncate text-2xl`}>
            {event.name || event.id}
          </h1>
          <span className={`staff-mono border px-1.5 text-xs uppercase ${PHASE_TONE[phase]}`}>
            {PHASE_LABEL[phase]}
          </span>
        </div>
        <p className={staffSurface.mono}>{`${fmt(event.starts_at)} → ${fmt(event.ends_at)}`}</p>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        {canEditEvent ? (
          <Link
            to="/staff/seasonal/config"
            className="min-h-11 content-center text-[var(--if-text)] hover:underline"
          >
            {membersText}
          </Link>
        ) : (
          <span className="text-[var(--if-text)]">{membersText}</span>
        )}
        {isDelve ? (
          <span
            className={value.board?.kind === 'stale' ? 'text-amber-400' : 'text-[var(--if-text)]'}
          >
            {`Board: ${value.board ? BOARD_COPY[value.board.kind] : '—'}`}
          </span>
        ) : null}
        {isDelve && value.pending !== null ? (
          <Link
            to="/staff/seasonal/drop-inbox"
            className={`min-h-11 content-center hover:underline ${value.pending ? 'text-amber-400' : 'text-[var(--if-text)]'}`}
          >
            {`${value.pending} pending`}
          </Link>
        ) : null}

        <div
          className="relative"
          onBlur={(e) =>
            !e.currentTarget.contains(e.relatedTarget as Node | null) && setOpenList(false)
          }
        >
          <button
            type="button"
            aria-expanded={openList}
            aria-label={`Ready ${okCount} of ${ready.length}`}
            onClick={() => setOpenList((o) => !o)}
            onKeyDown={(e) => e.key === 'Escape' && setOpenList(false)}
            className={`flex min-h-11 items-center gap-2 px-1 ${staffSurface.focusRing}`}
          >
            <span className="staff-mono text-xs uppercase text-[var(--if-text-muted)]">Ready</span>
            <span className="flex gap-1" aria-hidden>
              {ready.map((r) => (
                <span
                  key={r.key}
                  className={`h-2.5 w-2.5 rounded-full ${r.ok ? 'bg-[#3dba7a]' : r.ok === false ? 'bg-amber-400' : 'bg-[var(--if-edge)]'}`}
                />
              ))}
            </span>
          </button>
          {openList ? (
            // On phones the button can sit near the left edge, so the list opens rightwards there.
            <ul className="staff-sheet absolute left-0 top-12 z-20 w-64 max-w-[calc(100vw-2rem)] space-y-1 p-3 text-sm sm:left-auto sm:right-0">
              {ready.map((r) => {
                const word = r.ok ? 'done' : r.ok === false ? 'not yet' : 'unknown';
                return (
                  <li
                    key={r.key}
                    data-ok={String(r.ok)}
                    aria-label={`${r.label}: ${word}`}
                    className={
                      r.ok
                        ? 'text-[#3dba7a]'
                        : r.ok === false
                          ? 'text-amber-400'
                          : 'text-[var(--if-text-dim)]'
                    }
                  >
                    <span aria-hidden className="staff-mono mr-2">
                      {r.ok ? '✓' : r.ok === false ? '✗' : '?'}
                    </span>
                    {r.label}
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      </div>
    </header>
  );
}
