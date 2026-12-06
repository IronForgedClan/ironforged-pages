/**
 * The clan calendar, as served by the Sesh worker.
 *
 * Shared so the homepage's events list and its calendar dialog read one source
 * and cannot disagree about what is on.
 */

import { API_URLS } from '@/lib/api-config';

/** One event from the Sesh calendar worker. */
export type SeshEvent = {
  title: string;
  description: string;
  startTime: string;
  endTime: string;
  location: string;
  postedBy: string;
  url: string;
};

/** Loads the whole calendar. Rejects rather than returning a partial list. */
export async function fetchSeshEvents(): Promise<SeshEvent[]> {
  const res = await fetch(`${API_URLS.SESH}/events`);
  if (!res.ok) throw new Error(`events ${res.status}`);
  const body = await res.json();
  if (!body?.success || !Array.isArray(body.events)) throw new Error('bad events payload');
  return body.events as SeshEvent[];
}

/**
 * Live now, done, or still to come — derived from the times, never stored.
 *
 * `order` sorts a flat list: running first, then upcoming, then finished.
 */
export function eventState(event: SeshEvent): {
  key: 'on' | 'soon' | 'past';
  label: string;
  colour: string;
  order: number;
} {
  const now = Date.now();
  const start = Date.parse(event.startTime);
  const end = Date.parse(event.endTime) || start;

  if (Number.isNaN(start)) {
    return { key: 'past', label: '', colour: 'var(--if-text-muted)', order: 2 };
  }
  if (now > end)
    return { key: 'past', label: 'Finished', colour: 'var(--if-quest-done)', order: 3 };
  if (now >= start)
    return { key: 'on', label: 'On now', colour: 'var(--if-osrs-yellow)', order: 0 };
  return { key: 'soon', label: relativeToStart(start), colour: 'var(--if-quest-none)', order: 1 };
}

/** "in 3 hours", "in 2 days" — the same phrasing the competitions panel uses. */
function relativeToStart(start: number): string {
  const hours = Math.round((start - Date.now()) / 36e5);
  if (hours < 1) return 'soon';
  if (hours < 24) return `in ${hours} hour${hours === 1 ? '' : 's'}`;
  const days = Math.round(hours / 24);
  return `in ${days} day${days === 1 ? '' : 's'}`;
}

/** "7:30 PM". Empty for a missing or unparseable time. */
export function formatEventTime(iso: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: true });
}

/** "Monday, July 13, 2026". Empty for a missing or unparseable date. */
export function formatEventDate(iso: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}
