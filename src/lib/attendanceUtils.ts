/**
 * Attendance helpers for the staff attendance pages: group keys, player input splitting,
 * duplicates, payouts.
 */
/**
 * Minimal attendance row shape used by utility helpers.
 */
interface AttendanceDedupRecord {
  id: number;
  name: string;
  event: string | null;
  date: string;
  host?: string | null;
}

/**
 * Builds a stable event/date grouping key.
 *
 * @param eventName - Event name.
 * @param date - Event date.
 * @returns Stable composite key.
 */
export function toGroupKey(eventName: string, date: string): string {
  return `${eventName}|||${date}`;
}

/**
 * Splits user-entered player input into normalized player names.
 *
 * @param input - Comma/newline separated player list.
 * @returns Trimmed non-empty player names.
 */
export function splitPlayerListInput(input: string): string[] {
  return input
    .split(/[\n,]+/g)
    .map((value) => value.trim())
    .filter(Boolean);
}

/**
 * Checks whether a date value is inside an optional range.
 *
 * @param date - Candidate date.
 * @param start - Optional inclusive start date.
 * @param end - Optional inclusive end date.
 * @returns True when date is inside provided range.
 */
export function isDateInRange(date: string, start: string, end: string): boolean {
  if (start && date < start) return false;
  if (end && date > end) return false;
  return true;
}

/**
 * Builds the canonical dedupe key for attendance rows.
 *
 * @param record - Attendance row.
 * @returns Case-insensitive composite key.
 */
function toAttendanceDedupKey(record: AttendanceDedupRecord): string {
  const normalize = (value: string | null | undefined): string =>
    String(value || '')
      .trim()
      .toLowerCase();
  return [
    normalize(record.name),
    normalize(record.event),
    normalize(record.date),
    normalize(record.host),
  ].join('|||');
}

/**
 * Finds duplicate rows while preserving oldest row (lowest id).
 *
 * @param records - Candidate rows to inspect.
 * @returns Rows identified as duplicates.
 */
export function collectDuplicateAttendanceRecords(
  records: AttendanceDedupRecord[],
): AttendanceDedupRecord[] {
  const sorted = [...records].sort((left, right) => Number(left.id || 0) - Number(right.id || 0));
  const seen = new Set<string>();
  const duplicates: AttendanceDedupRecord[] = [];
  for (const record of sorted) {
    const key = toAttendanceDedupKey(record);
    if (seen.has(key)) {
      duplicates.push(record);
      continue;
    }
    seen.add(key);
  }
  return duplicates;
}

/**
 * Returns duplicate count for a record collection.
 *
 * @param records - Candidate rows to inspect.
 * @returns Duplicate row count.
 */
export function countDuplicateAttendanceRecords(records: AttendanceDedupRecord[]): number {
  return collectDuplicateAttendanceRecords(records).length;
}

/**
 * Builds ingots payout command for one grouped event.
 *
 * @param eventName - Event label to include in reason.
 * @param attendeeNames - Attendee names from event records.
 * @returns Slash command payload.
 */
export function buildIngotsPayoutCommand(eventName: string, attendeeNames: string[]): string {
  const seen = new Set<string>();
  const uniquePlayers: string[] = [];
  for (const attendeeName of attendeeNames) {
    const name = String(attendeeName || '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    uniquePlayers.push(name);
  }
  const playersSegment = uniquePlayers.join(', ');
  const resolvedEventName = String(eventName || 'event').trim() || 'event';
  return `/add_remove_ingots players: ${playersSegment} ingots:10,000 reason:clan event - ${resolvedEventName}`;
}
