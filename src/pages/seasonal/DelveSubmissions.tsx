/**
 * One tile's claims in its task panel (DelveClaimDialog): pending and approved ones listed with who sent them,
 * rejected ones behind their own button and dialog with staff's reason. A thumbnail opens the full screenshot
 * over the page.
 */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { DelveSubmission } from '@/lib/delve';

const STATUS = {
  pending: { label: 'Waiting review', color: 'var(--if-osrs-cyan)' },
  approved: { label: 'Approved', color: 'var(--if-quest-done)' },
  rejected: { label: 'Rejected', color: 'var(--if-quest-none)' },
} as const;

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

/** Full-size screenshot over the page; a click anywhere or Escape closes it (not the tile panel under it). */
export function ScreenshotViewer({ sub, onClose }: { sub: DelveSubmission; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Capture phase, then stop: the tile panel's own Escape listener must not also fire.
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Screenshot from ${sub.rsn}`}
      className="if-theme fixed inset-0 z-[60] flex cursor-zoom-out flex-col items-center justify-center gap-3 p-4"
      style={{ background: 'rgba(0, 0, 0, 0.88)' }}
      onClick={onClose}
    >
      <button
        type="button"
        aria-label="Close screenshot"
        className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center border-2 border-black"
        style={{ background: 'var(--if-void)', color: 'var(--if-osrs-orange)' }}
        onClick={onClose}
      >
        <X className="h-5 w-5" />
      </button>
      <img
        src={sub.image_url ?? ''}
        alt=""
        className="max-h-[calc(100dvh-6rem)] max-w-full border-2 border-black object-contain"
      />
      <p className="text-sm" style={{ color: 'var(--if-text-muted)' }}>
        {`${sub.rsn} · ${when(sub.submitted_at)}`}
      </p>
    </div>,
    document.body,
  );
}

export function DelveSubmissions({ submissions }: { submissions: DelveSubmission[] }) {
  const [viewing, setViewing] = useState<DelveSubmission | null>(null);
  return (
    <section aria-label="Submissions for this tile" className="flex flex-col gap-2">
      <h3
        className="text-lg"
        style={{ fontFamily: 'var(--if-font-ui)', color: 'var(--if-osrs-orange)' }}
      >
        {submissions.length ? `Submitted (${submissions.length})` : 'Submitted'}
      </h3>
      {submissions.length === 0 ? (
        <p style={{ color: 'var(--if-text-muted)' }}>Nothing sent for this tile yet.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {submissions.map((s) => {
            const status = STATUS[s.status];
            return (
              <li
                key={s.id}
                className="flex min-w-0 gap-3 border-2 border-black p-2"
                style={{ background: 'var(--if-void)' }}
              >
                {s.image_url ? (
                  <button
                    type="button"
                    aria-label={`Screenshot for ${s.title ?? 'this tile'}`}
                    className="shrink-0 cursor-zoom-in"
                    onClick={() => setViewing(s)}
                  >
                    <img
                      src={s.image_url}
                      alt=""
                      loading="lazy"
                      className="h-14 w-14 border border-black object-cover"
                    />
                  </button>
                ) : null}
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <p className="break-words" style={{ fontFamily: 'var(--if-font-ui)' }}>
                    {s.rsn}
                    {s.pet ? (
                      <span className="ml-2 text-sm" style={{ color: 'var(--if-osrs-yellow)' }}>
                        Pet
                      </span>
                    ) : null}
                  </p>
                  <p className="text-sm" style={{ color: 'var(--if-text-muted)' }}>
                    {when(s.submitted_at)}
                  </p>
                  <p className="text-sm" style={{ color: status.color }}>
                    {status.label}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {viewing ? <ScreenshotViewer sub={viewing} onClose={() => setViewing(null)} /> : null}
    </section>
  );
}

/**
 * The tile's rejected claims, kept out of the main list: a quiet button in the tile panel that opens them in
 * their own dialog, each with staff's reason, so players learn what to fix without cluttering the panel.
 * Escape closes only this dialog.
 */
export function DelveRejections({ rejections }: { rejections: DelveSubmission[] }) {
  const [open, setOpen] = useState(false);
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

  if (!rejections.length) return null;
  return (
    <>
      <button
        type="button"
        className="flex min-h-11 items-center justify-between gap-2 border-2 border-black px-3 text-left"
        style={{ background: 'var(--if-void)' }}
        onClick={() => setOpen(true)}
      >
        <span style={{ fontFamily: 'var(--if-font-ui)', color: 'var(--if-quest-none)' }}>
          {`Rejected (${rejections.length})`}
        </span>
        <span className="text-sm" style={{ color: 'var(--if-text-muted)' }}>
          See why
        </span>
      </button>
      {open
        ? createPortal(
            <div className="if-theme fixed inset-0 z-[55] flex items-end justify-center sm:items-center sm:p-6">
              <div
                aria-hidden
                className="absolute inset-0"
                style={{ background: 'rgba(0, 0, 0, 0.6)' }}
                onClick={() => setOpen(false)}
              />
              <section
                role="dialog"
                aria-modal="true"
                aria-label="Rejected claims"
                className="if-panel relative flex max-h-[80dvh] w-full flex-col sm:max-w-[480px]"
                style={{
                  background: 'rgb(43, 36, 29)',
                  boxShadow:
                    'inset 2px 2px 0 var(--if-stone-hi), inset -2px -2px 0 var(--if-stone-lo), 0 16px 48px rgba(0,0,0,0.7)',
                }}
              >
                <header className="flex items-center gap-3 border-b-2 border-black p-4">
                  <div className="min-w-0 flex-1">
                    <h2 className="if-title text-xl leading-tight">Rejected claims</h2>
                    <p className="text-sm" style={{ color: 'var(--if-text-muted)' }}>
                      Fix what staff noted and send a new screenshot.
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Close rejected claims"
                    className="flex h-11 w-11 shrink-0 items-center justify-center border-2 border-black"
                    style={{ background: 'var(--if-void)', color: 'var(--if-osrs-orange)' }}
                    onClick={() => setOpen(false)}
                  >
                    <X className="h-5 w-5" />
                  </button>
                </header>
                <ul
                  className="flex min-h-0 flex-col gap-2 overflow-y-auto p-4"
                  style={{ fontFamily: 'var(--if-font-body)' }}
                >
                  {rejections.map((s) => (
                    <li
                      key={s.id}
                      className="flex min-w-0 gap-3 border-2 border-black p-2"
                      style={{ background: 'var(--if-void)' }}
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
                            className="h-14 w-14 border border-black object-cover"
                          />
                        </button>
                      ) : null}
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <p className="break-words" style={{ fontFamily: 'var(--if-font-ui)' }}>
                          {s.rsn}
                        </p>
                        <p className="text-sm" style={{ color: 'var(--if-text-muted)' }}>
                          {`Sent ${when(s.submitted_at)}${s.reviewed_at ? ` · rejected ${when(s.reviewed_at)}` : ''}`}
                        </p>
                        <p
                          className="border-l-2 pl-2"
                          style={{
                            borderColor: 'var(--if-quest-none)',
                            color: s.review_note ? 'var(--if-text)' : 'var(--if-text-dim)',
                          }}
                        >
                          {s.review_note || 'No reason given'}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            </div>,
            document.body,
          )
        : null}
      {viewing ? <ScreenshotViewer sub={viewing} onClose={() => setViewing(null)} /> : null}
    </>
  );
}
