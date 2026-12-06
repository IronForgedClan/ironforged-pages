/**
 * Staff attendance page, `/staff/events/attendance` (staff route `staff.events.attendance`).
 * Viewers browse records grouped into event/date cards; editors (edit_cruddy or events team)
 * also add, rename, delete and clean up. Parts live in `./attendance/`.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useSiteAccess } from '@/hooks/useSiteAccess';
import {
  buildIngotsPayoutCommand,
  collectDuplicateAttendanceRecords,
  countDuplicateAttendanceRecords,
  splitPlayerListInput,
  toGroupKey,
} from '@/lib/attendanceUtils';
import { StaffButton } from '@/components/staff/StaffButton';
import { StaffSheet } from '@/components/staff/StaffSheet';
import { staffSurface } from '@/components/staff/staffTheme';
import { Check, Copy, Loader2, Pencil, X } from 'lucide-react';
import { AddAttendanceDrawer } from './attendance/AddAttendanceDrawer';
import { AttendanceEventList } from './attendance/AttendanceEventList';
import { AttendanceMaintenanceTool } from './attendance/AttendanceMaintenanceTool';
import { AttendanceRecordsTool } from './attendance/AttendanceRecordsTool';
import { AttendanceToolbar } from './attendance/AttendanceToolbar';
import { EditRecordModal } from './attendance/EditRecordModal';
import {
  EVENT_GROUPS_PAGE_SIZE,
  formatGroupDate,
  RECORDS_PAGE_SIZE,
  type AddDrawerTab,
  type AttendanceRecord,
  type AttendanceTool,
  type EventGroup,
  type RecordEditorState,
  type RecordFilters,
} from './attendance/attendanceTypes';
import { useAddAttendance } from './attendance/useAddAttendance';
import { useAttendanceData } from './attendance/useAttendanceData';
import { useAttendanceMaintenance } from './attendance/useAttendanceMaintenance';

/**
 * Staff attendance operations with scalable event tooling.
 *
 * @returns Attendance CRUD, batch, and group-management surface.
 */
