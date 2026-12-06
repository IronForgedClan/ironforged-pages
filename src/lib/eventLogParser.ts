/**
 * Parsing helpers for the staff Event Parser (Discord attendance logs → paste + DB).
 *
 * Intentionally multi-pass and format-tolerant: RuneLite / Discord copy can include
 * code fences, empty "Hosted by:", Present Members + Below Threshold tables, fancy
 * pipes, and odd whitespace. We never bail after the first partial match.
 */

/** Values that look like log labels/metadata, not a real host RSN. */
const REJECTED_HOST_VALUES =
  /^(n\/a|none|unknown|tbd|event\s+duration|event\s+time|event\s+name|event\s+host|hosted\s+by|notes|attendance|duration|present\s+members|below\s+threshold|name|time|late)\b/i;

/** Table header variants seen in the wild (optional trailing columns). */
const TABLE_HEADER_RE = /^(?:name|player|rsn)\s*\|\s*time\s*\|\s*late\b/i;

/** mm:ss or h:mm:ss attendance durations. */
const DURATION_RE = /^\d{1,5}:\d{2}(?::\d{2})?$/;

/** Structured parse result for UI + audits. */
type AttendanceLogParseResult = {
  names: string[];
  host: string;
  duration: string;
  /** Which strategies contributed names. */
  strategies: string[];
  warnings: string[];
};

/**
 * Formats a 24-hour time value into 12-hour display text.
 *
 * @param time - Html time input value.
 * @returns Formatted display time.
 */
export function formatEventTime(time: string): string {
  if (!time) return 'N/A';
  const [hours, minutes] = time.split(':').map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return 'N/A';
  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours % 12 || 12;
  return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
}

/**
 * Local calendar date as YYYY-MM-DD (not UTC — evening US events stay on the same day).
 *
 * @param date - Source date (defaults to now).
 * @returns Local date string.
 */
export function getLocalTodayString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Normalizes Discord / OS clipboard quirks before parsing.
 *
 * @param text - Raw pasted log.
 * @returns Cleaner plain text.
 */
export function normalizeAttendanceLogText(text: string): string {
  return String(text ?? '')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\u00A0\u202F\u2007]/g, ' ')
    .replace(/[│┃丨︱｜¦]/g, '|')
    .replace(/[–—]/g, '-')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .trim();
}

/**
 * Dedupes names case-insensitively while preserving first-seen spelling/order.
 *
 * @param names - Candidate names.
 */
function uniqueNames(names: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of names) {
    const name = raw.replace(/\s+/g, ' ').trim();
    if (!name) continue;
    if (REJECTED_HOST_VALUES.test(name)) continue;
    if (/^-+$/.test(name)) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}

/**
 * True when a line looks like an attendance table header.
 */
function isTableHeader(line: string): boolean {
  return TABLE_HEADER_RE.test(line.trim());
}

/**
 * True when a line should stop table row collection.
 */
function isTableStopLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (/^```/.test(trimmed)) return true;
  if (/^thanks\b/i.test(trimmed)) return true;
  if (/^(present\s+members|below\s+threshold)\b/i.test(trimmed)) return true;
  if (/^(hosted\s+by|event\s+host|event\s+duration|group\s+attendance)\b/i.test(trimmed)) {
    return true;
  }
  return false;
}

/**
 * Parses pipe-table rows starting after a header line index.
 *
 * @param lines - Full log lines.
 * @param headerIndex - Index of the Name|Time|Late header.
 * @returns Names collected until the next section/fence.
 */
function parsePipeTableRows(lines: string[], headerIndex: number): string[] {
  const names: string[] = [];
  for (let i = headerIndex + 1; i < lines.length; i += 1) {
    const line = lines[i] ?? '';
    const trimmed = line.trim();
    if (!trimmed) {
      // Blank line inside a table is common; keep scanning a little, but stop on
      // two blanks in a row handled by stop-line checks on following content.
      continue;
    }
    if (/^-+$/.test(trimmed)) continue;
    if (isTableHeader(trimmed)) continue;
    if (isTableStopLine(trimmed)) break;

    // name | time | late   OR   name | mm:ss | -   OR   name | h:mm:ss | -
    const pipeMatch = trimmed.match(/^(.+?)\s*\|\s*([^|]*?)\s*(?:\||$)/);
    if (!pipeMatch) continue;
    const candidate = (pipeMatch[1] || '').trim();
    const timeCell = (pipeMatch[2] || '').trim();
    // Prefer rows that look like attendance (time cell is duration or dash).
    if (timeCell && !/^(-|–|—)$/.test(timeCell) && !DURATION_RE.test(timeCell)) {
      // Still accept if the row clearly contains a duration somewhere.
      if (!/\d{1,5}:\d{2}(?::\d{2})?/.test(trimmed)) continue;
    }
    if (!candidate || /^(name|player|rsn)$/i.test(candidate)) continue;
    names.push(candidate);
  }
  return names;
}

/**
 * Splits a `Name - duration` line the same way the RuneLite panel does
 * (`lastIndexOf(" - ")`) so RSNs like "T-Pain" survive.
 *
 * @param line - Single attendance line.
 * @returns Name or null.
 */
function nameFromDashDurationLine(line: string): string | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.includes('|')) return null;
  const dashIdx = trimmed.lastIndexOf(' - ');
  if (dashIdx < 1) return null;
  const name = trimmed.slice(0, dashIdx).trim();
  const duration = trimmed.slice(dashIdx + 3).trim();
  if (!name || !DURATION_RE.test(duration)) return null;
  if (/^(group\s+attendance|no\s+players)\b/i.test(name)) return null;
  return name;
}

/**
 * Collects names from every Name|Time|Late table in the log.
 *
 * @param text - Normalized log text.
 */
function parseAllPipeTables(text: string): string[] {
  const lines = text.split('\n');
  const names: string[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (!isTableHeader(lines[i] ?? '')) continue;
    names.push(...parsePipeTableRows(lines, i));
  }
  return names;
}

/**
 * Parses "Group attendance (N)" / "name - mm:ss" blocks.
 *
 * @param text - Normalized log text.
 */
function parseGroupAttendance(text: string): string[] {
  const names: string[] = [];
  const groupAttendanceRegex = /group\s+attendance\s*\(\d+\)/i;
  const groupMatch = groupAttendanceRegex.exec(text);
  // Prefer the dedicated block when present; otherwise scan the whole log for
  // `Name - mm:ss` lines (clipboard sometimes drops the header).
  const slice = groupMatch ? text.slice(groupMatch.index + groupMatch[0].length) : text;
  const lines = slice.split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (/^```/.test(trimmed) || /^thanks\b/i.test(trimmed)) {
      if (groupMatch) break;
      continue;
    }
    if (
      groupMatch &&
      /^(hosted\s+by|event\s+host|event\s+duration|present\s+members|below\s+threshold)\b/i.test(
        trimmed,
      )
    ) {
      break;
    }
    if (/^group\s+attendance\b/i.test(trimmed)) continue;
    if (/^no\s+players\b/i.test(trimmed)) continue;
    const candidate = nameFromDashDurationLine(trimmed);
    if (candidate) names.push(candidate);
  }
  return names;
}

/**
 * Last-resort: lines that look like `RSN  mm:ss` under Present/Below sections.
 *
 * @param text - Normalized log text.
 */
