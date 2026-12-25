/**
 * One tile's pending and approved claims, newest first, shown in its task panel so teammates can see what's
 * been sent and by whom. Rejected claims aren't listed (the tile just reopens). Used by DelveClaimDialog.
 */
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

export function DelveSubmissions({ submissions }: { submissions: DelveSubmission[] }) {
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
                  <a
                    href={s.image_url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Screenshot for ${s.title ?? 'this tile'}`}
                    className="shrink-0"
                  >
                    <img
                      src={s.image_url}
                      alt=""
                      loading="lazy"
                      className="h-14 w-14 border border-black object-cover"
                    />
                  </a>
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
    </section>
  );
}
