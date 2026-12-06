/** Events console header: what's next on the calendar, when attendance was last logged, slider photos. */
import { Link } from 'react-router-dom';
import { staffSurface } from '@/components/staff/staffTheme';
import { eventsThisWeek, nextEvent, untilText, type EventsConsoleData } from './eventsConsoleData';

export type EventsConsoleValue = EventsConsoleData;

const day = (ymd: string) =>
  new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });

export function EventsConsoleHeader({ value }: { value: EventsConsoleValue }) {
  const now = Date.now();
  const { events, attendance, photos } = value;

  let nextLine = 'Loading calendar…';
  let weekLine: string | null = null;
  if (events.state === 'error') nextLine = 'Calendar: unavailable';
  if (events.state === 'ok') {
    const next = nextEvent(events.data, now);
    nextLine = next
      ? `Next up: ${next.title} · ${untilText(next, now)}`
      : 'Nothing on the calendar';
    weekLine = `${eventsThisWeek(events.data, now)} this week`;
  }

  let attendanceLine = 'Loading attendance…';
  if (attendance.state === 'error') attendanceLine = 'Attendance: unavailable';
  if (attendance.state === 'ok') {
    attendanceLine = attendance.data
      ? `Attendance last logged ${day(attendance.data.date)}${attendance.data.event ? ` · ${attendance.data.event}` : ''}`
      : 'No attendance logged yet';
  }

  return (
    <header className="staff-sheet flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0">
        <h1 className={`${staffSurface.title} text-2xl`}>Events</h1>
        <p className="text-sm text-[var(--if-text)]">
          {nextLine}
          {weekLine ? <span className={`${staffSurface.mono} ml-2`}>{weekLine}</span> : null}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        {attendance.state !== 'none' ? (
          <Link
            to="/staff/events/attendance"
            className="min-h-11 content-center text-[var(--if-text)] hover:underline"
          >
            {attendanceLine}
          </Link>
        ) : null}
        {photos.state === 'ok' ? (
          <Link
            to="/staff/events/photos"
            className="min-h-11 content-center text-[var(--if-text)] hover:underline"
          >
            {`${photos.data.shown} photos in the slider${photos.data.hidden ? ` (${photos.data.hidden} hidden)` : ''}`}
          </Link>
        ) : photos.state === 'error' ? (
          <span className="text-[var(--if-text-dim)]">Photos: unavailable</span>
        ) : null}
      </div>
    </header>
  );
}
