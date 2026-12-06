/**
 * State and actions behind the "Renames & cleanup" tool on the staff attendance page: bulk event
 * and host renames, and the WOM name-history scan and apply. The page owns this state so the
 * tool keeps its inputs while closed.
 */
import { useState } from 'react';
import { nameSyncKey, type NameSyncProposal, type NameSyncScanState } from './attendanceTypes';

/** Page helpers the maintenance actions share with the rest of the attendance page. */
interface AttendanceMaintenanceOptions {
  canEditAttendance: boolean;
  attendanceRequest: (endpoint: string, init?: RequestInit) => Promise<Record<string, unknown>>;
  refreshAttendanceData: (options?: { includeMetrics?: boolean }) => Promise<void>;
  setActionBusy: (key: string | null) => void;
  setError: (message: string | null) => void;
  setSuccess: (message: string | null) => void;
}

/**
 * Rename and WOM name-sync state for the attendance maintenance tool.
 *
 * @returns Input values, their setters, and the four maintenance actions.
 */
export function useAttendanceMaintenance({
  canEditAttendance,
  attendanceRequest,
  refreshAttendanceData,
  setActionBusy,
  setError,
  setSuccess,
}: AttendanceMaintenanceOptions) {
  const [oldEventName, setOldEventName] = useState('');
  const [newEventName, setNewEventName] = useState('');
  const [renameEventDate, setRenameEventDate] = useState('');
  const [oldHostName, setOldHostName] = useState('');
  const [newHostName, setNewHostName] = useState('');
  const [nameSyncProposals, setNameSyncProposals] = useState<NameSyncProposal[]>([]);
  const [nameSyncSelected, setNameSyncSelected] = useState<Set<string>>(() => new Set());
  const [nameSyncScan, setNameSyncScan] = useState<NameSyncScanState | null>(null);

  /**
   * Renames an event with optional date scoping.
   */
  async function handleRenameEvent(): Promise<void> {
    if (!canEditAttendance) return;
    if (!oldEventName.trim() || !newEventName.trim() || !renameEventDate) {
      setError('Old event, new event, and date are required.');
      return;
    }
    setActionBusy('rename-event');
    setError(null);
    setSuccess(null);
    try {
      const payload = await attendanceRequest('/attendance/events/rename', {
        method: 'PUT',
        body: JSON.stringify({
          old_event: oldEventName.trim(),
          new_event: newEventName.trim(),
          date: renameEventDate,
        }),
      });
      setSuccess(
        `Renamed event across ${Number(payload.updated || 0)} records for ${renameEventDate}.`,
      );
      await refreshAttendanceData();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Failed to rename event.');
    } finally {
      setActionBusy(null);
    }
  }

  /**
   * Renames a host across every attendance row.
   */
  async function handleRenameHost(): Promise<void> {
    if (!canEditAttendance) return;
    if (!oldHostName.trim() || !newHostName.trim()) {
      setError('Old and new host names are required.');
      return;
    }
    setActionBusy('rename-host');
    setError(null);
    setSuccess(null);
    try {
      const payload = await attendanceRequest('/attendance/hosts/rename', {
        method: 'PUT',
        body: JSON.stringify({
          old_host: oldHostName.trim(),
          new_host: newHostName.trim(),
        }),
      });
      setSuccess(`Renamed host across ${Number(payload.updated || 0)} records.`);
      await refreshAttendanceData();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Failed to rename host.');
    } finally {
      setActionBusy(null);
    }
  }

  /**
   * Scans Iron Forged RSNs against WOM name history in paced batches.
   */
  async function handleNameSyncScan(): Promise<void> {
    if (!canEditAttendance) return;
    setActionBusy('name-sync-scan');
    setError(null);
    setSuccess(null);
    setNameSyncScan({ scanned: 0, total: 0, found: 0, active: true });
    setNameSyncProposals([]);
    setNameSyncSelected(new Set());

    try {
      const accumulated = new Map<string, NameSyncProposal>();
      let offset = 0;
      let done = false;
      let totalRsns = 0;
      let scannedTotal = 0;
      let errorCount = 0;

      while (!done) {
        const payload = await attendanceRequest('/attendance/name-sync/scan', {
          method: 'POST',
          body: JSON.stringify({ offset, limit: 25 }),
        });
        totalRsns = Number(payload.total_rsns) || totalRsns;
        scannedTotal += Number(payload.scanned) || 0;
        errorCount += Array.isArray(payload.errors) ? payload.errors.length : 0;
        const batch = (payload.proposals as NameSyncProposal[]) || [];
        for (const proposal of batch) {
          if (!proposal?.old_name || !proposal?.new_name) continue;
          accumulated.set(nameSyncKey(proposal), {
            old_name: proposal.old_name,
            new_name: proposal.new_name,
            name_rows: Number(proposal.name_rows) || 0,
            host_rows: Number(proposal.host_rows) || 0,
          });
        }
        done = Boolean(payload.done);
        offset = Number(payload.next_offset) || 0;
        const scanned = Math.min(scannedTotal, totalRsns || scannedTotal);
        setNameSyncScan({
          scanned,
          total: totalRsns,
          found: accumulated.size,
          active: true,
        });
      }

      const list = Array.from(accumulated.values()).sort((a, b) =>
        a.old_name.localeCompare(b.old_name),
      );
      setNameSyncProposals(list);
      setNameSyncSelected(new Set(list.map((proposal) => nameSyncKey(proposal))));
      if ((totalRsns || scannedTotal) === 0) {
        const emptyMsg =
          'No Iron Forged RSNs available to scan. Check that the IF member mirror is populated on this API env.';
        setNameSyncScan({
          scanned: 0,
          total: 0,
          found: 0,
          active: false,
          error: emptyMsg,
        });
        setError(emptyMsg);
        return;
      }

      setNameSyncScan({
        scanned: totalRsns || scannedTotal,
        total: totalRsns || scannedTotal,
        found: list.length,
        active: false,
        error: null,
      });
      setSuccess(
        list.length > 0
          ? `Scan complete — ${list.length} rename(s) found${errorCount ? ` (${errorCount} WOM lookup warning(s))` : ''}. Review and apply.`
          : `Scan complete — no attendance renames needed${errorCount ? ` (${errorCount} WOM lookup warning(s))` : ''}.`,
      );
    } catch (requestError) {
      const message =
        requestError instanceof Error ? requestError.message : 'Failed to scan WOM name changes.';
      setNameSyncScan((prev) => ({
        scanned: prev?.scanned || 0,
        total: prev?.total || 0,
        found: prev?.found || 0,
        active: false,
        error: message,
      }));
      setError(message);
    } finally {
      setActionBusy(null);
    }
  }

  /**
   * Applies selected WOM name-change proposals to attendance name + host.
   */
  async function handleNameSyncApply(): Promise<void> {
    if (!canEditAttendance) return;
    const selected = nameSyncProposals.filter((proposal) =>
      nameSyncSelected.has(nameSyncKey(proposal)),
    );
    if (selected.length === 0) {
      setError('Select at least one rename to apply.');
      return;
    }
    setActionBusy('name-sync-apply');
    setError(null);
    setSuccess(null);
    try {
      const payload = await attendanceRequest('/attendance/name-sync/apply', {
        method: 'POST',
        body: JSON.stringify({
          renames: selected.map((proposal) => ({
            old_name: proposal.old_name,
            new_name: proposal.new_name,
          })),
        }),
      });
      setSuccess(
        `Applied ${selected.length} rename(s): ${Number(payload.name_updated || 0)} name row(s), ${Number(payload.host_updated || 0)} host row(s). Cron also auto-applies in the background.`,
      );
      setNameSyncProposals([]);
      setNameSyncSelected(new Set());
      await refreshAttendanceData();
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'Failed to apply name renames.',
      );
    } finally {
      setActionBusy(null);
    }
  }

  return {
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
  };
}

/** Everything the maintenance tool panel reads from {@link useAttendanceMaintenance}. */
export type AttendanceMaintenance = ReturnType<typeof useAttendanceMaintenance>;
