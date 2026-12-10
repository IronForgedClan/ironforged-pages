/** Title, description and action row at the top of a staff page. */
import type { ReactNode } from 'react';
import { staffSurface } from './staffTheme';

interface StaffPageHeaderProps {
  title: string;
  description?: string;
  /** Ops path label, e.g. "Discord team"; a readable label, not a route key. */
  sectionCode?: string;
  icon?: ReactNode;
  actions?: ReactNode;
}

/**
 * Flush page header — path + title on the work surface, not a card.
 */
export function StaffPageHeader({
  title,
  description,
  sectionCode,
  icon,
  actions,
}: StaffPageHeaderProps) {
  return (
    <header className="shrink-0 border-b border-[#5c4037] pb-6 [.staff-infographic-fill_&]:pb-3">
      <div className="flex flex-wrap items-end justify-between gap-5 [.staff-infographic-fill_&]:gap-3">
        <div className="min-w-0 max-w-3xl">
          {sectionCode ? (
            <p className={`${staffSurface.sectionCode} mb-3 [.staff-infographic-fill_&]:mb-1.5`}>
              {sectionCode}
            </p>
          ) : null}
          <div className="flex items-start gap-3">
            {icon ? (
              <span className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center border border-[#5c4037] bg-[#0e0c0a] text-[#e8a060] [.staff-infographic-fill_&]:h-8 [.staff-infographic-fill_&]:w-8">
                {icon}
              </span>
            ) : null}
            <div className="min-w-0">
              <h1
                className={`${staffSurface.title} text-3xl leading-tight sm:text-4xl [.staff-infographic-fill_&]:text-2xl [.staff-infographic-fill_&]:sm:text-3xl`}
              >
                {title}
              </h1>
              {description ? (
                <p
                  className={`mt-2 max-w-2xl text-base ${staffSurface.prose} [.staff-infographic-fill_&]:mt-1 [.staff-infographic-fill_&]:hidden [.staff-infographic-fill_&]:sm:block [.staff-infographic-fill_&]:text-sm`}
                >
                  {description}
                </p>
              ) : null}
            </div>
          </div>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2 pb-1">{actions}</div> : null}
      </div>
    </header>
  );
}
