/**
 * Data for the Events console header. Each part loads on its own, so one failing source marks only that part
 * unavailable. Sources: the Sesh calendar worker, the latest attendance record, the homepage slider photos.
 */
import { useEffect, useState } from 'react';
import { fetchSeshEvents, type SeshEvent } from '@/lib/seshEvents';
import { apiFetchWithAuthFallback } from '@/lib/apiClient';
import { fetchAllSlides } from '@/lib/homepageSlides';
import { useSiteAccess } from '@/hooks/useSiteAccess';

/** 'none' = this viewer doesn't get this part at all. */
export type Part<T> =
  | { state: 'loading' }
  | { state: 'error' }
  | { state: 'none' }
  | { state: 'ok'; data: T };

const WEEK_MS = 7 * 24 * 3600e3;
const t = (iso: string) => Date.parse(iso);

/** The earliest event that hasn't ended yet. */
export function nextEvent(events: SeshEvent[], now: number): SeshEvent | null {
  return (
    [...events]
      .filter((e) => t(e.endTime) > now)
      .sort((a, b) => t(a.startTime) - t(b.startTime))[0] ?? null
  );
}

/** Events starting in the next 7 days. */
export function eventsThisWeek(events: SeshEvent[], now: number): number {
  return events.filter((e) => t(e.startTime) >= now && t(e.startTime) < now + WEEK_MS).length;
}

/** "on now", "in 30 minutes", "in 2 hours", "in 2 days". */
export function untilText(e: SeshEvent, now: number): string {
  const ms = t(e.startTime) - now;
  if (ms <= 0) return 'on now';
  const plural = (n: number, unit: string) => `in ${n} ${unit}${n === 1 ? '' : 's'}`;
  if (ms < 3600e3) return plural(Math.max(1, Math.round(ms / 60e3)), 'minute');
  if (ms < 24 * 3600e3) return plural(Math.round(ms / 3600e3), 'hour');
  return plural(Math.round(ms / (24 * 3600e3)), 'day');
}

type LastAttendance = { date: string; event: string | null } | null;

async function fetchLastAttendance(): Promise<LastAttendance> {
  const res = await apiFetchWithAuthFallback('/attendance/records?limit=1');
  if (!res.ok) throw new Error(`attendance ${res.status}`);
  const row = (await res.json())?.results?.[0];
  return row ? { date: String(row.date), event: row.event ?? null } : null;
}

export type EventsConsoleData = {
  events: Part<SeshEvent[]>;
  attendance: Part<LastAttendance>;
  photos: Part<{ shown: number; hidden: number }>;
};

/** Loads the three header parts independently. */
export function useEventsConsoleData(): EventsConsoleData {
  const { loading, canAccessRoute } = useSiteAccess();
  const canPhotos = !loading && canAccessRoute('staff.events.photos');
  const canAttendance = !loading && canAccessRoute('staff.events.attendance');
  const [events, setEvents] = useState<EventsConsoleData['events']>({ state: 'loading' });
  const [attendance, setAttendance] = useState<EventsConsoleData['attendance']>({
    state: 'loading',
  });
  const [photos, setPhotos] = useState<EventsConsoleData['photos']>({ state: 'loading' });

  useEffect(() => {
    let alive = true;
    fetchSeshEvents()
      .then((data) => alive && setEvents({ state: 'ok', data }))
      .catch(() => alive && setEvents({ state: 'error' }));
    return () => {
      alive = false;
    };
  }, []);

  // Only for viewers who can open Attendance: everyone else would get a 403 and a link to a page they can't use.
  useEffect(() => {
    if (loading) return;
    if (!canAttendance) {
      setAttendance({ state: 'none' });
      return;
    }
    let alive = true;
    fetchLastAttendance()
      .then((data) => alive && setAttendance({ state: 'ok', data }))
      .catch(() => alive && setAttendance({ state: 'error' }));
    return () => {
      alive = false;
    };
  }, [loading, canAttendance]);

  useEffect(() => {
    if (loading) return;
    if (!canPhotos) {
      setPhotos({ state: 'none' });
      return;
    }
    let alive = true;
    fetchAllSlides()
      .then((list) => {
        const hidden = list.filter((s) => s.hidden).length;
        if (alive) setPhotos({ state: 'ok', data: { shown: list.length - hidden, hidden } });
      })
      .catch(() => alive && setPhotos({ state: 'error' }));
    return () => {
      alive = false;
    };
  }, [loading, canPhotos]);

  return { events, attendance, photos };
}
