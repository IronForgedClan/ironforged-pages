/**
 * eventImportParser: cleaning embedded Event Host text out of names and parsing plugin event
 * exports.
 */

import { describe, expect, it } from 'vitest';
import { parseEventsJson, sanitizeEventNameAndHost } from '@/lib/eventImportParser';

describe('sanitizeEventNameAndHost', () => {
  it('strips an embedded Event Host block from the name', () => {
    expect(
      sanitizeEventNameAndHost('Mahogany homes/bank stand\n\nEvent Host:\nBo2', 'Bo2'),
    ).toEqual({
      name: 'Mahogany homes/bank stand',
      host: 'Bo2',
    });
  });

  it('keeps the author host when the embedded host is N/A', () => {
    expect(sanitizeEventNameAndHost('Daily Chores\n\nEvent Host:\nN/A', 'SoNaughty')).toEqual({
      name: 'Daily Chores',
      host: 'SoNaughty',
    });
  });

  it('prefers a real embedded host over the author fallback', () => {
    expect(
      sanitizeEventNameAndHost('ToA Thursday\n\nEvent Host:\n10Whiskeyy', '10Whiskey'),
    ).toEqual({
      name: 'ToA Thursday',
      host: '10Whiskeyy',
    });
  });

  it('leaves clean names alone', () => {
    expect(sanitizeEventNameAndHost('Hunter Rumours', 'Umbra')).toEqual({
      name: 'Hunter Rumours',
      host: 'Umbra',
    });
  });
});

describe('parseEventsJson', () => {
  it('normalizes plugin exports that glue Event Host into eventName', () => {
    const result = parseEventsJson(
      JSON.stringify({
        events: [
          {
            eventName: 'Huey mass\n\nEvent Host:\nN/A',
            eventTime: '10:00 AM',
            timestamp: '2026-07-19T17:06:00.000Z',
            authorNick: 'SoNaughty',
            attendance: 'SoNasty, Friend',
          },
          {
            eventName: 'ZMI Altar\n\nEvent Host:\nBeetleback',
            eventTime: '9:00 PM',
            timestamp: '2026-07-20T04:00:00.000Z',
            authorNick: 'Beetleback',
            attendance: 'Beetleback, Bo2',
          },
        ],
      }),
    );

    expect(result.errors).toEqual([]);
    expect(result.events).toHaveLength(2);
    expect(result.events[0].name).toBe('Huey mass');
    expect(result.events[0].host).toBe('SoNaughty');
    expect(result.events[1].name).toBe('ZMI Altar');
    expect(result.events[1].host).toBe('Beetleback');
  });
});
