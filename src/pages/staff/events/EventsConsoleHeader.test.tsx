/** Tests for the Events console header: each part, partial failure and access-based omissions. */
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { EventsConsoleHeader, type EventsConsoleValue } from './EventsConsoleHeader';

const soon = new Date(Date.now() + 2 * 3600e3 + 60e3).toISOString();
const later = new Date(Date.now() + 3 * 3600e3).toISOString();
const base: EventsConsoleValue = {
  events: {
    state: 'ok',
    data: [
      {
        title: 'Nex Mass',
        description: '',
        startTime: soon,
        endTime: later,
        location: '',
        postedBy: '',
        url: '',
      },
    ],
  },
  attendance: { state: 'ok', data: { date: '2026-11-13', event: 'Nightmare Mass' } },
  photos: { state: 'ok', data: { shown: 12, hidden: 2 } },
};
const show = (value: EventsConsoleValue) =>
  render(
    <MemoryRouter>
      <EventsConsoleHeader value={value} />
    </MemoryRouter>,
  );

describe('EventsConsoleHeader', () => {
  it('shows the next event, this week, last attendance and slider photos', () => {
    show(base);
    expect(screen.getByRole('heading', { name: 'Events' })).toBeTruthy();
    expect(screen.getByText(/Next up: Nex Mass · in 2 hours/)).toBeTruthy();
    expect(screen.getByText('1 this week')).toBeTruthy();
    expect(screen.getByText(/Attendance last logged Nov 13 · Nightmare Mass/)).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: /12 photos in the slider \(2 hidden\)/ })
        .getAttribute('href'),
    ).toBe('/staff/events/photos');
  });

  it('marks only the failed part unavailable', () => {
    show({ ...base, attendance: { state: 'error' } });
    expect(screen.getByText('Attendance: unavailable')).toBeTruthy();
    expect(screen.getByText(/Next up: Nex Mass/)).toBeTruthy();
  });

  it('leaves out photos when the viewer cannot open Event Photos', () => {
    show({ ...base, photos: { state: 'none' } });
    expect(screen.queryByText(/in the slider/)).toBeNull();
  });

  it('leaves out attendance when the viewer cannot open Attendance', () => {
    show({ ...base, attendance: { state: 'none' } });
    expect(screen.queryByText(/attendance/i)).toBeNull();
  });

  it('says when nothing is on the calendar', () => {
    show({ ...base, events: { state: 'ok', data: [] } });
    expect(screen.getByText('Nothing on the calendar')).toBeTruthy();
  });
});
