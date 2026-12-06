/** Tests for the Events console data rules: next event, this week and time-until wording. */
import { describe, expect, it } from 'vitest';
import { eventsThisWeek, nextEvent, untilText } from './eventsConsoleData';

const now = Date.parse('2026-11-14T12:00:00Z');
const ev = (title: string, start: string, end: string) => ({
  title,
  description: '',
  startTime: start,
  endTime: end,
  location: '',
  postedBy: '',
  url: '',
});
const list = [
  ev('Done', '2026-11-14T08:00:00Z', '2026-11-14T09:00:00Z'),
  ev('Later', '2026-11-20T00:00:00Z', '2026-11-20T01:00:00Z'),
  ev('Live', '2026-11-14T11:00:00Z', '2026-11-14T13:00:00Z'),
  ev('Far', '2026-11-30T00:00:00Z', '2026-11-30T01:00:00Z'),
];

describe('events console data', () => {
  it('picks the earliest event that has not ended', () => {
    expect(nextEvent(list, now)?.title).toBe('Live');
    expect(nextEvent([list[0]], now)).toBeNull();
  });
  it('counts events starting in the next 7 days, including one on now', () => {
    expect(eventsThisWeek(list, now)).toBe(1);
  });
  it('words the time until an event', () => {
    expect(untilText(ev('x', '2026-11-14T11:00:00Z', '2026-11-14T13:00:00Z'), now)).toBe('on now');
    expect(untilText(ev('x', '2026-11-14T14:00:00Z', '2026-11-14T15:00:00Z'), now)).toBe(
      'in 2 hours',
    );
    expect(untilText(ev('x', '2026-11-14T12:30:00Z', '2026-11-14T15:00:00Z'), now)).toBe(
      'in 30 minutes',
    );
    expect(untilText(ev('x', '2026-11-16T12:00:00Z', '2026-11-16T15:00:00Z'), now)).toBe(
      'in 2 days',
    );
  });
});
