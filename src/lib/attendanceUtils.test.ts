/**
 * attendanceUtils: event/date group keys, player input splitting, duplicate detection and the
 * ingots payout command.
 */

import { describe, expect, it } from 'vitest';
import {
  buildIngotsPayoutCommand,
  collectDuplicateAttendanceRecords,
  countDuplicateAttendanceRecords,
  splitPlayerListInput,
  toGroupKey,
} from '@/lib/attendanceUtils';

describe('attendanceUtils', () => {
  it('builds stable event/date group keys', () => {
    expect(toGroupKey('Skill Event', '2026-05-22')).toBe('Skill Event|||2026-05-22');
  });

  it('splits and trims player input from comma/newline separators', () => {
    const players = splitPlayerListInput('Alice, Bob\n\nCharlie,  Dana  ');
    expect(players).toEqual(['Alice', 'Bob', 'Charlie', 'Dana']);
  });

  it('counts and collects duplicate records case-insensitively by name/event/date/host', () => {
    const records = [
      { id: 9, name: 'Alice', event: 'Nex', date: '2026-05-20', host: 'Host A' },
      { id: 11, name: 'alice ', event: 'Nex', date: '2026-05-20', host: 'host a' },
      { id: 12, name: 'Bob', event: 'Nex', date: '2026-05-20', host: 'Host A' },
      { id: 14, name: 'bob', event: 'NEX', date: '2026-05-20', host: 'host a' },
    ];

    expect(countDuplicateAttendanceRecords(records)).toBe(2);
    expect(collectDuplicateAttendanceRecords(records).map((record) => record.id)).toEqual([11, 14]);
  });

  it('builds ingots payout command with unique players', () => {
    const command = buildIngotsPayoutCommand('Nex Monday', ['Alice', 'alice', 'Bob', '']);
    expect(command).toBe(
      '/add_remove_ingots players: Alice, Bob ingots:10,000 reason:clan event - Nex Monday',
    );
  });
});
