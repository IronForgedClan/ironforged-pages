/**
 * eventLogParser: host and attendee parsing from the Discord attendance logs the staff Event
 * Parser takes.
 */

import { describe, expect, it } from 'vitest';
import {
  buildParserOutput,
  formatEventTime,
  normalizeAttendanceLogText,
  parseAttendanceLog,
  parseDurationFromLog,
  parseHostFromLog,
  parseNamesFromLog,
} from './eventLogParser';

const PLUGIN_SAMPLE = `Hosted by: 

Event Duration: 74:47
\`\`\`
Present Members
------------------------------
Name         | Time   | Late  
10Whiskey    | 70:28  | -     
Almanzlk     | 64:19  | 06:34 
Clown Museum | 70:49  | -     
DoctorQuest  | 74:46  | -     
DPSDuck      | 33:15  | -     
Iron Suhu    | 69:34  | -     
Justise      | 32:28  | 35:42 
Lord Perksy  | 69:41  | -     
Mostly Bald  | 36:21  | -     
Pjylsen      | 62:27  | -     
Psyclar      | 71:44  | -     
SackStack    | 70:03  | -     
Sjieve       | 29:07  | 40:45 
T-Pain       | 71:22  | -     

Below Threshold (10:00)
------------------------------
Name         | Time   | Late  
Soggy Stone  | 00:25  | -     
UnluckyDevjr | 04:14  | -     
\`\`\`

Thanks for coming!`;

describe('parseHostFromLog', () => {
  it('does not treat Event Duration on the next line as the host', () => {
    const log = [
      'Event Host:',
      'Event Duration: 00:02',
      '',
      'Group attendance (2)',
      'y u m e - 20:01',
      'ZulrahsThghs - 20:02',
    ].join('\n');

    expect(parseHostFromLog(log)).toBe('');
  });

  it('accepts a same-line host value', () => {
    expect(parseHostFromLog('Event Host: SoNaughty\nEvent Duration: 00:10')).toBe('SoNaughty');
  });

  it('rejects N/A and duration-like values', () => {
    expect(parseHostFromLog('Event Host: N/A')).toBe('');
    expect(parseHostFromLog('Host: 00:02')).toBe('');
  });
});

describe('parseNamesFromLog / parseAttendanceLog', () => {
  it('parses group attendance lines', () => {
    const log = ['Group attendance (2)', 'y u m e - 20:01', 'ZulrahsThghs - 20:02'].join('\n');
    expect(parseNamesFromLog(log)).toEqual(['y u m e', 'ZulrahsThghs']);
  });

  it('parses the RuneLite Present Members + Below Threshold Discord paste', () => {
    const result = parseAttendanceLog(PLUGIN_SAMPLE);
    expect(result.duration).toBe('74:47');
    expect(result.host).toBe('');
    expect(result.names).toEqual([
      '10Whiskey',
      'Almanzlk',
      'Clown Museum',
      'DoctorQuest',
      'DPSDuck',
      'Iron Suhu',
      'Justise',
      'Lord Perksy',
      'Mostly Bald',
      'Pjylsen',
      'Psyclar',
      'SackStack',
      'Sjieve',
      'T-Pain',
      'Soggy Stone',
      'UnluckyDevjr',
    ]);
    expect(result.strategies).toContain('pipe_tables');
  });

  it('still works when Discord fences are stripped', () => {
    const plain = PLUGIN_SAMPLE.replace(/```/g, '');
    expect(parseNamesFromLog(plain)).toHaveLength(16);
  });

  it('parses unicode pipes and NBSP from Discord copy', () => {
    const log = [
      'Present Members',
      'Name\u00A0\u00A0\u00A0│ Time │ Late',
      '10Whiskey │ 70:28 │ -',
      'Clown Museum │ 12:00 │ -',
    ].join('\n');
    expect(parseNamesFromLog(log)).toEqual(['10Whiskey', 'Clown Museum']);
  });

  it('does not abort after an empty fenced Present Members section', () => {
    const log = [
      'Event Duration: 10:00',
      '```',
      'Present Members',
      '------------------------------',
      'Name | Time | Late',
      '```',
      '',
      'Below Threshold (10:00)',
      '------------------------------',
      'Name | Time | Late',
      'Soggy Stone | 00:25 | -',
      'UnluckyDevjr | 04:14 | -',
    ].join('\n');
    expect(parseNamesFromLog(log)).toEqual(['Soggy Stone', 'UnluckyDevjr']);
  });

  it('dedupes the same RSN across sections', () => {
    const log = [
      'Name | Time | Late',
      'Pjylsen | 62:27 | -',
      'Name | Time | Late',
      'pjylsen | 01:00 | -',
    ].join('\n');
    expect(parseNamesFromLog(log)).toEqual(['Pjylsen']);
  });

  it('keeps hyphenated RSNs in Group attendance lines', () => {
    const log = [
      'Group attendance (3)',
      'T-Pain - 71:22',
      'y u m e - 20:01',
      'Iron Suhu - 1:09:34',
    ].join('\n');
    expect(parseNamesFromLog(log)).toEqual(['T-Pain', 'y u m e', 'Iron Suhu']);
  });

  it('parses dash-duration lines even when the Group attendance header is missing', () => {
    const log = ['T-Pain - 71:22', 'SackStack - 70:03', 'Thanks for coming!'].join('\n');
    expect(parseNamesFromLog(log)).toEqual(['T-Pain', 'SackStack']);
  });

  it('accepts Player|Time|Late headers and h:mm:ss cells', () => {
    const log = [
      'Player | Time | Late',
      'DoctorQuest | 1:14:47 | -',
      'Almanzlk | 64:19 | 06:34',
    ].join('\n');
    expect(parseNamesFromLog(log)).toEqual(['DoctorQuest', 'Almanzlk']);
  });
});

describe('normalizeAttendanceLogText', () => {
  it('normalizes fancy pipes and newlines', () => {
    expect(normalizeAttendanceLogText('A\r\nB│C')).toContain('B|C');
  });
});

describe('parseDurationFromLog', () => {
  it('reads event duration', () => {
    expect(parseDurationFromLog(PLUGIN_SAMPLE)).toBe('74:47');
  });
});

describe('buildParserOutput', () => {
  it('matches the events-team paste format without Event Host', () => {
    const output = buildParserOutput({
      eventName: 'Karambwan Restock',
      eventTime: '20:00',
      eventNotes: '',
      names: ['3175', 'BAZ00KA BILL', 'Chopper 0P'],
    });

    expect(output).toBe(
      [
        'Event Name:',
        'Karambwan Restock',
        '',
        'Event Time:',
        '8:00 PM',
        '',
        'Notes:',
        'N/A',
        '',
        'Attendance:',
        '3175, BAZ00KA BILL, Chopper 0P',
      ].join('\n'),
    );
    expect(output).not.toContain('Event Host');
  });
});

describe('formatEventTime', () => {
  it('formats 24h input as 12h', () => {
    expect(formatEventTime('20:00')).toBe('8:00 PM');
    expect(formatEventTime('')).toBe('N/A');
  });
});
