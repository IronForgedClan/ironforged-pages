/**
 * "Renames & cleanup" tool of the staff attendance page (editors only): rename an event or host
 * everywhere, remove duplicates in the current filter, and apply WOM name changes.
 */
import { Loader2 } from 'lucide-react';
import { StaffButton } from '@/components/staff/StaffButton';
import { staffSurface } from '@/components/staff/staffTheme';
import { nameSyncKey } from './attendanceTypes';
import type { AttendanceMaintenance } from './useAttendanceMaintenance';

interface AttendanceMaintenanceToolProps {
  maintenance: AttendanceMaintenance;
  actionBusy: string | null;
  handleRemoveDuplicates: () => Promise<void>;
  onClose: () => void;
}

/** Bulk rename, WOM name sync and duplicate cleanup. */
export function AttendanceMaintenanceTool({
  maintenance,
  actionBusy,
  handleRemoveDuplicates,
  onClose,
}: AttendanceMaintenanceToolProps) {
  const {
    oldEventName,
    setOldEventName,
    newEventName,
    setNewEventName,
    renameEventDate,
    setRenameEventDate,
    oldHostName,
    setOldHostName,
    newHostName,
    setNewHostName,
    nameSyncProposals,
    nameSyncSelected,
    setNameSyncSelected,
    nameSyncScan,
    handleRenameEvent,
    handleRenameHost,
    handleNameSyncScan,
    handleNameSyncApply,
  } = maintenance;
  const busy = (key: string) => actionBusy === key;
  const spin = <Loader2 className="h-4 w-4 animate-spin" />;
  return (
    <section aria-label="Renames and cleanup" className="staff-sheet space-y-4 p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className={`${staffSurface.title} text-xl`}>Renames &amp; cleanup</h2>
        <StaffButton size="sm" variant="ghost" onClick={onClose}>
          Close
        </StaffButton>
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-[var(--if-text)]">Rename event everywhere</h3>
          <input
            value={oldEventName}
            onChange={(event) => setOldEventName(event.target.value)}
            className={staffSurface.input}
            placeholder="Old event name"
          />
          <input
            value={newEventName}
            onChange={(event) => setNewEventName(event.target.value)}
            className={staffSurface.input}
            placeholder="New event name"
          />
          <input
            type="date"
            value={renameEventDate}
            onChange={(event) => setRenameEventDate(event.target.value)}
            className={staffSurface.input}
            aria-label="Only on this date (optional)"
          />
          <StaffButton disabled={busy('rename-event')} onClick={() => void handleRenameEvent()}>
            {busy('rename-event') ? spin : 'Rename event'}
          </StaffButton>
        </div>
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-[var(--if-text)]">Rename host everywhere</h3>
          <input
            value={oldHostName}
            onChange={(event) => setOldHostName(event.target.value)}
            className={staffSurface.input}
            placeholder="Old host name"
          />
          <input
            value={newHostName}
            onChange={(event) => setNewHostName(event.target.value)}
            className={staffSurface.input}
            placeholder="New host name"
          />
          <StaffButton disabled={busy('rename-host')} onClick={() => void handleRenameHost()}>
            {busy('rename-host') ? spin : 'Rename host'}
          </StaffButton>
        </div>
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-[var(--if-text)]">Duplicates</h3>
          <p className={`text-xs ${staffSurface.prose}`}>
            Deletes repeated player/event/date/host rows within the current filter.
          </p>
          <StaffButton
            variant="danger"
            disabled={busy('remove-duplicates')}
            onClick={() => void handleRemoveDuplicates()}
          >
            {busy('remove-duplicates') ? spin : 'Remove duplicates'}
          </StaffButton>
        </div>
      </div>
      <div className="space-y-2 border-t border-[rgba(255,178,92,0.08)] pt-4">
        <h3 className="text-sm font-semibold text-[var(--if-text)]">Wise Old Man name changes</h3>
        <p className={`text-xs ${staffSurface.prose}`}>
          Checks clan RSNs against approved WOM name history and renames matching players and hosts.
          A background job also applies these over time.
        </p>
        <div className="flex flex-wrap gap-2">
          <StaffButton
            disabled={busy('name-sync-scan') || busy('name-sync-apply')}
            onClick={() => void handleNameSyncScan()}
          >
            {busy('name-sync-scan') ? spin : 'Scan name changes'}
          </StaffButton>
          <StaffButton
            variant="primary"
            disabled={
              nameSyncProposals.length === 0 ||
              nameSyncSelected.size === 0 ||
              busy('name-sync-scan') ||
              busy('name-sync-apply')
            }
            onClick={() => void handleNameSyncApply()}
          >
            {busy('name-sync-apply') ? spin : `Apply selected (${nameSyncSelected.size})`}
          </StaffButton>
        </div>
        {nameSyncScan ? (
          <div className="space-y-2">
            <div
              className={`flex items-start justify-between gap-2 staff-mono text-[10px] font-bold uppercase tracking-[0.14em] ${
                nameSyncScan.error ? 'text-[#f07178]' : 'text-[#e8a060]'
              }`}
            >
              <span className="min-w-0 flex-1 break-words">
                {nameSyncScan.error
                  ? 'Scan failed'
                  : nameSyncScan.active
                    ? 'Scanning Wise Old Man name history…'
                    : 'Scan complete'}
              </span>
              <span className="shrink-0 tabular-nums">
                {nameSyncScan.error
                  ? '—'
                  : nameSyncScan.total > 0
                    ? `${Math.round(Math.min(100, (nameSyncScan.scanned / nameSyncScan.total) * 100))}%`
                    : nameSyncScan.active
                      ? '…'
                      : '100%'}
              </span>
            </div>
            <div
              className="h-2 overflow-hidden bg-black/30"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={
                nameSyncScan.error || nameSyncScan.total <= 0
                  ? 0
                  : Math.round(Math.min(100, (nameSyncScan.scanned / nameSyncScan.total) * 100))
              }
              aria-label="Name sync scan progress"
            >
              <div
                className={`h-full transition-all duration-300 ${nameSyncScan.error ? 'bg-[#f07178]' : 'bg-[#e24f12]'}`}
                style={{
                  width: `${
                    nameSyncScan.error
                      ? 100
                      : nameSyncScan.total > 0
                        ? Math.min(100, (nameSyncScan.scanned / nameSyncScan.total) * 100)
                        : nameSyncScan.active
                          ? 4
                          : 100
                  }%`,
                }}
              />
            </div>
            <p className={`text-xs ${nameSyncScan.error ? 'text-[#f07178]' : staffSurface.prose}`}>
              {nameSyncScan.error
                ? nameSyncScan.error
                : `${
                    nameSyncScan.total > 0
                      ? `${nameSyncScan.scanned.toLocaleString()} / ${nameSyncScan.total.toLocaleString()} RSNs`
                      : 'Waiting for roster…'
                  } · ${nameSyncScan.found.toLocaleString()} rename${nameSyncScan.found === 1 ? '' : 's'} found`}
            </p>
          </div>
        ) : null}
        {nameSyncProposals.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="staff-table">
              <thead>
                <tr>
                  <th className="w-10">
                    <input
                      type="checkbox"
                      checked={
                        nameSyncProposals.length > 0 &&
                        nameSyncSelected.size === nameSyncProposals.length
                      }
                      onChange={(event) =>
                        setNameSyncSelected(
                          event.target.checked
                            ? new Set(nameSyncProposals.map((proposal) => nameSyncKey(proposal)))
                            : new Set(),
                        )
                      }
                      aria-label="Select all renames"
                    />
                  </th>
                  <th>Old RSN</th>
                  <th>New RSN</th>
                  <th className="text-right">Name rows</th>
                  <th className="text-right">Host rows</th>
                </tr>
              </thead>
              <tbody>
                {nameSyncProposals.map((proposal) => {
                  const key = nameSyncKey(proposal);
                  return (
                    <tr key={key}>
                      <td>
                        <input
                          type="checkbox"
                          checked={nameSyncSelected.has(key)}
                          onChange={(event) =>
                            setNameSyncSelected((prev) => {
                              const next = new Set(prev);
                              if (event.target.checked) next.add(key);
                              else next.delete(key);
                              return next;
                            })
                          }
                          aria-label={`Select rename ${proposal.old_name} to ${proposal.new_name}`}
                        />
                      </td>
                      <td>{proposal.old_name}</td>
                      <td>{proposal.new_name}</td>
                      <td className="text-right">{proposal.name_rows}</td>
                      <td className="text-right">{proposal.host_rows}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
    </section>
  );
}
