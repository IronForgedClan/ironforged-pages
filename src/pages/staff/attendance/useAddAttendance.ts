/**
 * State and submit actions for the one-player and whole-event forms in the staff attendance
 * page's Add drawer. The page owns this state so drafts survive closing the drawer.
 */
import { FormEvent, useState } from 'react';
import { splitPlayerListInput } from '@/lib/attendanceUtils';
import { getTodayString } from './attendanceTypes';

/** Page helpers the add actions share with the rest of the attendance page. */
interface AddAttendanceOptions {
  canEditAttendance: boolean;
  attendanceRequest: (endpoint: string, init?: RequestInit) => Promise<Record<string, unknown>>;
  refreshAttendanceData: (options?: { includeMetrics?: boolean }) => Promise<void>;
  setActionBusy: (key: string | null) => void;
  setError: (message: string | null) => void;
  setSuccess: (message: string | null) => void;
}

/**
 * Draft values and submit handlers for the Add drawer's two forms.
 *
 * @returns Input values, their setters, and the single and bulk submit handlers.
 */
export function useAddAttendance({
  canEditAttendance,
  attendanceRequest,
  refreshAttendanceData,
  setActionBusy,
  setError,
  setSuccess,
}: AddAttendanceOptions) {
  const [singleName, setSingleName] = useState('');
  const [singleEvent, setSingleEvent] = useState('');
  const [singleDate, setSingleDate] = useState(getTodayString());
  const [singleHost, setSingleHost] = useState('');
  const [bulkEvent, setBulkEvent] = useState('');
  const [bulkDate, setBulkDate] = useState(getTodayString());
  const [bulkHost, setBulkHost] = useState('');
  const [bulkPlayers, setBulkPlayers] = useState('');

  /**
   * Adds one attendance record.
   *
   * @param event - Form submit event.
   */
  async function handleAddSingle(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!canEditAttendance) return;
    if (!singleName.trim() || !singleDate) {
      setError('Player name and date are required for single add.');
      return;
    }
    setActionBusy('add-single');
    setError(null);
    setSuccess(null);
    try {
      await attendanceRequest('/attendance/records', {
        method: 'POST',
        body: JSON.stringify({
          name: singleName.trim(),
          event: singleEvent.trim() || undefined,
          date: singleDate,
          host: singleHost.trim() || undefined,
        }),
      });
      setSuccess('Attendance record added.');
      setSingleName('');
      await refreshAttendanceData();
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'Failed to add attendance record.',
      );
    } finally {
      setActionBusy(null);
    }
  }

  /**
   * Adds many attendance records from a player list.
   *
   * @param event - Form submit event.
   */
  async function handleBulkAdd(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!canEditAttendance) return;
    const names = splitPlayerListInput(bulkPlayers);
    if (!bulkEvent.trim() || !bulkDate || names.length === 0) {
      setError('Event, date, and at least one player are required for bulk add.');
      return;
    }
    setActionBusy('add-bulk');
    setError(null);
    setSuccess(null);
    try {
      const payload = await attendanceRequest('/attendance/bulk', {
        method: 'POST',
        body: JSON.stringify({
          names,
          event: bulkEvent.trim(),
          date: bulkDate,
          host: bulkHost.trim() || undefined,
        }),
      });
      setSuccess(`Added ${Number(payload.inserted || names.length)} records.`);
      setBulkPlayers('');
      await refreshAttendanceData();
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'Failed to bulk add attendance.',
      );
    } finally {
      setActionBusy(null);
    }
  }

  return {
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
  };
}

/** Everything the Add drawer reads from {@link useAddAttendance}. */
export type AddAttendanceForms = ReturnType<typeof useAddAttendance>;
