/**
 * Edit-record modal of the staff attendance page (editors only), opened from the records tool.
 * Portalled over the site chrome.
 */
import type { Dispatch, SetStateAction } from 'react';
import { createPortal } from 'react-dom';
import { Loader2 } from 'lucide-react';
import { StaffButton } from '@/components/staff/StaffButton';
import { staffSurface } from '@/components/staff/staffTheme';
import { OVERLAY_LAYER, type RecordEditorState } from './attendanceTypes';

interface EditRecordModalProps {
  editingRecord: RecordEditorState;
  setEditingRecord: Dispatch<SetStateAction<RecordEditorState | null>>;
  actionBusy: string | null;
  handleSaveRecordEdit: () => Promise<void>;
}

/** Name, event, date and host fields for one attendance row. */
export function EditRecordModal({
  editingRecord,
  setEditingRecord,
  actionBusy,
  handleSaveRecordEdit,
}: EditRecordModalProps) {
  const busy = (key: string) => actionBusy === key;
  const spin = <Loader2 className="h-4 w-4 animate-spin" />;
  return createPortal(
    <div className="staff-ledger">
      <div style={OVERLAY_LAYER}>
        <div className="fixed inset-0 z-[70] flex items-end justify-center overflow-y-auto bg-black/70 p-4 sm:items-center">
          <div className="staff-sheet ui-modal-panel relative max-w-xl">
            <div className="shrink-0 border-b border-[#5c4037] p-4">
              <h3 className={`${staffSurface.title} text-lg`}>Edit attendance record</h3>
            </div>
            <div className="ui-modal-body grid gap-2 p-4 sm:grid-cols-2">
              <input
                value={editingRecord.name}
                onChange={(event) =>
                  setEditingRecord((prev) => (prev ? { ...prev, name: event.target.value } : prev))
                }
                className={staffSurface.input}
                placeholder="Player"
              />
              <input
                value={editingRecord.event}
                onChange={(event) =>
                  setEditingRecord((prev) => (prev ? { ...prev, event: event.target.value } : prev))
                }
                className={staffSurface.input}
                placeholder="Event"
              />
              <input
                type="date"
                value={editingRecord.date}
                onChange={(event) =>
                  setEditingRecord((prev) => (prev ? { ...prev, date: event.target.value } : prev))
                }
                className={staffSurface.input}
              />
              <input
                value={editingRecord.host}
                onChange={(event) =>
                  setEditingRecord((prev) => (prev ? { ...prev, host: event.target.value } : prev))
                }
                className={staffSurface.input}
                placeholder="Host"
              />
            </div>
            <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-[#5c4037] p-4 sm:flex-row sm:justify-end">
              <StaffButton onClick={() => setEditingRecord(null)}>Cancel</StaffButton>
              <StaffButton
                variant="primary"
                onClick={() => void handleSaveRecordEdit()}
                disabled={busy(`edit-${editingRecord.id}`)}
              >
                {busy(`edit-${editingRecord.id}`) ? spin : 'Save'}
              </StaffButton>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
