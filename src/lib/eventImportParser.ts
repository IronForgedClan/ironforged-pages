/**
 * Event bulk-import parser.
 *
 * Turns pasted JSON (produced by the Discord events-log plugin) into a normalized,
 * reviewable list of events that staff can selectively commit to the attendance
 * record. The exact plugin JSON shape is still being finalized, so this parser is
 * intentionally tolerant: it accepts several common key spellings and container
 * shapes and surfaces per-event warnings rather than throwing.
 *
 * ADAPT HERE when the final plugin format is known — see EVENT_KEY_ALIASES /
 * ATTENDEE_KEY_ALIASES / the container detection in {@link parseEventsJson}.
 */

/** A single normalized event ready for review + import. */
export interface ParsedEvent {
  /** Stable client-side id used for selection and list keys. */
  id: string;
  /** Event name/title. May be empty if the source omitted it. */
  name: string;
  /** Best-effort event date in YYYY-MM-DD form. Empty when it could not be parsed. */
  date: string;
  /** Event host / hosted-by, if present. */
  host: string;
  /** Attendee display names (RSNs). De-duplicated, order preserved. */
  attendees: string[];
  /** Optional free-form notes carried from the source. */
  notes: string;
  /** Non-fatal issues detected while normalizing this event. */
  warnings: string[];
  /** The original source object, retained for debugging/inspection. */
  raw: unknown;
}

/** Result of parsing a raw JSON payload. */
interface ParseResult {
  events: ParsedEvent[];
  /** Top-level (payload-wide) errors, e.g. invalid JSON. */
  errors: string[];
}

// Candidate keys for each field, in priority order. Extend these as the plugin
// format solidifies rather than rewriting the extraction logic.
const EVENT_NAME_KEYS = ['eventName', 'event_name', 'name', 'title', 'event'];
// Free-form time fields that may embed an explicit MM/DD/YYYY date; checked
// before the ISO timestamp so an author-stated date wins over the post time.
const EVENT_TIME_KEYS = ['eventTime', 'event_time', 'when', 'time'];
// Reliable machine dates, used when no explicit date is embedded in the time text.
const EVENT_DATE_KEYS = [
  'date',
  'timestamp',
  'startTime',
  'start_time',
  'start',
  'createdAt',
  'created_at',
];
// No dedicated host field in the plugin export — the log author is the host.
// `authorNick` is the Discord server nickname (the member's RSN), so it wins
// over the global name / username fallbacks.
const EVENT_HOST_KEYS = [
  'host',
  'hostedBy',
  'hosted_by',
  'postedBy',
  'posted_by',
  'authorNick',
  'authorGlobalName',
  'authorUsername',
  'fc',
  'owner',
];
const EVENT_NOTES_KEYS = ['notes', 'note', 'description', 'desc'];
const ATTENDEE_LIST_KEYS = [
  'attendance',
  'attendees',
  'names',
  'players',
  'participants',
  'members',
  'roster',
];
// When attendee entries are objects, pull the display name from these keys.
const ATTENDEE_NAME_KEYS = ['rsn', 'name', 'displayName', 'display_name', 'username', 'player'];
// When the events array is nested under a wrapper object, look here.
const EVENT_CONTAINER_KEYS = ['events', 'data', 'results', 'items', 'records'];

/**
 * Returns the first non-empty string found among the given keys of an object.
 *
 * @param source - Candidate object (already validated as a record).
 * @param keys - Keys to check, in priority order.
 * @returns The trimmed string value, or an empty string when none match.
 */
function pickString(source: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  }
  return '';
}

/**
 * Normalizes a variety of date representations into YYYY-MM-DD.
 *
 * Accepts ISO strings, epoch seconds/millis, and common locale forms. Returns an
 * empty string when the value cannot be confidently parsed (the UI then lets the
 * user fill it in manually).
 *
 * @param value - Raw date-ish value from the source event.
 * @returns YYYY-MM-DD string, or empty string when unparseable.
 */
