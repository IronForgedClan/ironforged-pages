/**
 * Event-log import for the staff attendance Add drawer: review the parsed events, then
 * commit each one as a bulk attendance insert.
 */
import { useMemo, useState } from 'react';
import { StaffButton } from '@/components/staff/StaffButton';
import { staffSurface } from '@/components/staff/staffTheme';
import { API_URLS } from '@/lib/api-config';
import { jsonAuthHeaders } from '@/lib/apiClient';
import { parseEventsJson, type ParsedEvent } from '@/lib/eventImportParser';
import {
  AlertTriangle,
  Check,
  ClipboardList,
  Eraser,
  Loader2,
  Upload,
  Users,
  X,
} from 'lucide-react';

/** Per-event commit status shown in the review list. */
type ImportStatus = 'idle' | 'importing' | 'success' | 'error' | 'skipped';

/** A parsed event augmented with review + import state. */
interface ImportRow extends ParsedEvent {
  selected: boolean;
  status: ImportStatus;
  resultMessage: string;
  insertedCount: number;
}

/** Props for {@link EventImportPanel}. */
interface EventImportPanelProps {
  /** Whether the current user may commit imports (edit_cruddy / admin). */
  canImport: boolean;
  /** Invoked after an import batch completes so the parent can refresh data. */
  onImported?: () => void | Promise<void>;
}

/**
 * Returns today's date in YYYY-MM-DD form (local time).
 *
 * @returns Local ISO date string.
 */
function today(): string {
  return new Date().toISOString().split('T')[0];
}

/**
 * Bulk event import panel.
 *
 * Staff paste JSON exported by the Discord events-log plugin, review the parsed
 * events, tweak any missing fields, then selectively commit them to the
 * attendance record via the shared `POST /attendance/bulk` endpoint (one row per
 * attendee). Designed to be embedded inside the Attendance page.
 *
 * @param props - Import permission flag and post-import refresh callback.
 * @returns The bulk event import panel.
 */