export function StaffAttendancePage() {
  const { isAdmin, hasPermission } = useAuth();
  const { canAccessRoute } = useSiteAccess();
  const canViewAttendance =
    isAdmin ||
    hasPermission('view_cruddy') ||
    hasPermission('edit_cruddy') ||
    hasPermission('is_events_team_member') ||
    canAccessRoute('staff.events.attendance');
  // Mutating controls stay hidden unless the user can open Attendance and holds an edit grant.
  const canEditAttendance =
    canAccessRoute('staff.events.attendance') &&
    (hasPermission('edit_cruddy') || hasPermission('is_events_team_member'));

  const [page, setPage] = useState(1);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [filterDraft, setFilterDraft] = useState<RecordFilters>({
    name: '',
    event: '',
    host: '',
    start: '',
    end: '',
  });
  const [filters, setFilters] = useState<RecordFilters>({
    name: '',
    event: '',
    host: '',
    start: '',
    end: '',
  });

  const [selectedGroupKey, setSelectedGroupKey] = useState<string | null>(null);
  const [selectedGroupEventNameInput, setSelectedGroupEventNameInput] = useState('');
  const [groupHostInput, setGroupHostInput] = useState('');
  const [groupPlayersInput, setGroupPlayersInput] = useState('');
  const [groupPage, setGroupPage] = useState(1);
  const [drawerTab, setDrawerTab] = useState<AddDrawerTab | null>(null);
  const [tool, setTool] = useState<AttendanceTool | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const detailRef = useRef<HTMLElement>(null);
  const [copiedPayoutGroupKey, setCopiedPayoutGroupKey] = useState<string | null>(null);

  const [editingRecord, setEditingRecord] = useState<RecordEditorState | null>(null);

  const {
    records,
    groupRecords,
    totalRecords,
    loadingRecords,
    stats,
    attendanceRequest,
    isBulkUnsupportedError,
    deleteRecordsByIds,
    refreshAttendanceData,
  } = useAttendanceData({ canViewAttendance, filters, page, setError });
  const actionHelpers = {
    canEditAttendance,
    attendanceRequest,
    refreshAttendanceData,
    setActionBusy,
    setError,
    setSuccess,
  };
  const addForms = useAddAttendance(actionHelpers);
  const maintenance = useAttendanceMaintenance(actionHelpers);

  /**
   * Counts duplicate records for one event/date group.
   *
   * @param group - Event group card data.
   * @returns Number of duplicate rows in the group.
   */
  const getGroupDuplicateCount = useCallback((group: EventGroup): number => {
    return countDuplicateAttendanceRecords(group.attendees);
  }, []);

  /**
   * Builds ingots payout command for a grouped event card.
   *
   * @param group - Grouped event record data.
   * @returns Slash command string with unique players and event name.
   */
  const getIngotsPayoutCommand = useCallback((group: EventGroup): string => {
    return buildIngotsPayoutCommand(
      group.event,
      group.attendees.map((attendee) => attendee.name),
    );
  }, []);

  /**
   * Collapses the broad group dataset into event/date cards, newest first.
   *
   * A record with no event name is bucketed as "Unassigned Event" so it still
   * surfaces, and the first non-empty host seen for a group wins.
   */
  const groupedEvents = useMemo<EventGroup[]>(() => {
    const groups = new Map<string, EventGroup>();
    for (const record of groupRecords) {
      const eventName = record.event || 'Unassigned Event';
      const key = toGroupKey(eventName, record.date);
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          event: eventName,
          date: record.date,
          host: record.host || '',
          attendees: [],
        });
      }
      const group = groups.get(key);
      if (!group) continue;
      if (!group.host && record.host) {
        group.host = record.host;
      }
      group.attendees.push(record);
    }
    return Array.from(groups.values()).sort((left, right) => right.date.localeCompare(left.date));
  }, [groupRecords]);

  /** Resolves the currently selected group key back to its live group data. */
  const selectedGroup = useMemo(() => {
    if (!selectedGroupKey) return null;
    return groupedEvents.find((group) => group.key === selectedGroupKey) || null;
  }, [groupedEvents, selectedGroupKey]);

  /** Total pages of event group cards at the client-side page size. */
  const totalGroupPages = Math.max(1, Math.ceil(groupedEvents.length / EVENT_GROUPS_PAGE_SIZE));
  /** Slice of grouped events shown for the current group page. */
  const visibleGroupedEvents = useMemo<EventGroup[]>(() => {
    const startIndex = (groupPage - 1) * EVENT_GROUPS_PAGE_SIZE;
    return groupedEvents.slice(startIndex, startIndex + EVENT_GROUPS_PAGE_SIZE);
  }, [groupPage, groupedEvents]);

  /** Reset to the first group page whenever the active filters change. */
  useEffect(() => {
    setGroupPage(1);
  }, [filters.end, filters.event, filters.host, filters.name, filters.start]);

  /** Clamp the group page if the group count shrinks below the current page. */
  useEffect(() => {
    if (groupPage > totalGroupPages) {
      setGroupPage(totalGroupPages);
    }
  }, [groupPage, totalGroupPages]);

  /** The details panel is never empty: fall back to the newest event on the current page. */
  useEffect(() => {
    if (selectedGroup || visibleGroupedEvents.length === 0) return;
    setSelectedGroupKey(visibleGroupedEvents[0].key);
  }, [selectedGroup, visibleGroupedEvents]);

  /** A different event starts with its edit fields closed and empty. */
  useEffect(() => {
    setEditOpen(false);
    setGroupHostInput('');
    setGroupPlayersInput('');
  }, [selectedGroupKey]);

  /** Escape closes the add drawer and the More menu. */
  useEffect(() => {
    if (!drawerTab && !moreOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setDrawerTab(null);
      setMoreOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerTab, moreOpen]);

  /** Keep the rename input in sync with whichever group is selected. */
  useEffect(() => {
    if (!selectedGroup) {
      setSelectedGroupEventNameInput('');
      return;
    }
    setSelectedGroupEventNameInput(selectedGroup.event);
  }, [selectedGroup]);

  /** Total pages for the server-paginated records table. */
  const totalPages = Math.max(1, Math.ceil(totalRecords / RECORDS_PAGE_SIZE));

  /**
   * Applies filter inputs and resets pagination.
   */
  function applyFilters(): void {
    setFilters({ ...filterDraft });
    setPage(1);
  }

  /**
   * Clears filters and resets records query.
   */
  function clearFilters(): void {
    const reset: RecordFilters = { name: '', event: '', host: '', start: '', end: '' };
    setFilterDraft(reset);
    setFilters(reset);
    setPage(1);
  }

  /**
   * Updates one existing attendance record.
   */
  async function handleSaveRecordEdit(): Promise<void> {
    if (!canEditAttendance || !editingRecord) return;
    setActionBusy(`edit-${editingRecord.id}`);
    setError(null);
    setSuccess(null);
    try {
      await attendanceRequest(`/attendance/records/${editingRecord.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: editingRecord.name.trim(),
          event: editingRecord.event.trim() || undefined,
          date: editingRecord.date,
          host: editingRecord.host.trim() || undefined,
        }),
      });
      setEditingRecord(null);
      setSuccess('Record updated.');
      await refreshAttendanceData();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Failed to update record.');
    } finally {
      setActionBusy(null);
    }
  }

  /**
   * Deletes one attendance record by id.
   *
   * @param recordId - Target record id.
   */
  async function handleDeleteRecord(recordId: number): Promise<void> {
    if (!canEditAttendance) return;
    if (!window.confirm('Delete this attendance record?')) return;
    setActionBusy(`delete-${recordId}`);
    setError(null);
    setSuccess(null);
    try {
      await attendanceRequest(`/attendance/records/${recordId}`, { method: 'DELETE' });
      setSuccess('Record deleted.');
      await refreshAttendanceData();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Failed to delete record.');
    } finally {
      setActionBusy(null);
    }
  }

  /**
   * Renames the selected event/date group to a new event name.
   */
  async function handleRenameSelectedGroupEvent(): Promise<void> {
    if (!canEditAttendance || !selectedGroup) return;
    if (!selectedGroupEventNameInput.trim()) {
      setError('New event name is required.');
      return;
    }
    if (selectedGroupEventNameInput.trim() === selectedGroup.event) {
      setError('New event name must be different.');
      return;
    }
    setActionBusy('rename-selected-group-event');
    setError(null);
    setSuccess(null);
    try {
      const payload = await attendanceRequest('/attendance/events/rename', {
        method: 'PUT',
        body: JSON.stringify({
          old_event: selectedGroup.event,
          new_event: selectedGroupEventNameInput.trim(),
          date: selectedGroup.date,
        }),
      });
      const nextGroupKey = toGroupKey(selectedGroupEventNameInput.trim(), selectedGroup.date);
      setSelectedGroupKey(nextGroupKey);
      setSuccess(`Renamed selected event across ${Number(payload.updated || 0)} records.`);
      await refreshAttendanceData();
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'Failed to rename selected event.',
      );
    } finally {
      setActionBusy(null);
    }
  }

  /**
   * Sets host value for selected event/date group.
   */
  async function handleSetGroupHost(): Promise<void> {
    if (!canEditAttendance || !selectedGroup) return;
    if (!groupHostInput.trim()) {
      setError('Host name is required.');
      return;
    }
    setActionBusy('set-group-host');
    setError(null);
    setSuccess(null);
    try {
      await attendanceRequest('/attendance/events/host', {
        method: 'PUT',
        body: JSON.stringify({
          event: selectedGroup.event,
          date: selectedGroup.date,
          host: groupHostInput.trim(),
        }),
      });
      setSuccess('Group host updated.');
      setGroupHostInput('');
      await refreshAttendanceData({ includeMetrics: false });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Failed to set group host.');
    } finally {
      setActionBusy(null);
    }
  }

  /**
   * Adds many players into currently selected event/date group.
   */
  async function handleAddPlayersToGroup(): Promise<void> {
    if (!canEditAttendance || !selectedGroup) return;
    const names = splitPlayerListInput(groupPlayersInput);
    if (names.length === 0) {
      setError('Provide at least one player for group add.');
      return;
    }
    setActionBusy('group-add-players');
    setError(null);
    setSuccess(null);
    try {
      const payload = await attendanceRequest('/attendance/bulk', {
        method: 'POST',
        body: JSON.stringify({
          names,
          event: selectedGroup.event,
          date: selectedGroup.date,
          host: selectedGroup.host || undefined,
        }),
      });
      setSuccess(`Added ${Number(payload.inserted || names.length)} players to selected event.`);
      setGroupPlayersInput('');
      await refreshAttendanceData();
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'Failed to add players to event.',
      );
    } finally {
      setActionBusy(null);
    }
  }

  /**
   * Deletes all records for the selected event/date group.
   */
  async function handleDeleteSelectedGroup(): Promise<void> {
    if (!canEditAttendance || !selectedGroup) return;
    if (!window.confirm('Delete all attendance records for this event/date?')) return;
    setActionBusy('delete-group');
    setError(null);
    setSuccess(null);
    try {
      let deleted = 0;
      try {
        const payload = await attendanceRequest('/attendance/records/batch', {
          method: 'DELETE',
          body: JSON.stringify({
            event: selectedGroup.event,
            date: selectedGroup.date,
          }),
        });
        deleted = Number(payload.deleted || 0);
      } catch (requestError) {
        if (!isBulkUnsupportedError(requestError)) {
          throw requestError;
        }
        // Older attendance-api deployments may not support scoped batch delete yet.
        const params = new URLSearchParams();
        params.set('event', selectedGroup.event);
        params.set('start', selectedGroup.date);
        params.set('end', selectedGroup.date);
        params.set('page', '1');
        params.set('limit', '10000');
        const payload = await attendanceRequest(`/attendance/records?${params.toString()}`);
        const targetRecords = (payload.results as AttendanceRecord[]) || [];
        deleted = await deleteRecordsByIds(targetRecords.map((record) => record.id));
      }
      setSelectedGroupKey(null);
      setSuccess(`Deleted ${deleted} records for ${selectedGroup.event}.`);
      await refreshAttendanceData();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Failed to delete selected event group.',
      );
    } finally {
      setActionBusy(null);
    }
  }

  /**
   * Removes duplicate records within a specific event/date group card.
   * Duplicates are rows with same player/event/date/host (case-insensitive),
   * keeping the oldest record id and deleting newer duplicates.
   *
   * @param group - Target event group from the list.
   */
  async function handleRemoveDuplicatesForGroup(group: EventGroup): Promise<void> {
    if (!canEditAttendance) return;
    if (!window.confirm(`Remove duplicate attendance rows for "${group.event}" on ${group.date}?`))
      return;

    const busyKey = `remove-duplicates-group-${group.key}`;
    setActionBusy(busyKey);
    setError(null);
    setSuccess(null);

    try {
      const duplicates = collectDuplicateAttendanceRecords(group.attendees);

      if (duplicates.length === 0) {
        setSuccess(`No duplicates found for "${group.event}" (${group.date}).`);
        return;
      }

      const deleted = await deleteRecordsByIds(duplicates.map((duplicate) => duplicate.id));

      setSuccess(
        `Removed ${deleted} duplicate record${deleted !== 1 ? 's' : ''} for "${group.event}" (${group.date}).`,
      );
      await refreshAttendanceData();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Failed to remove duplicates for selected event.',
      );
    } finally {
      setActionBusy(null);
    }
  }

  /**
   * Copies ingots payout command for one grouped event card.
   *
   * @param group - Grouped event record data.
   * @returns Promise that resolves when clipboard write is complete.
   */
  async function handleCopyIngotsPayout(group: EventGroup): Promise<void> {
    try {
      const command = getIngotsPayoutCommand(group);
      await navigator.clipboard.writeText(command);
      setCopiedPayoutGroupKey(group.key);
      setSuccess('Copied ingots payout command.');
      window.setTimeout(() => {
        setCopiedPayoutGroupKey((previous) => (previous === group.key ? null : previous));
      }, 1500);
    } catch {
      setError('Failed to copy payout command.');
    }
  }

  /**
   * Removes duplicate records from the currently loaded filtered dataset.
   * Duplicates are rows with same player/event/date/host (case-insensitive),
   * keeping the oldest record id and deleting newer duplicates.
   */
  async function handleRemoveDuplicates(): Promise<void> {
    if (!canEditAttendance) return;
    if (!window.confirm('Remove duplicate attendance records from current filtered results?'))
      return;

    setActionBusy('remove-duplicates');
    setError(null);
    setSuccess(null);

    try {
      const duplicates = collectDuplicateAttendanceRecords(groupRecords);

      if (duplicates.length === 0) {
        setSuccess('No duplicate attendance rows found in the current filter.');
        return;
      }

      const deleted = await deleteRecordsByIds(duplicates.map((duplicate) => duplicate.id));

      setSuccess(`Removed ${deleted} duplicate record${deleted !== 1 ? 's' : ''}.`);
      await refreshAttendanceData();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Failed to remove duplicate records.',
      );
    } finally {
      setActionBusy(null);
    }
  }

  if (!canViewAttendance) {
    return (
      <div className={staffSurface.page}>
        <StaffSheet
          title="Access required"
          description="You do not currently have permission to view attendance operations."
        >
          <p className={staffSurface.prose}>
            Ask an admiral or events lead if you need this desk unlocked.
          </p>
        </StaffSheet>
      </div>
    );
  }

  const busy = (key: string) => actionBusy === key;
  const spin = <Loader2 className="h-4 w-4 animate-spin" />;
  const selectedDuplicates = selectedGroup ? getGroupDuplicateCount(selectedGroup) : 0;

  return (
    <div className="w-full min-w-0 space-y-3">
      {error ? (
        <div
          role="alert"
          className="border border-[#f07178] bg-[#f07178]/10 px-3 py-2.5 text-sm text-[#f07178] break-words"
        >
          {error}
        </div>
      ) : null}
      {success ? (
        <div
          role="status"
          className="border border-[#3dba7a] bg-[#3dba7a]/10 px-3 py-2.5 text-sm text-[#3dba7a] break-words"
        >
          {success}
        </div>
      ) : null}

      <AttendanceToolbar
        filterDraft={filterDraft}
        setFilterDraft={setFilterDraft}
        applyFilters={applyFilters}
        clearFilters={clearFilters}
        stats={stats}
        canEditAttendance={canEditAttendance}
        setDrawerTab={setDrawerTab}
        moreOpen={moreOpen}
        setMoreOpen={setMoreOpen}
        setTool={setTool}
      />

      {/* Events on the left, the open one on the right. */}
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <AttendanceEventList
          loadingRecords={loadingRecords}
          groupedEvents={groupedEvents}
          visibleGroupedEvents={visibleGroupedEvents}
          selectedGroup={selectedGroup}
          setSelectedGroupKey={setSelectedGroupKey}
          detailRef={detailRef}
          groupPage={groupPage}
          setGroupPage={setGroupPage}
          totalGroupPages={totalGroupPages}
        />

        {selectedGroup ? (
          <section
            ref={detailRef}
            aria-label={selectedGroup.event}
            className="staff-sheet space-y-4 p-4 sm:p-5 lg:sticky lg:top-4"
          >
            <div>
              <h2 className={`${staffSurface.title} break-words text-2xl sm:text-3xl`}>
                {selectedGroup.event}
              </h2>
              <p className={`${staffSurface.mono} mt-1 flex flex-wrap gap-x-5 gap-y-1`}>
                <span>{formatGroupDate(selectedGroup.date)}</span>
                <span>
                  Host <span className="text-[var(--if-text)]">{selectedGroup.host || '–'}</span>
                </span>
                <span>
                  <span className="text-[var(--if-text)]">{selectedGroup.attendees.length}</span>{' '}
                  attended
                </span>
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <StaffButton size="sm" onClick={() => void handleCopyIngotsPayout(selectedGroup)}>
                {copiedPayoutGroupKey === selectedGroup.key ? (
                  <Check className="h-3.5 w-3.5" aria-hidden />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden />
                )}
                Copy payout
              </StaffButton>
              {canEditAttendance ? (
                <>
                  <StaffButton
                    size="sm"
                    aria-expanded={editOpen}
                    onClick={() => setEditOpen((open) => !open)}
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden />
                    Rename / host
                  </StaffButton>
                  {selectedDuplicates > 0 ? (
                    <StaffButton
                      size="sm"
                      disabled={busy(`remove-duplicates-group-${selectedGroup.key}`)}
                      onClick={() => void handleRemoveDuplicatesForGroup(selectedGroup)}
                    >
                      {busy(`remove-duplicates-group-${selectedGroup.key}`)
                        ? spin
                        : `Remove ${selectedDuplicates} duplicate${selectedDuplicates === 1 ? '' : 's'}`}
                    </StaffButton>
                  ) : null}
                  <StaffButton
                    size="sm"
                    variant="danger"
                    disabled={busy('delete-group')}
                    onClick={() => void handleDeleteSelectedGroup()}
                  >
                    {busy('delete-group') ? spin : 'Delete event'}
                  </StaffButton>
                </>
              ) : null}
            </div>

            {canEditAttendance && editOpen ? (
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="flex gap-2">
                  <input
                    value={selectedGroupEventNameInput}
                    onChange={(event) => setSelectedGroupEventNameInput(event.target.value)}
                    className={staffSurface.input}
                    aria-label="New event name"
                    placeholder="New event name"
                  />
                  <StaffButton
                    disabled={busy('rename-selected-group-event')}
                    onClick={() => void handleRenameSelectedGroupEvent()}
                  >
                    {busy('rename-selected-group-event') ? spin : 'Rename'}
                  </StaffButton>
                </div>
                <div className="flex gap-2">
                  <input
                    value={groupHostInput}
                    onChange={(event) => setGroupHostInput(event.target.value)}
                    className={staffSurface.input}
                    aria-label="New host"
                    placeholder={selectedGroup.host ? `Host (now ${selectedGroup.host})` : 'Host'}
                  />
                  <StaffButton
                    disabled={busy('set-group-host')}
                    onClick={() => void handleSetGroupHost()}
                  >
                    {busy('set-group-host') ? spin : 'Set host'}
                  </StaffButton>
                </div>
              </div>
            ) : null}

            <ul className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-1">
              {selectedGroup.attendees.map((attendee) => {
                const isHost =
                  !!selectedGroup.host &&
                  attendee.name.toLowerCase() === selectedGroup.host.toLowerCase();
                return (
                  <li
                    key={attendee.id}
                    className={`flex min-h-9 items-center justify-between gap-1 bg-black/20 pl-2.5 text-sm ${
                      isHost ? 'text-[var(--if-osrs-orange)]' : 'text-[var(--if-text)]'
                    }`}
                  >
                    <span className="min-w-0 truncate">{attendee.name}</span>
                    {canEditAttendance ? (
                      <button
                        type="button"
                        aria-label={`Remove ${attendee.name}`}
                        disabled={busy(`delete-${attendee.id}`)}
                        onClick={() => void handleDeleteRecord(attendee.id)}
                        className="flex h-9 w-9 shrink-0 items-center justify-center text-[var(--if-text-muted)] hover:text-[#f07178]"
                      >
                        {busy(`delete-${attendee.id}`) ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <X className="h-3.5 w-3.5" />
                        )}
                      </button>
                    ) : null}
                  </li>
                );
              })}
            </ul>

            {canEditAttendance ? (
              <form
                className="flex gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  void handleAddPlayersToGroup();
                }}
              >
                <input
                  value={groupPlayersInput}
                  onChange={(event) => setGroupPlayersInput(event.target.value)}
                  className={staffSurface.input}
                  aria-label="Add players to this event"
                  placeholder="Add players, comma separated"
                />
                <StaffButton type="submit" disabled={busy('group-add-players')}>
                  {busy('group-add-players') ? spin : 'Add'}
                </StaffButton>
              </form>
            ) : null}
          </section>
        ) : null}
      </div>

      {tool === 'records' ? (
        <AttendanceRecordsTool
          records={records}
          page={page}
          setPage={setPage}
          totalPages={totalPages}
          totalRecords={totalRecords}
          canEditAttendance={canEditAttendance}
          actionBusy={actionBusy}
          setEditingRecord={setEditingRecord}
          handleDeleteRecord={handleDeleteRecord}
          onClose={() => setTool(null)}
        />
      ) : null}

      {tool === 'maintenance' && canEditAttendance ? (
        <AttendanceMaintenanceTool
          maintenance={maintenance}
          actionBusy={actionBusy}
          handleRemoveDuplicates={handleRemoveDuplicates}
          onClose={() => setTool(null)}
        />
      ) : null}

      {drawerTab && canEditAttendance ? (
        <AddAttendanceDrawer
          drawerTab={drawerTab}
          setDrawerTab={setDrawerTab}
          forms={addForms}
          actionBusy={actionBusy}
          refreshAttendanceData={refreshAttendanceData}
        />
      ) : null}

      {editingRecord && canEditAttendance ? (
        <EditRecordModal
          editingRecord={editingRecord}
          setEditingRecord={setEditingRecord}
          actionBusy={actionBusy}
          handleSaveRecordEdit={handleSaveRecordEdit}
        />
      ) : null}
    </div>
  );
}
