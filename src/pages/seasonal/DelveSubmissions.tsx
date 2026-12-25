/**
 * The team's pending and approved Delve claims under the board, newest first, so teammates can see what's
 * been sent and by whom. Rejected claims aren't listed (the tile just reopens). Used by DelveBoardPage.
 */
import { StonePanel } from '@/components/if/Stone';
import type { DelveSubmission } from '@/lib/delve';

const STATUS = {
  pending: { label: 'Waiting review', color: 'var(--if-osrs-orange)' },
  approved: { label: 'Approved', color: 'var(--if-quest-done)' },
} as const;

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

export function DelveSubmissions({
  submissions,
  className = '',
}: {
  submissions: DelveSubmission[];
  className?: string;
}) {
  return (
    <StonePanel as="section" aria-label="Team submissions" className={`p-3 sm:p-4 ${className}`}>
      <h2 className="if-title text-xl">Team submissions</h2>
      {submissions.length === 0 ? (
        <p className="mt-2" style={{ color: 'var(--if-text-muted)' }}>
          Nothing sent yet. Claims your team submits show here.
        </p>
      ) : (
        <ul className="mt-2 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {submissions.map((s) => {
            const status = STATUS[s.status];
            const title = s.title ?? 'Tile';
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
                    aria-label={`Screenshot for ${title}`}
                    className="shrink-0"
                  >
                    <img
                      src={s.image_url}
                      alt=""
                      loading="lazy"
                      className="h-16 w-16 border border-black object-cover"
                    />
                  </a>
                ) : null}
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <p className="break-words" style={{ fontFamily: 'var(--if-font-ui)' }}>
                    {title}
                    {s.pet ? (
                      <span className="ml-2 text-sm" style={{ color: 'var(--if-osrs-yellow)' }}>
                        Pet
                      </span>
                    ) : null}
                  </p>
                  <p className="text-sm" style={{ color: 'var(--if-text-muted)' }}>
                    {[s.row != null ? `Row ${s.row}` : null, s.rsn, when(s.submitted_at)]
                      .filter(Boolean)
                      .join(' · ')}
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
    </StonePanel>
  );
}
