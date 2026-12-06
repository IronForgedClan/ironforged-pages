/**
 * Shapes, page sizes and small formatters shared by the staff attendance page
 * (`StaffAttendancePage`) and its parts in this folder.
 */

/** Which add form the drawer shows; null when the drawer is closed. */
export type AddDrawerTab = 'single' | 'bulk' | 'import';
/** Secondary tool opened from the More menu. */
export type AttendanceTool = 'records' | 'maintenance';

/** A single attendance row as returned by the attendance API. */
export interface AttendanceRecord {
  id: number;
  name: string;
  event: string | null;
  date: string;
  host?: string | null;
}

/**
 * Attendance records collapsed into one event/date card. Records are grouped by
 * a derived {@link toGroupKey} so the UI can run event-level operations.
 */
export interface EventGroup {
  key: string;
  event: string;
  date: string;
  host: string;
  attendees: AttendanceRecord[];
}

/** Aggregate counters shown in the stats panel, sourced from the stats endpoint. */
export interface AttendanceStats {
  total_records: number;
  unique_players: number;
  unique_events: number;
}

/** Active filter values applied to records, metrics, and group queries. */
export interface RecordFilters {
  name: string;
  event: string;
  host: string;
  start: string;
  end: string;
}

/** In-flight edits for the record edit modal, kept separate from the source row. */
export interface RecordEditorState {
  id: number;
  name: string;
  event: string;
  date: string;
  host: string;
}

/** Proposed RSN rename from WOM name-history sync. */
export interface NameSyncProposal {
  old_name: string;
  new_name: string;
  name_rows: number;
  host_rows: number;
}

/** Progress of a WOM name-history scan; null before the first scan. */
export interface NameSyncScanState {
  scanned: number;
  total: number;
  found: number;
  active: boolean;
  error?: string | null;
}

/**
 * Overlays are portalled into a `.staff-ledger` wrapper for the staff fonts. That class pins its children to
 * `position: relative; z-index: 1`, so the inner wrapper restores a layer above the fixed site chrome.
 */
export const OVERLAY_LAYER = { position: 'relative', zIndex: 70 } as const;

/** Page size for the server-paginated records table. */
export const RECORDS_PAGE_SIZE = 150;
/** Page size for the client-paginated event group cards. */
export const EVENT_GROUPS_PAGE_SIZE = 10;

/** "Fri, Nov 13" from a yyyy-mm-dd date; anything else is shown as given. */
export function formatGroupDate(ymd: string): string {
  const ms = Date.parse(`${ymd}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd) || Number.isNaN(ms)) return ymd;
  return new Date(ms).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

/**
 * Returns today's date string in yyyy-mm-dd format.
 *
 * @returns Date string for date input defaults.
 */
export function getTodayString(): string {
  return new Date().toISOString().split('T')[0];
}

/**
 * Proposal key for checkbox selection (old → new).
 */
export function nameSyncKey(proposal: NameSyncProposal): string {
  return `${proposal.old_name.toLowerCase()}=>${proposal.new_name.toLowerCase()}`;
}
