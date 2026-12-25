/**
 * One tile's pending and approved claims, newest first, shown in its task panel so teammates can see what's
 * been sent and by whom. A thumbnail opens the full screenshot over the page. Rejected claims aren't listed
 * (the tile just reopens). Used by DelveClaimDialog.
 */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { DelveSubmission } from '@/lib/delve';

const STATUS = {
  pending: { label: 'Waiting review', color: 'var(--if-osrs-cyan)' },
  approved: { label: 'Approved', color: 'var(--if-quest-done)' },
} as const;

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

/** Full-size screenshot over the page; a click anywhere or Escape closes it (not the tile panel under it). */
function ScreenshotViewer({ sub, onClose }: { sub: DelveSubmission; onClose: () => void }) {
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
