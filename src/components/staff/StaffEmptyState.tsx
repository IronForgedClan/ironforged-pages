/** Empty, loading, no-results and coming-soon states for staff pages. */
import type { LucideIcon } from 'lucide-react';
import { Construction, Inbox, Loader2, SearchX } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StaffButton } from './StaffButton';
import { staffSurface } from './staffTheme';

type StaffEmptyVariant = 'not-built' | 'no-results' | 'no-data-yet' | 'loading';

const VARIANT: Record<StaffEmptyVariant, { icon: LucideIcon; stamp: string; title: string }> = {
  'not-built': {
    icon: Construction,
    stamp: 'not_impl',
    title: 'Channel offline',
  },
  'no-results': {
    icon: SearchX,
    stamp: 'no_match',
    title: 'No rows',
  },
  'no-data-yet': {
    icon: Inbox,
    stamp: 'empty',
    title: 'Queue empty',
  },
  loading: {
    icon: Loader2,
    stamp: 'sync',
    title: 'Polling…',
  },
};

interface StaffEmptyStateProps {
  variant: StaffEmptyVariant;
  title?: string;
  description?: string;
  backTo?: string | null;
  backLabel?: string;
}

/**
 * Ops empty-state panel for staff pages.
 */
export function StaffEmptyState({
  variant,
  title,
  description,
  backTo = '/staff',
  backLabel = 'Back to Staff',
}: StaffEmptyStateProps) {
  const meta = VARIANT[variant];
  const Icon = meta.icon;
  const spinning = variant === 'loading';

  return (
    <div className="staff-sheet px-8 py-14 text-center sm:px-12">
      <div className="mx-auto flex h-14 w-14 items-center justify-center border border-[#5c4037] bg-[#0e0c0a] text-[#e8a060]">
        <Icon className={`h-7 w-7 ${spinning ? 'animate-spin' : ''}`} aria-hidden />
      </div>
      <div className="mt-5">
        <span className="staff-stamp text-[#e8a060] border-[#e8a060]">{meta.stamp}</span>
      </div>
      <h2 className="staff-serif mt-5 text-2xl text-[#f3e8df] sm:text-3xl">
        {title || meta.title}
      </h2>
      {description ? (
        <p className={`mx-auto mt-3 max-w-md text-base ${staffSurface.prose}`}>{description}</p>
      ) : null}
      {variant !== 'loading' && backTo ? (
        <div className="mt-8">
          <StaffButton asChild variant="secondary" size="sm">
            <Link to={backTo}>{backLabel}</Link>
          </StaffButton>
        </div>
      ) : null}
    </div>
  );
}