function parseLooseDurationLines(text: string): string[] {
  const names: string[] = [];
  const lines = text.split('\n');
  let inAttendanceBlock = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (/^(present\s+members|below\s+threshold|group\s+attendance)\b/i.test(trimmed)) {
      inAttendanceBlock = true;
      continue;
    }
    if (/^thanks\b/i.test(trimmed) || /^hosted\s+by\b/i.test(trimmed)) {
      inAttendanceBlock = false;
      continue;
    }
    if (!inAttendanceBlock) continue;
    if (isTableHeader(trimmed) || /^-+$/.test(trimmed) || /^```/.test(trimmed)) continue;
    if (trimmed.includes('|')) continue;
    const fromDash = nameFromDashDurationLine(trimmed);
    if (fromDash) {
      names.push(fromDash);
      continue;
    }
    const match = trimmed.match(
      /^([A-Za-z0-9][A-Za-z0-9 _\-']{0,20}?)\s+\d{1,5}:\d{2}(?::\d{2})?$/,
    );
    if (match?.[1]) names.push(match[1].trim());
  }
  return names;
}

/**
 * Extracts player names from common attendance log formats.
 *
 * @param text - Raw log content pasted by staff.
 * @returns Parsed player names (unique, stable order).
 */
export function parseNamesFromLog(text: string): string[] {
  return parseAttendanceLog(text).names;
}

/**
 * Full attendance-log parse with host/duration/diagnostics.
 *
 * @param text - Raw log content pasted by staff.
 */
export function parseAttendanceLog(text: string): AttendanceLogParseResult {
  const normalized = normalizeAttendanceLogText(text);
  const warnings: string[] = [];
  const strategies: string[] = [];

  if (!normalized) {
    return { names: [], host: '', duration: '', strategies, warnings: ['Empty log'] };
  }

  const fromTables = parseAllPipeTables(normalized);
  if (fromTables.length) strategies.push('pipe_tables');

  const fromGroup = parseGroupAttendance(normalized);
  if (fromGroup.length) strategies.push('group_attendance');

  const loose = parseLooseDurationLines(normalized);
  if (loose.length) strategies.push('loose_duration_lines');

  // Merge every strategy — some pastes mix pipe tables with dash-duration lines.
  const names = uniqueNames([...fromTables, ...fromGroup, ...loose]);

  if (names.length === 0) {
    warnings.push('No player names matched known attendance formats');
  }

  const host = parseHostFromLog(normalized);
  const duration = parseDurationFromLog(normalized);

  if (/^hosted\s+by\s*:\s*$/im.test(normalized) && !host) {
    warnings.push('Hosted by was present but empty');
  }

  return { names, host, duration, strategies, warnings };
}

/**
 * Reads Event Duration from the log when present.
 *
 * @param text - Raw or normalized log.
 */
export function parseDurationFromLog(text: string): string {
  const normalized = normalizeAttendanceLogText(text);
  const match = normalized.match(/^event\s+duration\s*:\s*(\d{1,3}:\d{2})\s*$/im);
  return match?.[1] ? match[1] : '';
}

/**
 * Attempts to extract event host from raw attendance logs.
 * Only accepts a same-line value after Host/FC labels so the next log line
 * (e.g. "Event Duration: 00:02") is never treated as the host.
 *
 * @param text - Raw log content pasted by staff.
 * @returns Parsed host value or empty string.
 */
export function parseHostFromLog(text: string): string {
  const normalized = normalizeAttendanceLogText(text);
  const patterns = [
    /^event\s+host(?:ed)?\s*(?:by)?\s*:\s*(\S[^\n|]*)$/im,
    /^host(?:ed)?\s*(?:by)?\s*:\s*(\S[^\n|]*)$/im,
    /\bfc\s*:\s*(\S[^\n|]*)/i,
    /\bhosted\s+by\s+(\S[^\n|]*)/i,
  ];

  for (const pattern of patterns) {
    const match = normalized.match(pattern);
    if (!match?.[1]) continue;
    const candidate = match[1].trim();
    if (!candidate) continue;
    if (REJECTED_HOST_VALUES.test(candidate)) continue;
    if (/^\d{1,3}:\d{2}\b/.test(candidate)) continue;
    return candidate;
  }

  return '';
}

/**
 * Builds the Discord paste block. Host is kept as a form/DB field only — it is not
 * included in the copy output (events-team paste format).
 *
 * @param details - Parsed/entered event fields.
 * @returns Formatted paste text.
 */
export function buildParserOutput(details: {
  eventName: string;
  eventTime: string;
  eventNotes: string;
  names: string[];
}): string {
  if (details.names.length === 0) {
    return 'Parsed output will appear here...';
  }
  return [
    'Event Name:',
    details.eventName.trim() || 'Unnamed Event',
    '',
    'Event Time:',
    formatEventTime(details.eventTime),
    '',
    'Notes:',
    details.eventNotes.trim() || 'N/A',
    '',
    'Attendance:',
    details.names.join(', '),
  ].join('\n');
}
