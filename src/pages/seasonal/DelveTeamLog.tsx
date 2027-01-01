/**
 * The team's claim log: a quiet scroll button in the board header that opens every recent claim (the API sends
 * the newest 200) in one dialog, filterable by status. Rows are edged in the quest-list colours the board already
 * uses for status, rejected ones carry staff's reason, and a row's tile name opens that tile's panel.
 */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, ScrollText, X } from 'lucide-react';
import type { DelveSubmission } from '@/lib/delve';
import { ScreenshotViewer } from './DelveSubmissions';

type Filter = 'all' | DelveSubmission['status'];

const FILTERS: { key: Filter; label: string; color: string }[] = [
  { key: 'all', label: 'All', color: 'var(--if-osrs-orange)' },
  { key: 'pending', label: 'Waiting', color: 'var(--if-osrs-cyan)' },
  { key: 'approved', label: 'Approved', color: 'var(--if-quest-done)' },
  { key: 'rejected', label: 'Rejected', color: 'var(--if-quest-none)' },
];
const colorOf = (s: DelveSubmission['status']) => FILTERS.find((f) => f.key === s)!.color;
const WORD = { pending: 'Waiting review', approved: 'Approved', rejected: 'Rejected' } as const;

const dayOf = (iso: string) => {
  const d = new Date(iso);
  const days = Math.round(
    (new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86_400_000,
  );
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
};
const timeOf = (iso: string) =>
  new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

export function DelveTeamLog({
  submissions,
  canOpen,
  onOpenTile,
}: {
  submissions: DelveSubmission[];
  /** Whether this claim's tile is on the board and visible, so its panel can open. */
  canOpen: (taskId: string) => boolean;
  onOpenTile: (taskId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [viewing, setViewing] = useState<DelveSubmission | null>(null);

  useEffect(() => {
    if (!open || viewing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      setOpen(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, viewing]);

  const count = (f: Filter) =>
    f === 'all' ? submissions.length : submissions.filter((s) => s.status === f).length;
  const waiting = count('pending');
  const shown = filter === 'all' ? submissions : submissions.filter((s) => s.status === filter);
  // Newest first already; split into days so a long list stays scannable.
  const days: { day: string; subs: DelveSubmission[] }[] = [];
  for (const s of shown) {
    const day = dayOf(s.submitted_at);
    const last = days[days.length - 1];
    if (last?.day === day) last.subs.push(s);
    else days.push({ day, subs: [s] });
  }

  return (
    <>
      <button
        type="button"
        aria-label={waiting ? `Team submissions, ${waiting} waiting review` : 'Team submissions'}
        title="Team submissions"
        className="relative flex h-11 w-11 shrink-0 items-center justify-center self-start border-2 border-black opacity-80 transition-opacity hover:opacity-100 focus-visible:opacity-100"
        style={{ background: 'var(--if-void)', color: 'var(--if-osrs-orange)' }}
        onClick={() => setOpen(true)}
      >
        <ScrollText className="h-5 w-5" />
        {waiting ? (
          <span
            aria-hidden
            className="absolute -right-1.5 -top-1.5 min-w-5 border border-black px-1 text-center text-xs leading-4"
            style={{
              background: 'var(--if-osrs-cyan)',
              color: '#000',
              fontFamily: 'var(--if-font-ui)',
            }}
          >
            {waiting}
          </span>
        ) : null}
      </button>
      {open
        ? createPortal(
            <div className="if-theme fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
              <div
                aria-hidden
                className="absolute inset-0"
                style={{ background: 'rgba(0, 0, 0, 0.6)' }}
                onClick={() => setOpen(false)}
              />
              <section
                role="dialog"
                aria-modal="true"
                aria-label="Team submissions"
                className="if-panel relative flex max-h-[85dvh] w-full flex-col sm:max-w-[560px]"
                style={{
                  background: 'rgb(43, 36, 29)',
                  boxShadow:
                    'inset 2px 2px 0 var(--if-stone-hi), inset -2px -2px 0 var(--if-stone-lo), 0 16px 48px rgba(0,0,0,0.7)',
                }}
              >
                <header className="flex flex-col gap-3 border-b-2 border-black p-4">
                  <div className="flex items-center gap-3">
                    <ScrollText
                      aria-hidden
                      className="h-6 w-6 shrink-0"
                      style={{ color: 'var(--if-osrs-orange)' }}
                    />
                    <div className="min-w-0 flex-1">
                      <h2 className="if-title text-xl leading-tight">Team submissions</h2>
                      <p className="text-sm" style={{ color: 'var(--if-text-muted)' }}>
                        Every claim your team sent, newest first.
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Close team submissions"
                      className="flex h-11 w-11 shrink-0 items-center justify-center border-2 border-black"
                      style={{ background: 'var(--if-void)', color: 'var(--if-osrs-orange)' }}
                      onClick={() => setOpen(false)}
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {FILTERS.map((f) => {
                      const on = filter === f.key;
                      return (
                        <button
                          key={f.key}
                          type="button"
                          aria-pressed={on}
                          className="flex min-h-11 flex-col items-center justify-center border-2 border-black px-1 leading-tight"
                          style={{
                            background: on ? 'var(--if-void)' : 'transparent',
                            boxShadow: on ? `inset 0 -3px 0 ${f.color}` : undefined,
                            fontFamily: 'var(--if-font-ui)',
                          }}
                          onClick={() => setFilter(f.key)}
                        >
                          <span style={{ color: on ? f.color : 'var(--if-text-muted)' }}>
                            {f.label}
                          </span>{' '}
                          <span className="text-sm" style={{ color: 'var(--if-text-dim)' }}>
                            {count(f.key)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </header>
                <div
                  className="flex min-h-0 flex-col gap-4 overflow-y-auto p-4"
                  style={{ fontFamily: 'var(--if-font-body)' }}
                >
                  {days.length === 0 ? (
                    <p className="py-6 text-center" style={{ color: 'var(--if-text-muted)' }}>
                      {submissions.length === 0
                        ? 'Nothing sent yet. Open a tile to send your first screenshot.'
                        : `No ${FILTERS.find((f) => f.key === filter)!.label.toLowerCase()} claims.`}
                    </p>
                  ) : (
                    days.map(({ day, subs }) => (
                      <section key={day} aria-label={day} className="flex flex-col gap-2">
                        <h3 className="text-sm" style={{ color: 'var(--if-text-dim)' }}>
                          {day}
                        </h3>
                        <ul className="flex flex-col gap-2">
                          {subs.map((s) => (
                            <li
                              key={s.id}
                              data-status={s.status}
                              className="flex min-w-0 gap-3 border-2 border-black p-2"
                              style={{
                                background: 'var(--if-void)',
                                borderLeft: `4px solid ${colorOf(s.status)}`,
                              }}
                            >
                              {s.image_url ? (
                                <button
                                  type="button"
                                  aria-label={`Screenshot for ${s.title ?? 'this tile'}`}
                                  className="shrink-0 cursor-zoom-in self-start"
                                  onClick={() => setViewing(s)}
                                >
                                  <img
                                    src={s.image_url}
                                    alt=""
                                    loading="lazy"
                                    className="h-12 w-12 border border-black object-cover"
                                  />
                                </button>
                              ) : null}
                              {canOpen(s.task_id) ? (
                                <button
                                  type="button"
                                  aria-label={`Open tile ${s.title ?? ''}`}
                                  className="group flex min-w-0 flex-1 items-center gap-2 text-left"
                                  onClick={() => {
                                    setOpen(false);
                                    onOpenTile(s.task_id);
                                  }}
                                >
                                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                                    <span className="flex items-start justify-between gap-2">
                                      <span
                                        className="min-w-0 break-words"
                                        style={{ fontFamily: 'var(--if-font-ui)' }}
                                      >
                                        {s.title}
                                      </span>
                                      <span
                                        className="shrink-0 text-sm"
                                        style={{ color: colorOf(s.status) }}
                                      >
                                        {WORD[s.status]}
                                      </span>
                                    </span>
                                    {s.part || s.pet ? (
                                      <span
                                        className="block text-sm"
                                        style={{ color: 'var(--if-osrs-yellow)' }}
                                      >
                                        {s.pet ? 'Pet claim' : s.part}
                                      </span>
                                    ) : null}
                                    <span
                                      className="block text-sm"
                                      style={{ color: 'var(--if-text-muted)' }}
                                    >
                                      {`${s.rsn}, ${timeOf(s.submitted_at)}`}
                                    </span>
                                    {s.status === 'rejected' ? (
                                      <span
                                        className="block mt-1 border-l-2 pl-2 text-sm"
                                        style={{
                                          borderColor: 'var(--if-quest-none)',
                                          color: s.review_note
                                            ? 'var(--if-text)'
                                            : 'var(--if-text-dim)',
                                        }}
                                      >
                                        {s.review_note || 'No reason given'}
                                      </span>
                                    ) : null}
                                  </span>
                                  <ChevronRight
                                    aria-hidden
                                    className="h-4 w-4 shrink-0 opacity-50 transition-opacity group-hover:opacity-100"
                                    style={{ color: 'var(--if-osrs-orange)' }}
                                  />
                                </button>
                              ) : (
                                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                                  <span className="flex items-start justify-between gap-2">
                                    <span
                                      className="min-w-0 break-words"
                                      style={{ fontFamily: 'var(--if-font-ui)' }}
                                    >
                                      {s.title}
                                    </span>
                                    <span
                                      className="shrink-0 text-sm"
                                      style={{ color: colorOf(s.status) }}
                                    >
                                      {WORD[s.status]}
                                    </span>
                                  </span>
                                  {s.part || s.pet ? (
                                    <span
                                      className="block text-sm"
                                      style={{ color: 'var(--if-osrs-yellow)' }}
                                    >
                                      {s.pet ? 'Pet claim' : s.part}
                                    </span>
                                  ) : null}
                                  <span
                                    className="block text-sm"
                                    style={{ color: 'var(--if-text-muted)' }}
                                  >
                                    {`${s.rsn}, ${timeOf(s.submitted_at)}`}
                                  </span>
                                  {s.status === 'rejected' ? (
                                    <span
                                      className="block mt-1 border-l-2 pl-2 text-sm"
                                      style={{
                                        borderColor: 'var(--if-quest-none)',
                                        color: s.review_note
                                          ? 'var(--if-text)'
                                          : 'var(--if-text-dim)',
                                      }}
                                    >
                                      {s.review_note || 'No reason given'}
                                    </span>
                                  ) : null}
                                </div>
                              )}
                            </li>
                          ))}
                        </ul>
                      </section>
                    ))
                  )}
                </div>
              </section>
            </div>,
            document.body,
          )
        : null}
      {viewing ? <ScreenshotViewer sub={viewing} onClose={() => setViewing(null)} /> : null}
    </>
  );
}
