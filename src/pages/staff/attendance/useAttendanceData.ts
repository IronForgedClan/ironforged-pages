/**
 * Data layer for the staff attendance page: the attendance API request helper, the paginated
 * records, the broad group dataset and the stats, reloaded whenever the filters or page change.
 */
import { useCallback, useEffect, useState } from 'react';
import { API_URLS } from '@/lib/api-config';
import {
  RECORDS_PAGE_SIZE,
  type AttendanceRecord,
  type AttendanceStats,
  type RecordFilters,
} from './attendanceTypes';

/** Inputs the data layer reads from the page. */
interface AttendanceDataOptions {
  canViewAttendance: boolean;
  filters: RecordFilters;
  page: number;
  setError: (message: string | null) => void;
}

/**
 * Loads and refreshes attendance data for the staff attendance page.
 *
 * @returns Loaded datasets plus the request, delete and refresh helpers the page actions use.
 */
export function useAttendanceData({
  canViewAttendance,
  filters,
  page,
  setError,
}: AttendanceDataOptions) {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [groupRecords, setGroupRecords] = useState<AttendanceRecord[]>([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [stats, setStats] = useState<AttendanceStats | null>(null);

  /**
   * Performs attendance API request with token fallback.
   *
   * @param endpoint - Attendance API endpoint path.
   * @param init - Optional fetch options.
   * @returns Parsed JSON payload.
   */
  const attendanceRequest = useCallback(
    async (endpoint: string, init?: RequestInit): Promise<Record<string, unknown>> => {
      const stagingToken = localStorage.getItem('staging_auth_token');
      const baseHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(init?.headers as Record<string, string> | undefined),
      };

      const withTokenHeaders = { ...baseHeaders };
      if (stagingToken) {
        withTokenHeaders.Authorization = `Bearer ${stagingToken}`;
      }

      const requestInit: RequestInit = {
        ...init,
        credentials: 'include',
        headers: withTokenHeaders,
      };
      let response = await fetch(`${API_URLS.ATTENDANCE}${endpoint}`, requestInit);

      if (response.status === 401 && stagingToken) {
        const retryHeaders = { ...baseHeaders };
        response = await fetch(`${API_URLS.ATTENDANCE}${endpoint}`, {
          ...init,
          credentials: 'include',
          headers: retryHeaders,
        });
      }

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          String(payload?.error || `Attendance API request failed (${response.status})`),
        );
      }
      return payload as Record<string, unknown>;
    },
    [],
  );

  /**
   * Builds records query string using active filters.
   *
   * @returns Query string for records list endpoint.
   */
  const getRecordsQuery = useCallback((): string => {
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', String(RECORDS_PAGE_SIZE));
    if (filters.name.trim()) params.set('name', filters.name.trim());
    if (filters.event.trim()) params.set('event', filters.event.trim());
    if (filters.host.trim()) params.set('host', filters.host.trim());
    if (filters.start) params.set('start', filters.start);
    if (filters.end) params.set('end', filters.end);
    return params.toString();
  }, [filters, page]);

  /**
   * Loads paginated attendance records for large datasets.
   */
  const loadRecords = useCallback(async (): Promise<void> => {
    if (!canViewAttendance) {
      return;
    }
    setLoadingRecords(true);
    setError(null);
    try {
      const payload = await attendanceRequest(`/attendance/records?${getRecordsQuery()}`);
      setRecords((payload.results as AttendanceRecord[]) || []);
      setTotalRecords(Number(payload.total || 0));
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'Failed to load attendance records.',
      );
    } finally {
      setLoadingRecords(false);
    }
  }, [attendanceRequest, canViewAttendance, getRecordsQuery, setError]);

  /**
   * Loads leaderboard and stats for current date filter.
   */
  const loadMetrics = useCallback(async (): Promise<void> => {
    if (!canViewAttendance) {
      return;
    }
    try {
      const params = new URLSearchParams();
      if (filters.event.trim()) params.set('event', filters.event.trim());
      if (filters.start) params.set('start', filters.start);
      if (filters.end) params.set('end', filters.end);
      const statsPayload = await attendanceRequest(`/attendance/stats?${params.toString()}`);
      setStats({
        total_records: Number(statsPayload.total_records || 0),
        unique_players: Number(statsPayload.unique_players || 0),
        unique_events: Number(statsPayload.unique_events || 0),
      });
    } catch {
      setStats(null);
    }
  }, [attendanceRequest, canViewAttendance, filters.end, filters.event, filters.start]);

  /**
   * Loads a broad filtered dataset for event grouping independent of current page.
   */
  const loadGroupRecords = useCallback(async (): Promise<void> => {
    if (!canViewAttendance) {
      return;
    }
    try {
      const params = new URLSearchParams();
      params.set('page', '1');
      params.set('limit', '10000');
      if (filters.name.trim()) params.set('name', filters.name.trim());
      if (filters.event.trim()) params.set('event', filters.event.trim());
      if (filters.host.trim()) params.set('host', filters.host.trim());
      if (filters.start) params.set('start', filters.start);
      if (filters.end) params.set('end', filters.end);
      const payload = await attendanceRequest(`/attendance/records?${params.toString()}`);
      setGroupRecords((payload.results as AttendanceRecord[]) || []);
    } catch {
      setGroupRecords([]);
    }
  }, [
    attendanceRequest,
    canViewAttendance,
    filters.end,
    filters.event,
    filters.host,
    filters.name,
    filters.start,
  ]);

  /**
   * Detects whether bulk-delete endpoint is missing on current backend deploy.
   *
   * @param requestError - Error from attendance request.
   * @returns True when endpoint appears unavailable.
   */
  const isBulkUnsupportedError = useCallback((requestError: unknown): boolean => {
    const message =
      requestError instanceof Error ? requestError.message : String(requestError || '');
    return message.includes('(404)') || message.includes('(405)') || /not found/i.test(message);
  }, []);

  /**
   * Deletes multiple attendance records efficiently.
   *
   * Tries bulk API first, then falls back to chunked per-record deletes when
   * the bulk endpoint is unavailable on older deployments.
   *
   * @param recordIds - Candidate record ids to delete.
   * @returns Number of deleted records.
   */
  const deleteRecordsByIds = useCallback(
    async (recordIds: number[]): Promise<number> => {
      const ids = [
        ...new Set(
          recordIds
            .map((value) => Number(value))
            .filter((value) => Number.isInteger(value) && value > 0),
        ),
      ];
      if (ids.length === 0) return 0;

      try {
        const payload = await attendanceRequest('/attendance/records/batch', {
          method: 'DELETE',
          body: JSON.stringify({ ids }),
        });
        return Number(payload.deleted || 0);
      } catch (requestError) {
        if (!isBulkUnsupportedError(requestError)) {
          throw requestError;
        }
      }

      const CHUNK_SIZE = 50;
      let deleted = 0;
      for (let index = 0; index < ids.length; index += CHUNK_SIZE) {
        const chunk = ids.slice(index, index + CHUNK_SIZE);
        const settled = await Promise.allSettled(
          chunk.map((id) => attendanceRequest(`/attendance/records/${id}`, { method: 'DELETE' })),
        );
        deleted += settled.filter((entry) => entry.status === 'fulfilled').length;
      }
      return deleted;
    },
    [attendanceRequest, isBulkUnsupportedError],
  );

  /**
   * Refreshes attendance datasets together after mutating operations.
   *
   * @param options - Toggle whether metrics should be refreshed.
   * @returns Promise resolved after refresh requests complete.
   */
  const refreshAttendanceData = useCallback(
    async (options?: { includeMetrics?: boolean }): Promise<void> => {
      if (options?.includeMetrics === false) {
        await Promise.all([loadRecords(), loadGroupRecords()]);
        return;
      }
      await Promise.all([loadRecords(), loadGroupRecords(), loadMetrics()]);
    },
    [loadGroupRecords, loadMetrics, loadRecords],
  );

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  useEffect(() => {
    loadGroupRecords();
  }, [loadGroupRecords]);

  return {
    records,
    groupRecords,
    totalRecords,
    loadingRecords,
    stats,
    attendanceRequest,
    isBulkUnsupportedError,
    deleteRecordsByIds,
    refreshAttendanceData,
  };
}
