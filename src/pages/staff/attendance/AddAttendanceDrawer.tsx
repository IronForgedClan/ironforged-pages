/**
 * Add drawer of the staff attendance page (editors only): one player, a whole event, or an
 * import from a pasted event log. Portalled over the site chrome.
 */
import { createPortal } from 'react-dom';
import { Loader2 } from 'lucide-react';
import { StaffButton } from '@/components/staff/StaffButton';
import { staffSurface } from '@/components/staff/staffTheme';
import { EventImportPanel } from '@/pages/staff/EventImportPanel';
import { OVERLAY_LAYER, type AddDrawerTab } from './attendanceTypes';
import type { AddAttendanceForms } from './useAddAttendance';

interface AddAttendanceDrawerProps {
  drawerTab: AddDrawerTab;
  setDrawerTab: (tab: AddDrawerTab | null) => void;
  forms: AddAttendanceForms;
  actionBusy: string | null;
  refreshAttendanceData: () => Promise<void>;
}

/** Side drawer with the three ways to add attendance. */
export function AddAttendanceDrawer({
  drawerTab,
  setDrawerTab,
  forms,
  actionBusy,
  refreshAttendanceData,
}: AddAttendanceDrawerProps) {
  const {
    singleName,
    setSingleName,
    singleEvent,
    setSingleEvent,
    singleDate,
    setSingleDate,
    singleHost,
    setSingleHost,
    bulkEvent,
    setBulkEvent,
    bulkDate,
    setBulkDate,
    bulkHost,
    setBulkHost,
    bulkPlayers,
    setBulkPlayers,
    handleAddSingle,
    handleBulkAdd,
  } = forms;
  const busy = (key: string) => actionBusy === key;
  const spin = <Loader2 className="h-4 w-4 animate-spin" />;
  return createPortal(
    <div className="staff-ledger">
      <div style={OVERLAY_LAYER}>
        <div
          className="fixed inset-0 z-[70] flex justify-end bg-black/60"
          onClick={() => setDrawerTab(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Add attendance"
            className="staff-sheet ui-drawer-panel w-full max-w-md"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between gap-2 p-4 pb-2">
              <h2 className={`${staffSurface.title} text-xl`}>Add attendance</h2>
              <StaffButton size="sm" variant="ghost" onClick={() => setDrawerTab(null)}>
                Close
              </StaffButton>
            </div>
            <div className="flex shrink-0 gap-1 px-4" role="tablist">
              {(
                [
                  ['single', 'One player'],
                  ['bulk', 'Whole event'],
                  ['import', 'Import'],
                ] as const
              ).map(([key, label]) => (
                <StaffButton
                  key={key}
                  size="sm"
                  role="tab"
                  aria-selected={drawerTab === key}
                  variant={drawerTab === key ? 'primary' : 'secondary'}
                  className="flex-1"
                  onClick={() => setDrawerTab(key)}
                >
                  {label}
                </StaffButton>
              ))}
            </div>
            <div className="ui-modal-body space-y-3 p-4">
              {drawerTab === 'single' ? (
                <form onSubmit={(event) => void handleAddSingle(event)} className="space-y-2">
                  <input
                    value={singleName}
                    onChange={(event) => setSingleName(event.target.value)}
                    className={staffSurface.input}
                    placeholder="Player"
                    aria-label="Player"
                  />
                  <input
                    value={singleEvent}
                    onChange={(event) => setSingleEvent(event.target.value)}
                    className={staffSurface.input}
                    placeholder="Event"
                    aria-label="Event"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={singleDate}
                      onChange={(event) => setSingleDate(event.target.value)}
                      className={staffSurface.input}
                      aria-label="Date"
                    />
                    <input
                      value={singleHost}
                      onChange={(event) => setSingleHost(event.target.value)}
                      className={staffSurface.input}
                      placeholder="Host"
                      aria-label="Host"
                    />
                  </div>
                  <StaffButton type="submit" variant="primary" disabled={busy('add-single')}>
                    {busy('add-single') ? spin : 'Add record'}
                  </StaffButton>
                </form>
              ) : drawerTab === 'bulk' ? (
                <form onSubmit={(event) => void handleBulkAdd(event)} className="space-y-2">
                  <input
                    value={bulkEvent}
                    onChange={(event) => setBulkEvent(event.target.value)}
                    className={staffSurface.input}
                    placeholder="Event"
                    aria-label="Event"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={bulkDate}
                      onChange={(event) => setBulkDate(event.target.value)}
                      className={staffSurface.input}
                      aria-label="Date"
                    />
                    <input
                      value={bulkHost}
                      onChange={(event) => setBulkHost(event.target.value)}
                      className={staffSurface.input}
                      placeholder="Host"
                      aria-label="Host"
                    />
                  </div>
                  <textarea
                    value={bulkPlayers}
                    onChange={(event) => setBulkPlayers(event.target.value)}
                    className={`${staffSurface.input} min-h-[160px]`}
                    placeholder="Players, one per line or comma separated"
                    aria-label="Players"
                  />
                  <StaffButton type="submit" variant="primary" disabled={busy('add-bulk')}>
                    {busy('add-bulk') ? spin : 'Add event records'}
                  </StaffButton>
                </form>
              ) : (
                <EventImportPanel canImport onImported={() => void refreshAttendanceData()} />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
