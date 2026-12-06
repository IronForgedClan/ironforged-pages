/**
 * Pure helpers for the attendance insights panel (`EventsAttendanceInsights`): the daily trend
 * point shape, host resolution, chart day labels and participant de-duplication.
 */
import type { AttendanceRecord, EventGroup } from './attendanceTypes';

/** One day on the trend chart, with the event groups held that day. */
export interface DailyTrendPoint {
  date: string;
  eventsHosted: number;
  recordsPerDay: number;
  events: EventGroup[];
}

/**
 * Picks the most common non-empty host among a group's attendee rows.
 */
export function resolveGroupHost(attendees: AttendanceRecord[]): string {
  const counts = new Map<string, { display: string; n: number }>();
  for (const row of attendees) {
    const raw = String(row.host || '').trim();
    if (!raw) continue;
    const key = raw.toLowerCase();
    const prev = counts.get(key);
    if (prev) prev.n += 1;
    else counts.set(key, { display: raw, n: 1 });
  }
  let best = '';
  let bestN = 0;
  for (const entry of counts.values()) {
    if (entry.n > bestN) {
      best = entry.display;
      bestN = entry.n;
    }
  }
  return best;
}

/**
 * Chart tick label for a daily point (keeps the calendar day visible).
 */
export function formatDayLabel(rawDate: string): string {
  const parsed = new Date(`${rawDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return rawDate;
  return parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/**
 * Unique participant display names for an event group (case-insensitive merge).
 */
export function uniqueParticipantNames(attendees: AttendanceRecord[]): string[] {
  const byKey = new Map<string, string>();
  for (const row of attendees) {
    const display = String(row.name || '').trim();
    if (!display) continue;
    const key = display.toLowerCase();
    const existing = byKey.get(key);
    if (!existing || display.length > existing.length) byKey.set(key, display);
  }
  return Array.from(byKey.values()).sort((a, b) => a.localeCompare(b));
}
