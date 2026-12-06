/**
 * Filter bar of the staff attendance page: record filters, the totals line, the Add / Import
 * buttons and the More menu that opens the records and maintenance tools.
 */
import type { Dispatch, SetStateAction } from 'react';
import { ChevronDown, Plus } from 'lucide-react';
import { StaffButton } from '@/components/staff/StaffButton';
import { staffSurface } from '@/components/staff/staffTheme';
import type {
  AddDrawerTab,
  AttendanceStats,
  AttendanceTool,
  RecordFilters,
} from './attendanceTypes';

interface AttendanceToolbarProps {
  filterDraft: RecordFilters;
  setFilterDraft: Dispatch<SetStateAction<RecordFilters>>;
  applyFilters: () => void;
  clearFilters: () => void;
  stats: AttendanceStats | null;
  canEditAttendance: boolean;
  setDrawerTab: (tab: AddDrawerTab | null) => void;
  moreOpen: boolean;
  setMoreOpen: Dispatch<SetStateAction<boolean>>;
  setTool: (tool: AttendanceTool | null) => void;
}

const stat = (n: number | undefined) => (n === undefined ? '–' : n.toLocaleString('en-US'));

/** Filters, totals and every secondary action live in this one bar. */
export function AttendanceToolbar({
  filterDraft,
  setFilterDraft,
  applyFilters,
  clearFilters,
  stats,
  canEditAttendance,
  setDrawerTab,
  moreOpen,
  setMoreOpen,
  setTool,
}: AttendanceToolbarProps) {
  return (
    <div className="staff-sheet space-y-2 p-2">
      <form
        className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[repeat(3,minmax(0,1fr))_9.5rem_9.5rem_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          applyFilters();
        }}
      >
        <input
          value={filterDraft.name}
          onChange={(event) => setFilterDraft((prev) => ({ ...prev, name: event.target.value }))}
          className={staffSurface.input}
          placeholder="Player contains"
          aria-label="Player contains"
        />
        <input
          value={filterDraft.event}
          onChange={(event) => setFilterDraft((prev) => ({ ...prev, event: event.target.value }))}
          className={staffSurface.input}
          placeholder="Event (exact)"
          aria-label="Event exact name"
        />
        <input
          value={filterDraft.host}
          onChange={(event) => setFilterDraft((prev) => ({ ...prev, host: event.target.value }))}
          className={staffSurface.input}
          placeholder="Host (exact)"
          aria-label="Host exact name"
        />
        <input
          type="date"
          value={filterDraft.start}
          onChange={(event) => setFilterDraft((prev) => ({ ...prev, start: event.target.value }))}
          className={staffSurface.input}
          aria-label="Filter start date"
        />
        <input
          type="date"
          value={filterDraft.end}
          onChange={(event) => setFilterDraft((prev) => ({ ...prev, end: event.target.value }))}
          className={staffSurface.input}
          aria-label="Filter end date"
        />
        <div className="flex gap-2 sm:col-span-2 lg:col-span-1">
          <StaffButton type="submit" className="flex-1 lg:flex-none">
            Filter
          </StaffButton>
          <StaffButton variant="ghost" onClick={clearFilters} className="flex-1 lg:flex-none">
            Clear
          </StaffButton>
        </div>
      </form>
      <div className="flex flex-wrap items-center gap-2 px-1">
        <p className={`${staffSurface.mono} mr-auto`}>
          <span className="text-[var(--if-osrs-orange)]">{stat(stats?.total_records)}</span> records
          · <span className="text-[var(--if-osrs-orange)]">{stat(stats?.unique_players)}</span>{' '}
          players ·{' '}
          <span className="text-[var(--if-osrs-orange)]">{stat(stats?.unique_events)}</span> events
        </p>
        {canEditAttendance ? (
          <>
            <StaffButton
              variant="primary"
              size="sm"
              aria-label="Add attendance"
              onClick={() => setDrawerTab('single')}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden />
              Add
            </StaffButton>
            <StaffButton size="sm" onClick={() => setDrawerTab('import')}>
              Import
            </StaffButton>
          </>
        ) : null}
        <div className="relative">
          <StaffButton
            size="sm"
            variant="ghost"
            aria-haspopup="menu"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((open) => !open)}
          >
            More
            <ChevronDown className="h-3.5 w-3.5" aria-hidden />
          </StaffButton>
          {moreOpen ? (
            <>
              <button
                type="button"
                aria-label="Close menu"
                tabIndex={-1}
                className="fixed inset-0 z-10 cursor-default"
                onClick={() => setMoreOpen(false)}
              />
              <div role="menu" className="staff-sheet absolute right-0 top-11 z-20 w-64 p-1">
                {[
                  {
                    key: 'records' as const,
                    label: 'Edit individual records',
                    hint: 'Row edits on the current filter',
                  },
                  ...(canEditAttendance
                    ? [
                        {
                          key: 'maintenance' as const,
                          label: 'Renames & cleanup',
                          hint: 'Bulk rename, WOM name sync, duplicates',
                        },
                      ]
                    : []),
                ].map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    role="menuitem"
                    className="block min-h-11 w-full px-3 py-2 text-left text-sm text-[var(--if-text)] hover:bg-[var(--if-button)]"
                    onClick={() => {
                      setTool(item.key);
                      setMoreOpen(false);
                    }}
                  >
                    {item.label}
                    <span className="block text-xs text-[var(--if-text-muted)]">{item.hint}</span>
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