export function EventImportPanel({ canImport, onImported }: EventImportPanelProps) {
  const [rawJson, setRawJson] = useState('');
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);
  const [hasParsed, setHasParsed] = useState(false);

  const selectedCount = useMemo(() => rows.filter((row) => row.selected).length, [rows]);
  const successCount = useMemo(() => rows.filter((row) => row.status === 'success').length, [rows]);

  /**
   * Parses the pasted JSON into reviewable rows.
   */
  function handleParse(): void {
    const result = parseEventsJson(rawJson);
    setParseErrors(result.errors);
    setHasParsed(true);
    setRows(
      result.events.map((event) => ({
        ...event,
        // Default the date to today when the source omitted one, so a valid
        // record can still be committed after a quick review.
        date: event.date || today(),
        selected: event.warnings.length === 0,
        status: 'idle' as ImportStatus,
        resultMessage: '',
        insertedCount: 0,
      })),
    );
  }

  /**
   * Updates a single field on one row.
   *
   * @param id - Row id.
   * @param patch - Partial row changes to apply.
   */
  function updateRow(id: string, patch: Partial<ImportRow>): void {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  /**
   * Toggles selection on every row.
   *
   * @param selected - Target selection state.
   */
  function setAllSelected(selected: boolean): void {
    setRows((current) => current.map((row) => ({ ...row, selected })));
  }

  /**
   * Clears the parsed review list (and pasted JSON) so the panel is ready for a fresh paste.
   */
  function handleClearParsed(): void {
    if (importing) return;
    setRows([]);
    setParseErrors([]);
    setHasParsed(false);
    setRawJson('');
  }

  /**
   * Commits a single event to the attendance record.
   *
   * @param row - The row to import.
   * @returns The commit outcome for that row.
   */
  async function importRow(row: ImportRow): Promise<Partial<ImportRow>> {
    if (!row.name.trim() || !row.date.trim() || row.attendees.length === 0) {
      return {
        status: 'skipped',
        resultMessage: 'Skipped — needs a name, a date, and at least one attendee.',
      };
    }

    const headers = jsonAuthHeaders();

    try {
      const response = await fetch(`${API_URLS.ATTENDANCE}/attendance/bulk`, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          names: row.attendees,
          event: row.name.trim(),
          date: row.date.trim(),
          host: row.host.trim() || undefined,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (response.ok) {
        const inserted = Number(payload?.inserted ?? row.attendees.length);
        return {
          status: 'success',
          insertedCount: inserted,
          resultMessage: `Added ${inserted} attendance ${inserted === 1 ? 'record' : 'records'}.`,
        };
      }
      return {
        status: 'error',
        resultMessage: String(payload?.error || `Import failed (${response.status}).`),
      };
    } catch (requestError) {
      const detail = requestError instanceof Error ? requestError.message : 'Network error';
      return { status: 'error', resultMessage: detail };
    }
  }

  /**
   * Imports every selected, not-yet-imported row sequentially.
   */
  async function handleImportSelected(): Promise<void> {
    if (!canImport || importing) return;
    const targets = rows.filter((row) => row.selected && row.status !== 'success');
    if (targets.length === 0) return;

    setImporting(true);
    try {
      for (const target of targets) {
        updateRow(target.id, { status: 'importing', resultMessage: '' });
        const outcome = await importRow(target);
        updateRow(target.id, outcome);
      }
      if (onImported) await onImported();
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="space-y-3">
      <p className={staffSurface.prose}>
        Paste the JSON exported by the Discord events-log plugin, review the parsed events, then
        pick which ones to add to the attendance record.
      </p>
      <textarea
        value={rawJson}
        onChange={(event) => setRawJson(event.target.value)}
        rows={6}
        spellCheck={false}
        className={`${staffSurface.input} min-h-[130px] font-mono text-xs`}
        placeholder='Paste event JSON here, e.g. [{ "name": "Corp", "date": "2026-07-01", "host": "Bo2", "attendees": ["Zezima", "Woox"] }]'
      />
      <div className="flex flex-wrap items-center gap-2">
        <StaffButton variant="primary" onClick={handleParse} disabled={!rawJson.trim()}>
          <ClipboardList className="h-4 w-4" />
          Parse Events
        </StaffButton>
        {rows.length > 0 && (
          <>
            <StaffButton variant="secondary" size="sm" onClick={() => setAllSelected(true)}>
              Select all
            </StaffButton>
            <StaffButton variant="secondary" size="sm" onClick={() => setAllSelected(false)}>
              Select none
            </StaffButton>
            <span className="text-sm text-[#b9a89a]">
              {selectedCount} of {rows.length} selected
            </span>
          </>
        )}
        {(rows.length > 0 || hasParsed || parseErrors.length > 0 || rawJson.trim()) && (
          <StaffButton variant="ghost" size="sm" onClick={handleClearParsed} disabled={importing}>
            <Eraser className="h-3.5 w-3.5" />
            Clear
          </StaffButton>
        )}
      </div>

      {parseErrors.length > 0 && (
        <div className="space-y-1 border border-[#f07178] bg-[#f07178]/10 p-3 text-sm text-[#f07178]">
          {parseErrors.map((err) => (
            <div key={err} className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{err}</span>
            </div>
          ))}
        </div>
      )}

      {hasParsed && rows.length === 0 && parseErrors.length === 0 && (
        <p className="text-sm text-[#b9a89a]">No events parsed from that payload.</p>
      )}

      {!canImport && rows.length > 0 && (
        <p className="text-xs text-[#e8a060]">
          You can review parsed events, but importing requires Events Team or `edit_cruddy`.
        </p>
      )}

      {rows.length > 0 && (
        <div className="space-y-2">
          {rows.map((row) => (
            <EventReviewCard key={row.id} row={row} onChange={updateRow} />
          ))}
        </div>
      )}

      {rows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#5c4037] pt-3">
          <span className="text-sm text-[#b9a89a]">
            {successCount > 0 && <span className="text-[#3dba7a]">{successCount} imported · </span>}
            {selectedCount} selected for import
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <StaffButton variant="secondary" onClick={handleClearParsed} disabled={importing}>
              <Eraser className="h-4 w-4" />
              Clear parsed
            </StaffButton>
            <StaffButton
              variant="primary"
              onClick={() => void handleImportSelected()}
              disabled={!canImport || importing || selectedCount === 0}
            >
              {importing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {importing ? 'Importing...' : `Import ${selectedCount} selected`}
            </StaffButton>
          </div>
        </div>
      )}
    </div>
  );
}

/** Props for {@link EventReviewCard}. */
interface EventReviewCardProps {
  row: ImportRow;
  onChange: (id: string, patch: Partial<ImportRow>) => void;
}

/**
 * Renders one parsed event with editable fields, attendee chips, and status.
 *
 * @param props - The row and change handler.
 * @returns A reviewable event card.
 */
function EventReviewCard({ row, onChange }: EventReviewCardProps) {
  const statusBorder =
    row.status === 'success'
      ? 'border-[#3dba7a]/70'
      : row.status === 'error'
        ? 'border-[#f07178]/60'
        : row.selected
          ? 'border-[#e8a060]/50'
          : 'border-[#3a2a22]';

  return (
    <div className={`border bg-[#0e0c0a] p-3 ${statusBorder}`}>
      <div className="space-y-3">
        <div className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={row.selected}
            onChange={(event) => onChange(row.id, { selected: event.target.checked })}
            className="mt-1 h-4 w-4 accent-[#e8a060]"
            aria-label="Select event for import"
          />
          <div className="grid flex-1 gap-2 sm:grid-cols-3">
            <label className="flex flex-col gap-1 sm:col-span-1">
              <span className="staff-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#7d6c60]">
                Event
              </span>
              <input
                value={row.name}
                onChange={(event) => onChange(row.id, { name: event.target.value })}
                className={`${staffSurface.input} py-1.5`}
                placeholder="Event name"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="staff-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#7d6c60]">
                Date
              </span>
              <input
                type="date"
                value={row.date}
                onChange={(event) => onChange(row.id, { date: event.target.value })}
                className={`${staffSurface.input} py-1.5`}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="staff-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#7d6c60]">
                Host
              </span>
              <input
                value={row.host}
                onChange={(event) => onChange(row.id, { host: event.target.value })}
                className={`${staffSurface.input} py-1.5`}
                placeholder="Host (optional)"
              />
            </label>
          </div>
        </div>

        <div className="flex items-center gap-2 text-sm text-[#b9a89a]">
          <Users className="h-4 w-4" />
          <span className="staff-stamp border-[#5c4037] text-[#e8a060]">
            {row.attendees.length}
          </span>
          <span>attendees</span>
        </div>
        {row.attendees.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {row.attendees.map((name) => (
              <span key={name} className="staff-stamp border-[#5c4037] text-[#b9a89a]">
                {name}
              </span>
            ))}
          </div>
        )}

        {row.warnings.length > 0 && (
          <div className="space-y-1 text-xs text-[#e8a060]">
            {row.warnings.map((warning) => (
              <div key={warning} className="flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>{warning}</span>
              </div>
            ))}
          </div>
        )}

        {row.status !== 'idle' && (
          <div
            className={`flex items-center gap-1.5 text-xs ${
              row.status === 'success'
                ? 'text-[#3dba7a]'
                : row.status === 'error'
                  ? 'text-[#f07178]'
                  : row.status === 'skipped'
                    ? 'text-[#7d6c60]'
                    : 'text-[#b9a89a]'
            }`}
          >
            {row.status === 'importing' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {row.status === 'success' && <Check className="h-3.5 w-3.5" />}
            {row.status === 'error' && <X className="h-3.5 w-3.5" />}
            <span>{row.status === 'importing' ? 'Importing...' : row.resultMessage}</span>
          </div>
        )}
      </div>
    </div>
  );
}
