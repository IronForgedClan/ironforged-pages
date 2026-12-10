/**
 * Event list of the staff attendance page: one row per event/date group on the current page,
 * with newer/older paging. Selecting a row opens it in the detail panel beside it.
 */
import type { Dispatch, RefObject, SetStateAction } from 'react';
import { Loader2 } from 'lucide-react';
import { StaffButton } from '@/components/staff/StaffButton';
import { staffSurface } from '@/components/staff/staffTheme';
import { formatGroupDate, type EventGroup } from './attendanceTypes';

interface AttendanceEventListProps {
  loadingRecords: boolean;
  groupedEvents: EventGroup[];
  visibleGroupedEvents: EventGroup[];
  selectedGroup: EventGroup | null;
  setSelectedGroupKey: (key: string | null) => void;
  detailRef: RefObject<HTMLElement>;
  groupPage: number;
  setGroupPage: Dispatch<SetStateAction<number>>;
  totalGroupPages: number;
}

/** The left column: events for the current filter, newest first. */
export function AttendanceEventList({
  loadingRecords,
  groupedEvents,
  visibleGroupedEvents,
  selectedGroup,
  setSelectedGroupKey,
  detailRef,
  groupPage,
  setGroupPage,
  totalGroupPages,
}: AttendanceEventListProps) {
  return (
    <section aria-label="Events" className="staff-sheet p-1">
      {loadingRecords && groupedEvents.length === 0 ? (
        <p className={`flex items-center gap-2 p-3 ${staffSurface.prose}`}>
          <Loader2 className="h-4 w-4 animate-spin text-[#e8a060]" />
          Loading events…
        </p>
      ) : groupedEvents.length === 0 ? (
        <p className={`p-3 ${staffSurface.prose}`}>No events for this filter.</p>
      ) : (
        <ul>
          {visibleGroupedEvents.map((group) => {
            const on = selectedGroup?.key === group.key;
            return (
              <li
                key={group.key}
                className="border-t border-[rgba(255,178,92,0.08)] first:border-t-0"
              >
                <button
                  type="button"
                  aria-current={on ? 'true' : undefined}
                  onClick={() => {
                    setSelectedGroupKey(group.key);
                    // Stacked layout: the details sit below the list, so bring them into view.
                    if (window.matchMedia?.('(max-width: 1023px)').matches) {
                      requestAnimationFrame(() =>
                        detailRef.current?.scrollIntoView({
                          block: 'start',
                          behavior: 'smooth',
                        }),
                      );
                    }
                  }}
                  className={`if-hover-row grid w-full grid-cols-[minmax(0,1fr)_auto] gap-x-3 border-l-2 px-3 py-2.5 text-left ${
                    on
                      ? 'border-[var(--if-osrs-orange)] bg-[rgba(255,152,31,0.08)]'
                      : 'border-transparent hover:bg-[rgba(255,178,92,0.04)]'
                  }`}
                >
                  <span className="truncate font-semibold text-[var(--if-text)]">
                    {group.event}
                  </span>
                  <span className="staff-mono row-span-2 self-center text-[15px] text-[var(--if-osrs-orange)]">
                    {group.attendees.length}
                  </span>
                  <span className={`truncate ${staffSurface.mono}`}>
                    {formatGroupDate(group.date)}
                    {group.host ? ` · ${group.host}` : ''}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {totalGroupPages > 1 ? (
        <div className="flex items-center justify-between gap-2 border-t border-[rgba(255,178,92,0.08)] p-2">
          <StaffButton
            size="sm"
            variant="ghost"
            disabled={groupPage <= 1}
            onClick={() => setGroupPage((p) => Math.max(1, p - 1))}
          >
            ‹ Newer
          </StaffButton>
          <span className={staffSurface.mono}>
            {groupPage} of {totalGroupPages}
          </span>
          <StaffButton
            size="sm"
            variant="ghost"
            disabled={groupPage >= totalGroupPages}
            onClick={() => setGroupPage((p) => Math.min(totalGroupPages, p + 1))}
          >
            Older ›
          </StaffButton>
        </div>
      ) : null}
    </section>
  );
}
