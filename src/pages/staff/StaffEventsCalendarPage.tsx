/**
 * /staff/events/calendar: events team, staff rank and up (staff.events.calendar).
 *
 * Read-only view of the Sesh.fyi event feed for events-team staff, plus a
 * control to force the sesh-calendar-worker to re-pull sesh.fyi and re-sync the
 * Google Sheet. The manual sync is proxied through the ironforged-services gateway so the
 * worker's SERVICE_KEY never reaches the browser.
 */

import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  RefreshCw,
  RotateCw,
  User,
} from 'lucide-react';
import { StaffButton } from '@/components/staff/StaffButton';
import { staffSurface } from '@/components/staff/staffTheme';
import { API_URLS } from '@/lib/api-config';
import { authHeaders } from '@/lib/apiClient';

/** A single event from the Sesh.fyi feed. */
interface SeshEvent {
  title: string;
  description: string;
  startTime: string;
  endTime: string;
  location: string;
  postedBy: string;
  url: string;
}

/** Response shape of the sesh worker's `/events` endpoint. */
interface EventsResponse {
  success: boolean;
  events?: SeshEvent[];
  count?: number;
  timestamp?: string;
  error?: string;
}

/** Result of a manual reparse/sync (`POST /sesh/sync` via the gateway). */
interface SyncResult {
  success: boolean;
  eventsCount?: number;
  authorCount?: number;
  duration?: number;
  timestamp?: string;
  error?: string;
}

/**
 * Formats an ISO timestamp as a short date (e.g. "Mon, Jul 6").
 *
 * @param isoString - ISO date string from the sesh feed.
 * @returns Human-readable short date, or "TBD" when empty/invalid.
 */
function formatDate(isoString: string): string {
  if (!isoString) return 'TBD';
  try {
    return new Date(isoString).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return isoString;
  }
}

/**
 * Formats an ISO timestamp as a 12-hour time (e.g. "7:30 PM").
 *
 * @param isoString - ISO date string from the sesh feed.
 * @returns Human-readable time, or empty string when invalid.
 */
function formatTime(isoString: string): string {
  if (!isoString) return '';
  try {
    return new Date(isoString).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return '';
  }
}

/**
 * Single event as a directory row (not a card).
 */
