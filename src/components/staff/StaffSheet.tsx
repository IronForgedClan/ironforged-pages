/** Panel surface for staff pages and their modals and drawers. */
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { staffSurface } from './staffTheme';

interface StaffSheetProps {
  children: ReactNode;
  className?: string;
  /** Optional ops path / section label above the title. */
  code?: string;
  title?: string;
  description?: string;
  actions?: ReactNode;
  /** Remove default padding (for tables that need edge-to-edge). */
  flush?: boolean;
}

/**
 * Recessed console panel — hard edge, shared staff surface language.
 */
export function StaffSheet({
  children,
  className,
  code,
  title,
  description,
  actions,
  flush = false,
}: StaffSheetProps) {
  const hasHeader = Boolean(code || title || description || actions);

  return (
    <section
      className={cn(
        'relative',
        flush ? 'staff-sheet staff-sheet--flush' : 'staff-sheet',
        className,
      )}
    >
      {hasHeader ? (
        <div
          className={cn(
            'flex flex-wrap items-start justify-between gap-3 border-b border-[#5c4037]',
            flush ? 'px-4 py-4 sm:px-5' : 'px-4 pb-4 pt-4 sm:px-5 sm:pt-5',
          )}
        >
          <div className="min-w-0">
            {code ? <p className={`${staffSurface.sectionCode} mb-2`}>{code}</p> : null}
            {title ? (
              <h2 className={`${staffSurface.title} text-lg leading-tight sm:text-xl`}>{title}</h2>
            ) : null}
            {description ? (
              <p className={`mt-1 max-w-2xl ${staffSurface.prose}`}>{description}</p>
            ) : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
      <div className={flush ? undefined : 'p-4 sm:p-5'}>{children}</div>
    </section>
  );
}