function normalizeDate(value: unknown): string {
  if (value == null) return '';

  if (typeof value === 'string') {
    const trimmed = value.trim();

    // Date-only YYYY-MM-DD: trust it verbatim (no timezone shifting).
    const dateOnly = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dateOnly) return `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}`;

    // US-style MM/DD/YYYY or M/D/YYYY.
    const usMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (usMatch) {
      const month = usMatch[1].padStart(2, '0');
      const day = usMatch[2].padStart(2, '0');
      return `${usMatch[3]}-${month}-${day}`;
    }

    // Full ISO datetime (e.g. the post timestamp): convert to the viewer's
    // local calendar date, since a late-evening US event is logged after
    // midnight UTC and would otherwise land on the wrong day.
    if (/\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
      const parsedIso = new Date(trimmed);
      if (!Number.isNaN(parsedIso.getTime())) return toIsoDate(parsedIso);
    }
  }

  // Epoch seconds or milliseconds.
  const asNumber = typeof value === 'number' ? value : Number(value);
  if (Number.isFinite(asNumber) && asNumber > 0) {
    const millis = asNumber < 1e12 ? asNumber * 1000 : asNumber;
    const fromEpoch = new Date(millis);
    if (!Number.isNaN(fromEpoch.getTime())) return toIsoDate(fromEpoch);
  }

  // Last resort: let Date try to parse it.
  if (typeof value === 'string') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return toIsoDate(parsed);
  }

  return '';
}

/**
 * Resolves the best-effort event date for a source record.
 *
 * Prefers an explicit MM/DD/YYYY embedded in a free-form time field (the author
 * stated the real event day), then falls back to reliable machine date fields
 * such as the ISO post timestamp.
 *
 * @param source - Candidate event object.
 * @returns YYYY-MM-DD date, or empty string when none could be resolved.
 */
function resolveEventDate(source: Record<string, unknown>): string {
  for (const key of EVENT_TIME_KEYS) {
    const raw = source[key];
    if (typeof raw !== 'string') continue;
    const explicit = raw.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (explicit) {
      const month = explicit[1].padStart(2, '0');
      const day = explicit[2].padStart(2, '0');
      return `${explicit[3]}-${month}-${day}`;
    }
  }

  const rawDate = EVENT_DATE_KEYS.map((key) => source[key]).find((value) => value != null);
  return normalizeDate(rawDate);
}

/**
 * Formats a Date as YYYY-MM-DD in local time.
 *
 * @param date - Source date.
 * @returns YYYY-MM-DD string.
 */
function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Some Discord plugin exports paste the attendance template into `eventName`, e.g.
 * `"Daily Chores\n\nEvent Host:\nN/A"` or `"Zulrah\n\nEvent Host:\nBo2"`. When the UI
 * collapses whitespace that becomes `Daily ChoresEvent Host:N/A`. Strip the template
 * trailer and prefer a real embedded host over `N/A`.
 *
 * @param name - Raw event name from the export.
 * @param host - Host already resolved from author/host keys.
 * @returns Cleaned name plus best host.
 */
export function sanitizeEventNameAndHost(
  name: string,
  host: string,
): { name: string; host: string } {
  const rawName = String(name || '').trim();
  if (!rawName) return { name: '', host: String(host || '').trim() };

  // Split on the first "Event Host:" label (plugin template). Also stop the name if later
  // template sections (Event Time / Notes / Attendance) were glued into the same field.
  const hostSplit = rawName.split(/\bEvent\s*Host\s*:\s*/i);
  let cleanName = (hostSplit[0] || '').trim();
  let embeddedHost = '';

  if (hostSplit.length > 1) {
    const afterHost = hostSplit.slice(1).join('Event Host:').trim();
    // Host is the first line / token before the next template section.
    const hostToken = afterHost
      .split(/\bEvent\s*(?:Time|Name|Notes?|Attendance)\s*:/i)[0]
      .split(/[\n\r]+/)[0]
      .trim();
    if (hostToken && !/^n\/?a$/i.test(hostToken)) {
      embeddedHost = hostToken;
    }
  }

  // If "Event Time:" (etc.) leaked into the name without an Event Host block, cut there too.
  cleanName = cleanName.split(/\bEvent\s*(?:Time|Notes?|Attendance)\s*:/i)[0].trim();

  const resolvedHost = embeddedHost || String(host || '').trim();
  return { name: cleanName, host: resolvedHost };
}

/**
 * Extracts attendee display names from an event object.
 *
 * Handles three shapes: an array of strings, an array of objects
 * (`[{ rsn: "Name" }]`), and a single delimited string
 * (`"Name A, Name B"`, optionally prefixed with a `Group attendance (N)`
 * header). Names are trimmed, internal whitespace is collapsed, and the result
 * is de-duplicated case-insensitively while preserving first-seen order.
 *
 * @param source - Candidate event object.
 * @returns De-duplicated attendee names.
 */
