/**
 * "Edit individual records" tool of the staff attendance page: the server-paginated records
 * table for the current filter, with per-row edit and delete for editors.
 */
import type { Dispatch, SetStateAction } from 'react';
import { Loader2, Pencil, Trash2 } from 'lucide-react';
import { StaffButton } from '@/components/staff/StaffButton';
import { staffSurface } from '@/components/staff/staffTheme';
import type { AttendanceRecord, RecordEditorState } from './attendanceTypes';

interface AttendanceRecordsToolProps {
  records: AttendanceRecord[];
  page: number;
  setPage: Dispatch<SetStateAction<number>>;
  totalPages: number;
  totalRecords: number;
  canEditAttendance: boolean;
  actionBusy: string | null;
  setEditingRecord: (record: RecordEditorState | null) => void;
  handleDeleteRecord: (recordId: number) => Promise<void>;
  onClose: () => void;
}

/** One page of raw attendance rows. */
export function AttendanceRecordsTool({
  records,
  page,
  setPage,
  totalPages,
  totalRecords,
  canEditAttendance,
  actionBusy,
  setEditingRecord,
  handleDeleteRecord,
  onClose,
}: AttendanceRecordsToolProps) {
  const busy = (key: string) => actionBusy === key;
  return (
    <section aria-label="Records" className="staff-sheet space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={`${staffSurface.title} text-xl`}>Records</h2>
        <div className="flex flex-wrap items-center gap-2">
          <span className={staffSurface.mono}>
            Page {page} / {totalPages} · {totalRecords.toLocaleString('en-US')} total
          </span>
          <StaffButton
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((prev) => Math.max(1, prev - 1))}
          >
            Prev
          </StaffButton>
          <StaffButton
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
          >
            Next
          </StaffButton>
          <StaffButton size="sm" variant="ghost" onClick={onClose}>
            Close
          </StaffButton>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="staff-table min-w-[36rem]">
          <thead>
            <tr>
              <th>Date</th>
              <th>Event</th>
              <th>Player</th>
              <th>Host</th>
              {canEditAttendance ? <th className="text-right">Actions</th> : null}
            </tr>
          </thead>
          <tbody>
            {records.map((record) => (
              <tr key={record.id}>
                <td>{record.date}</td>
                <td>
                  {record.event || <span className="text-[var(--if-text-muted)]">Unassigned</span>}
                </td>
                <td>{record.name}</td>
                <td>{record.host || <span className="text-[var(--if-text-muted)]">-</span>}</td>
                {canEditAttendance ? (
                  <td className="text-right">
                    <div className="inline-flex gap-1">
                      <StaffButton
                        size="sm"
                        className="h-9 w-9 px-0"
                        aria-label={`Edit record ${record.id}`}
                        onClick={() =>
                          setEditingRecord({
                            id: record.id,
                            name: record.name,
                            event: record.event || '',
                            date: record.date,
                            host: record.host || '',
                          })
                        }
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </StaffButton>
                      <StaffButton
                        size="sm"
                        variant="danger"
                        className="h-9 w-9 px-0"
                        aria-label={`Delete record ${record.id}`}
                        disabled={busy(`delete-${record.id}`)}
                        onClick={() => void handleDeleteRecord(record.id)}
                      >
                        {busy(`delete-${record.id}`) ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </StaffButton>
                    </div>
                  </td>
                ) : null}
              </tr>
            ))}
            {records.length === 0 ? (
              <tr>
                <td
                  colSpan={canEditAttendance ? 5 : 4}
                  className="px-3 py-6 text-center text-[var(--if-text-muted)]"
                >
                  No records on this page.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </section>
  );
}
