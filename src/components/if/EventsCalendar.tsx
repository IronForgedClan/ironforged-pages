/** Clan event detail dialog and month-grid calendar dialog. Used by the homepage panels and side tabs. */
import { useMemo, useState } from 'react';

import { eventState, formatEventDate, formatEventTime, type SeshEvent } from '@/lib/seshEvents';
import { StoneDialog } from './Stone';

/* ---- one event --------------------------------------------------------- */

const STATE_LABEL: Record<ReturnType<typeof eventState>['key'], string> = {
  on: 'Happening now',
  soon: 'Upcoming',
  past: 'Finished',
};

/** Icon + label + value, the same line shape the profile quick view uses. */
function Row({ icon, children }: { icon: string; children: React.ReactNode }) {
  return (
    <div className="if-eventrow">
      <img className="if-ico" src={icon} alt="" width={20} height={20} />
      <span className="if-eventrow__text">{children}</span>
    </div>
  );
}

const MAP = '/osrs-assets/map';

export function EventDetailDialog({ event, onClose }: { event: SeshEvent; onClose: () => void }) {
  const state = eventState(event);

  return (
    <StoneDialog title={event.title} onClose={onClose} className="if-dialog--event">
      <p className="if-eventstate" style={{ color: state.colour }}>
        {STATE_LABEL[state.key]}
        {state.key === 'soon' ? ` — ${state.label}` : ''}
      </p>

      <Row icon={`${MAP}/Ledger_table_icon.png`}>
        <span style={{ color: 'var(--if-osrs-white)', display: 'block' }}>
          {formatEventDate(event.startTime)}
        </span>
        <span className="if-small">
          {formatEventTime(event.startTime)}
          {event.endTime ? ` – ${formatEventTime(event.endTime)}` : ''}
        </span>
      </Row>

      {event.postedBy ? (
        <Row icon={`${MAP}/Clan_Hub_icon.png`}>
          Hosted by <span style={{ color: 'var(--if-osrs-white)' }}>{event.postedBy}</span>
        </Row>
      ) : null}

      {event.location ? (
        <Row icon="/osrs-assets/tabs/World_map_icon.png">{event.location}</Row>
      ) : null}

      {event.description ? <p className="if-eventdesc">{event.description}</p> : null}

      {event.url ? (
        <a
          className="if-btn if-btn--primary if-eventrsvp"
          href={event.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          RSVP on Sesh
        </a>
      ) : null}
    </StoneDialog>
  );
}

/* ---- the month grid ---------------------------------------------------- */

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const dayKey = (year: number, month: number, day: number) => `${year}-${month}-${day}`;

const daysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();

const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/**
 * The whole clan calendar, one month at a time. Same 6×7 grid the events page
 * used, drawn in the forge palette.
 */
export function EventsCalendarDialog({
  events,
  onClose,
}: {
  events: SeshEvent[];
  onClose: () => void;
}) {
  const [cursor, setCursor] = useState(() => new Date());
  const [open, setOpen] = useState<SeshEvent | null>(null);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  const byDay = useMemo(() => {
    const grouped = new Map<string, SeshEvent[]>();
    for (const event of events) {
      const at = new Date(event.startTime);
      if (Number.isNaN(at.getTime())) continue;
      const key = dayKey(at.getFullYear(), at.getMonth(), at.getDate());
      const existing = grouped.get(key);
      if (existing) existing.push(event);
      else grouped.set(key, [event]);
    }
    return grouped;
  }, [events]);

  // A fixed 6×7 grid, padded from the neighbouring months so the shape never
  // jumps as you page through.
  const cells = useMemo(() => {
    const first = new Date(year, month, 1).getDay();
    const prevCount = daysInMonth(year, month - 1);
    const out: { day: number; month: number; year: number; current: boolean }[] = [];

    for (let i = first - 1; i >= 0; i--) {
      out.push({
        day: prevCount - i,
        month: month === 0 ? 11 : month - 1,
        year: month === 0 ? year - 1 : year,
        current: false,
      });
    }
    for (let d = 1; d <= daysInMonth(year, month); d++) {
      out.push({ day: d, month, year, current: true });
    }
    for (let d = 1; out.length < 42; d++) {
      out.push({
        day: d,
        month: month === 11 ? 0 : month + 1,
        year: month === 11 ? year + 1 : year,
        current: false,
      });
    }
    return out;
  }, [year, month]);

  const today = new Date();

  return (
    <>
      <StoneDialog
        title={`${MONTHS[month]} ${year}`}
        onClose={onClose}
        className="if-dialog--calendar"
      >
        <div className="if-cal__nav">
          <button
            type="button"
            className="if-btn if-cal__btn"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            aria-label="Previous month"
          >
            ‹
          </button>
          <button
            type="button"
            className="if-btn if-cal__btn"
            onClick={() => setCursor(new Date())}
          >
            Today
          </button>
          <button
            type="button"
            className="if-btn if-cal__btn"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            aria-label="Next month"
          >
            ›
          </button>
        </div>

        <div className="if-cal__grid if-cal__grid--head" aria-hidden="true">
          {DAYS.map((d) => (
            <span key={d} className="if-cal__dayname">
              {d}
            </span>
          ))}
        </div>

        <div className="if-cal__grid">
          {cells.map((cell) => {
            const dayEvents = byDay.get(dayKey(cell.year, cell.month, cell.day)) ?? [];
            const isToday = isSameDay(new Date(cell.year, cell.month, cell.day), today);

            return (
              <div
                key={`${cell.year}-${cell.month}-${cell.day}`}
                className="if-cal__cell"
                data-outside={cell.current ? undefined : ''}
                data-today={isToday ? '' : undefined}
              >
                <span className="if-cal__num">{cell.day}</span>
                {dayEvents.slice(0, 3).map((event, i) => (
                  <button
                    key={`${event.title}-${i}`}
                    type="button"
                    className="if-cal__chip if-hover-row"
                    style={{ color: eventState(event).colour }}
                    title={event.title}
                    onClick={() => setOpen(event)}
                  >
                    {event.title}
                  </button>
                ))}
                {dayEvents.length > 3 ? (
                  <span className="if-cal__more">+{dayEvents.length - 3} more</span>
                ) : null}
              </div>
            );
          })}
        </div>
      </StoneDialog>

      {open ? <EventDetailDialog event={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