function extractAttendees(source: Record<string, unknown>): string[] {
  let raw: unknown = null;
  for (const key of ATTENDEE_LIST_KEYS) {
    const value = source[key];
    if (Array.isArray(value) || (typeof value === 'string' && value.trim())) {
      raw = value;
      break;
    }
  }

  const rawEntries: unknown[] = [];
  if (Array.isArray(raw)) {
    rawEntries.push(...raw);
  } else if (typeof raw === 'string') {
    // Drop the "Group attendance (21)" header the runelite plugin prepends,
    // then split the roster on commas and newlines.
    const cleaned = raw.replace(/group attendance\s*\(\s*\d+\s*\)/i, ' ');
    rawEntries.push(...cleaned.split(/[,\n\r]+/));
  }

  const seen = new Set<string>();
  const names: string[] = [];
  for (const entry of rawEntries) {
    let name = '';
    if (typeof entry === 'string') {
      name = entry.trim().replace(/\s+/g, ' ');
    } else if (entry && typeof entry === 'object') {
      name = pickString(entry as Record<string, unknown>, ATTENDEE_NAME_KEYS);
    }
    if (!name) continue;
    const dedupeKey = name.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    names.push(name);
  }
  return names;
}

/**
 * Locates the array of raw event objects within an arbitrary parsed payload.
 *
 * @param payload - The parsed JSON value.
 * @returns An array of candidate event records (possibly empty).
 */
function findEventArray(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;

  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    for (const key of EVENT_CONTAINER_KEYS) {
      if (Array.isArray(record[key])) return record[key] as unknown[];
    }
    // A single event object (has any recognizable event key) — wrap it.
    const looksLikeEvent =
      EVENT_NAME_KEYS.some((key) => key in record) ||
      ATTENDEE_LIST_KEYS.some((key) => key in record);
    if (looksLikeEvent) return [record];
  }

  return [];
}

/**
 * Normalizes a single raw event record into a {@link ParsedEvent}.
 *
 * @param raw - The raw event value from the payload.
 * @param index - Position in the source array (used for the stable id + warnings).
 * @returns A normalized, review-ready event.
 */
function normalizeEvent(raw: unknown, index: number): ParsedEvent {
  const warnings: string[] = [];

  if (!raw || typeof raw !== 'object') {
    return {
      id: `evt-${index}`,
      name: '',
      date: '',
      host: '',
      attendees: [],
      notes: '',
      warnings: ['Entry was not an object and could not be read.'],
      raw,
    };
  }

  const source = raw as Record<string, unknown>;
  const date = resolveEventDate(source);
  const notes = pickString(source, EVENT_NOTES_KEYS);
  const attendees = extractAttendees(source);
  const { name, host } = sanitizeEventNameAndHost(
    pickString(source, EVENT_NAME_KEYS),
    pickString(source, EVENT_HOST_KEYS),
  );

  if (!name) warnings.push('No event name found — set one before importing.');
  if (!date) warnings.push('No valid date found — set one before importing.');
  if (attendees.length === 0) warnings.push('No attendees found in this entry.');

  return {
    id: `evt-${index}`,
    name,
    date,
    host,
    attendees,
    notes,
    warnings,
    raw,
  };
}

/**
 * Parses a raw JSON string of events into a normalized, reviewable result.
 *
 * @param rawText - The pasted JSON payload.
 * @returns Parsed events plus any top-level errors.
 */
export function parseEventsJson(rawText: string): ParseResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { events: [], errors: ['Paste some event JSON to parse.'] };
  }

  let payload: unknown;
  try {
    payload = JSON.parse(trimmed);
  } catch (parseError) {
    const detail = parseError instanceof Error ? parseError.message : 'Unknown error';
    return { events: [], errors: [`Invalid JSON: ${detail}`] };
  }

  const rawEvents = findEventArray(payload);
  if (rawEvents.length === 0) {
    return {
      events: [],
      errors: [
        'No events found. Expected an array of events, or an object containing an ' +
          `"events" array. Recognized container keys: ${EVENT_CONTAINER_KEYS.join(', ')}.`,
      ],
    };
  }

  const events = rawEvents.map((raw, index) => normalizeEvent(raw, index));
  return { events, errors: [] };
}