function EventRow({ event }: { event: SeshEvent }): JSX.Element {
  const upcoming = event.startTime ? new Date(event.startTime) > new Date() : false;
  const today = event.startTime
    ? new Date(event.startTime).toDateString() === new Date().toDateString()
    : false;

  return (
    <div
      className={`flex items-start justify-between gap-3 border-b border-[#3a2a22] py-4 transition-colors ${
        today ? 'bg-[#e8a060]/06' : ''
      } ${!upcoming && !today ? 'opacity-55' : ''}`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="truncate font-semibold text-[#f3e8df]">
            {event.title || 'Untitled Event'}
          </h3>
          {today ? (
            <span className="staff-stamp border-[#e8a060] text-[#e8a060]">today</span>
          ) : null}
        </div>

        {event.description ? (
          <p className={`mt-1 line-clamp-2 ${staffSurface.prose}`}>{event.description}</p>
        ) : null}

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#b9a89a]">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-[#e8a060]" />
            {formatDate(event.startTime)}
          </span>
          {event.startTime ? (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#e8a060]" />
              {formatTime(event.startTime)}
              {event.endTime && ` - ${formatTime(event.endTime)}`}
            </span>
          ) : null}
          {event.postedBy ? (
            <span className="inline-flex items-center gap-1.5">
              <User className="h-3.5 w-3.5 text-[#e8a060]" />
              {event.postedBy}
            </span>
          ) : null}
          {event.location ? (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#e8a060]" />
              <span className="max-w-[160px] truncate">{event.location}</span>
            </span>
          ) : null}
        </div>
      </div>

      {event.url ? (
        <a
          href={event.url}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 border border-[#5c4037] p-2 text-[#b9a89a] transition-colors hover:border-[#e8a060] hover:text-[#e8a060]"
          title="View on sesh.fyi"
        >
          <ExternalLink className="h-4 w-4" />
        </a>
      ) : null}
    </div>
  );
}

/**
 * Staff-facing events calendar with a manual sesh reparse/sync control.
 *
 * @returns Events calendar staff page.
 */
export function StaffEventsCalendarPage(): JSX.Element {
  const [events, setEvents] = useState<SeshEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<SyncResult | null>(null);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_URLS.SESH}/events`);
      const data: EventsResponse = await response.json();
      if (data.success) {
        setEvents(data.events || []);
        setLastUpdated(data.timestamp || new Date().toISOString());
      } else {
        setError(data.error || 'Failed to fetch events');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch events');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  /**
   * Triggers a manual reparse of sesh.fyi and re-sync of the Google Sheet via
   * the gateway proxy, then refreshes the event list on success.
   */
  async function handleReparse(): Promise<void> {
    setSyncing(true);
    setSyncResult(null);
    try {
      const response = await fetch(`${API_URLS.API}/sesh/sync`, {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
      });
      const data: SyncResult = await response.json().catch(() => ({ success: false }));
      if (!response.ok || !data.success) {
        setSyncResult({
          success: false,
          error: data.error || `Sync failed (HTTP ${response.status})`,
          timestamp: new Date().toISOString(),
        });
        return;
      }
      setSyncResult(data);
      // Pull the freshly parsed feed so the list reflects the resync.
      await fetchEvents();
    } catch (err) {
      setSyncResult({
        success: false,
        error: err instanceof Error ? err.message : 'Failed to trigger sync',
        timestamp: new Date().toISOString(),
      });
    } finally {
      setSyncing(false);
    }
  }

  const now = new Date();
  const upcomingEvents = events.filter((e) => e.startTime && new Date(e.startTime) >= now);
  const pastEvents = events.filter((e) => e.startTime && new Date(e.startTime) < now).reverse();

  return (
    <div className={staffSurface.page}>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <div className="flex flex-wrap gap-2">
          <>
            <StaffButton variant="secondary" onClick={fetchEvents} disabled={loading || syncing}>
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </StaffButton>
            <StaffButton variant="primary" onClick={handleReparse} disabled={syncing}>
              {syncing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RotateCw className="h-4 w-4" />
              )}
              {syncing ? 'Reparsing…' : 'Reparse & Sync'}
            </StaffButton>
          </>
        </div>
      </div>

      {syncResult ? (
        <div
          className={`flex items-start gap-2 border px-3 py-2 text-sm ${
            syncResult.success
              ? 'border-[#3dba7a] bg-[#3dba7a]/10 text-[#3dba7a]'
              : 'border-[#f07178] bg-[#f07178]/10 text-[#f07178]'
          }`}
        >
          {syncResult.success ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <div>
            {syncResult.success ? (
              <p>
                Synced {syncResult.eventsCount ?? '?'} events
                {typeof syncResult.authorCount === 'number'
                  ? ` · ${syncResult.authorCount} hosts mapped`
                  : ''}
                {typeof syncResult.duration === 'number' ? ` · ${syncResult.duration}ms` : ''}.
              </p>
            ) : (
              <p>{syncResult.error || 'Sync failed.'}</p>
            )}
          </div>
        </div>
      ) : null}

      {lastUpdated ? (
        <p className="staff-mono text-xs text-[#7d6c60]">
          Feed loaded: {new Date(lastUpdated).toLocaleString()}
        </p>
      ) : null}

      {loading && events.length === 0 ? (
        <div className="flex items-center gap-3 py-16 text-[#b9a89a]">
          <Loader2 className="h-5 w-5 animate-spin text-[#e8a060]" />
          Loading events…
        </div>
      ) : null}

      {error ? (
        <div className="flex items-start gap-3 border border-[#f07178] bg-[#f07178]/10 px-4 py-3 text-[#f07178]">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Failed to load events</p>
            <p className="text-sm opacity-90">{error}</p>
          </div>
        </div>
      ) : null}

      {!loading && !error ? (
        <>
          {upcomingEvents.length > 0 ? (
            <section>
              <p className="staff-mono mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#7d6c60]">
                Upcoming · {upcomingEvents.length}
              </p>
              <div className="border-t border-[#5c4037]">
                {upcomingEvents.map((event, idx) => (
                  <EventRow key={`${event.title}-${event.startTime}-${idx}`} event={event} />
                ))}
              </div>
            </section>
          ) : null}

          {pastEvents.length > 0 ? (
            <section>
              <p className="staff-mono mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#7d6c60]">
                Past · {pastEvents.length}
              </p>
              <div className="border-t border-[#5c4037]">
                {pastEvents.slice(0, 8).map((event, idx) => (
                  <EventRow key={`${event.title}-${event.startTime}-${idx}`} event={event} />
                ))}
                {pastEvents.length > 8 ? (
                  <p className="py-3 text-center text-sm text-[#7d6c60]">
                    + {pastEvents.length - 8} more past events
                  </p>
                ) : null}
              </div>
            </section>
          ) : null}

          {events.length === 0 ? (
            <div className="border-y border-[#5c4037] py-16 text-center">
              <Calendar className="mx-auto mb-3 h-10 w-10 text-[#7d6c60]" />
              <h3 className="font-semibold text-[#f3e8df]">No events found</h3>
              <p className={`mt-1 ${staffSurface.prose}`}>
                There are no scheduled events in the current feed window.
              </p>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
