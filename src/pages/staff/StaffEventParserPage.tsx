/**
 * /staff/events/parser: turns a pasted event log into Discord-ready text and saves the
 * attendance. Events team, staff rank and up (staff.events.parser).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { StaffButton } from '@/components/staff/StaffButton';
import { StaffSheet } from '@/components/staff/StaffSheet';
import { staffSurface } from '@/components/staff/staffTheme';
import { useAuth } from '@/contexts/AuthContext';
import { API_URLS } from '@/lib/api-config';
import { jsonAuthHeaders } from '@/lib/apiClient';
import { auditBeacon } from '@/lib/auditBeacon';
import { buildParserOutput, getLocalTodayString, parseAttendanceLog } from '@/lib/eventLogParser';
import { Check, Copy, LogIn, Users } from 'lucide-react';

/**
 * Copies text while the click is still a user gesture.
 * Falls back to a hidden textarea when Clipboard API is unavailable/denied.
 *
 * @param text - Plain text to place on the clipboard.
 */
async function copyTextToClipboard(text: string): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Fall through — common after an await that burns user activation.
    }
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  textarea.style.top = '0';
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(textarea);
  if (!ok) {
    throw new Error('Clipboard copy failed');
  }
}

/**
 * Staff-native event parser — copy Discord-ready output and save attendance.
 *
 * @returns Event parser page for events-team workflows.
 */
export function StaffEventParserPage() {
  const { user, clanMember, login, loading: authLoading, hasPermission } = useAuth();
  const canSaveAttendance = hasPermission('edit_cruddy') || hasPermission('is_events_team_member');

  const [eventName, setEventName] = useState('');
  const [eventHost, setEventHost] = useState('');
  const [eventDate, setEventDate] = useState(getLocalTodayString);
  const [eventTime, setEventTime] = useState('');
  const [eventNotes, setEventNotes] = useState('');
  const [logText, setLogText] = useState('');
  const [names, setNames] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedForExtraction, setSavedForExtraction] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  /** Blocks duplicate bulk inserts from double-clicks before React re-renders. */
  const saveInFlightRef = useRef(false);
  const hasSavedRef = useRef(false);
  const openedAuditRef = useRef(false);
  const outputTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!user || openedAuditRef.current) return;
    openedAuditRef.current = true;
    auditBeacon('event_parser_open');
  }, [user]);

  const output = useMemo(
    () =>
      buildParserOutput({
        eventName,
        eventTime,
        eventNotes,
        names,
      }),
    [eventName, eventNotes, eventTime, names],
  );

  /**
   * Parses log text and updates result data.
   *
   * @param rawLog - Optional log override (defaults to current textarea).
   */
  function handleExtract(rawLog: string = logText): void {
    const parsed = parseAttendanceLog(rawLog);
    setNames(parsed.names);
    // Always replace — otherwise a previous bad auto-detect (e.g. "Event Duration") sticks.
    setEventHost(parsed.host);
    hasSavedRef.current = false;
    setSavedForExtraction(false);

    auditBeacon('event_parser_extract', {
      nameCount: parsed.names.length,
      strategies: parsed.strategies,
      hasHost: Boolean(parsed.host),
      duration: parsed.duration || null,
      warningCount: parsed.warnings.length,
    });

    if (parsed.names.length === 0) {
      const detail = parsed.warnings[0] ? ` ${parsed.warnings[0]}.` : '';
      setMessage(`No names found.${detail} Check the log format.`);
      return;
    }

    const bits = [`Found ${parsed.names.length} player${parsed.names.length === 1 ? '' : 's'}`];
    if (parsed.duration) bits.push(`duration ${parsed.duration}`);
    if (!parsed.host) bits.push('host blank — enter manually if needed');
    setMessage(`${bits.join(' · ')}.`);
  }

  /**
   * Saves parsed names into the attendance database.
   *
   * Uses a sync in-flight lock so double-clicks cannot fire two bulk inserts.
   * After a successful save, further clicks are no-ops until the log is
   * re-extracted (or the date changes).
   *
   * @returns Whether the save succeeded.
   */
  async function saveAttendance(): Promise<boolean> {
    if (!canSaveAttendance || names.length === 0) {
      return false;
    }
    if (saveInFlightRef.current) {
      return false;
    }
    if (hasSavedRef.current) {
      return true;
    }

    saveInFlightRef.current = true;
    setSaving(true);

    const stagingToken = localStorage.getItem('staging_auth_token');
    const fallbackHost = clanMember?.rsn || user?.global_name || user?.username || '';
    const hostToSave = eventHost.trim() || fallbackHost;
    const dateToSave = /^\d{4}-\d{2}-\d{2}$/.test(eventDate) ? eventDate : getLocalTodayString();
    try {
      const headers = jsonAuthHeaders();
      const body = JSON.stringify({
        names,
        event: eventName.trim() || 'Unknown Event',
        date: dateToSave,
        host: hostToSave || undefined,
      });
      let response = await fetch(`${API_URLS.ATTENDANCE}/attendance/bulk`, {
        method: 'POST',
        credentials: 'include',
        headers,
        body,
      });
      // Staging bearer can go stale while the cookie/session is still valid.
      if (response.status === 401 && stagingToken) {
        response = await fetch(`${API_URLS.ATTENDANCE}/attendance/bulk`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body,
        });
      }
      const payload = await response.json().catch(() => ({}));
      if (response.ok) {
        hasSavedRef.current = true;
        setSavedForExtraction(true);
        return true;
      }
      setMessage(String(payload?.error || `Attendance save failed (HTTP ${response.status}).`));
      return false;
    } catch {
      setMessage('Attendance save failed — network error.');
      return false;
    } finally {
      saveInFlightRef.current = false;
      setSaving(false);
    }
  }

  /**
   * Copies parser output first (while the click is still a user gesture), then
   * saves attendance when permitted.
   */
  async function handleCopy(): Promise<void> {
    if (names.length === 0 || saveInFlightRef.current) return;

    const textToCopy = output;
    let copyOk = false;
    try {
      await copyTextToClipboard(textToCopy);
      copyOk = true;
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      copyOk = false;
      outputTextareaRef.current?.focus();
      outputTextareaRef.current?.select();
    }

    let saveOk: boolean | null = null;
    if (canSaveAttendance) {
      saveOk = await saveAttendance();
    }

    auditBeacon('event_parser_copy', {
      nameCount: names.length,
      eventName: eventName.trim() || null,
      eventDate,
      savedAttendance: saveOk,
      clipboardError: !copyOk,
    });

    if (!copyOk && saveOk === false) {
      setMessage(
        'Could not copy to clipboard, and attendance save failed. Select Output and press Ctrl+C.',
      );
    } else if (!copyOk && saveOk === true) {
      setMessage('Attendance saved, but clipboard was blocked. Output is selected — press Ctrl+C.');
    } else if (!copyOk) {
      setMessage(
        'Could not copy to clipboard — browser blocked it. Output is selected — press Ctrl+C.',
      );
    } else if (saveOk === false) {
      setMessage(`Copied ${names.length} names. Attendance save failed.`);
    } else if (saveOk === true) {
      setMessage(`Copied ${names.length} names and saved attendance.`);
    } else {
      setMessage(`Copied ${names.length} names to clipboard.`);
    }
  }

  if (!authLoading && !user) {
    return (
      <div className={staffSurface.page}>
        <StaffSheet title="Sign in required">
          <StaffButton variant="primary" onClick={login}>
            <LogIn className="h-4 w-4" />
            Sign in with Discord
          </StaffButton>
        </StaffSheet>
      </div>
    );
  }

  const messageIsError =
    Boolean(message) && /fail|error|no names|could not copy/i.test(message ?? '');
  const messageIsSuccess =
    Boolean(message) && /saved|copied|found \d+/i.test(message ?? '') && !messageIsError;

  return (
    <div className={staffSurface.page}>
      {message && (
        <div
          className={`border p-3 text-sm ${
            messageIsError
              ? 'border-[#f07178] bg-[#f07178]/10 text-[#f07178]'
              : messageIsSuccess
                ? 'border-[#3dba7a] bg-[#3dba7a]/10 text-[#3dba7a]'
                : 'border-[#5c4037] bg-[#0e0c0a] text-[#b9a89a]'
          }`}
        >
          {message}
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-2">
        <StaffSheet title="Event Details">
          <div className="space-y-3">
            <div className="grid gap-3 md:grid-cols-2">
              <input
                value={eventName}
                onChange={(event) => setEventName(event.target.value)}
                className={staffSurface.input}
                placeholder="Event name"
              />
              <input
                value={eventHost}
                onChange={(event) => setEventHost(event.target.value)}
                className={staffSurface.input}
                placeholder="Event host (for attendance DB; not in copy output)"
              />
              <input
                type="date"
                value={eventDate}
                onChange={(event) => {
                  setEventDate(event.target.value);
                  hasSavedRef.current = false;
                  setSavedForExtraction(false);
                }}
                className={staffSurface.input}
              />
              <input
                type="time"
                value={eventTime}
                onChange={(event) => setEventTime(event.target.value)}
                className={staffSurface.input}
              />
            </div>
            <textarea
              value={eventNotes}
              onChange={(event) => setEventNotes(event.target.value)}
              rows={2}
              className={`${staffSurface.input} min-h-[80px]`}
              placeholder="Event notes (optional)"
            />
            <div className="border-t border-[#5c4037] pt-3">
              <p className="mb-2 text-sm text-[#b9a89a]">Attendance Log</p>
              <textarea
                value={logText}
                onChange={(event) => setLogText(event.target.value)}
                onPaste={(event) => {
                  const pasted = event.clipboardData?.getData('text');
                  if (!pasted?.trim()) return;
                  event.preventDefault();
                  setLogText(pasted);
                  handleExtract(pasted);
                }}
                rows={12}
                className={`${staffSurface.input} min-h-[240px]`}
                placeholder="Paste attendance log here (auto-extracts on paste)..."
              />
            </div>
            <StaffButton
              variant="primary"
              onClick={() => handleExtract()}
              disabled={!logText.trim()}
              className="w-full"
            >
              <Users className="h-4 w-4" />
              Extract Names
            </StaffButton>
          </div>
        </StaffSheet>

        <StaffSheet
          title="Output"
          description="Copy Output pastes Discord-ready text and writes attendance."
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#b9a89a]">Detected players</span>
              <span className="staff-stamp border-[#5c4037] text-[#e8a060]">{names.length}</span>
            </div>
            <textarea
              ref={outputTextareaRef}
              value={output}
              readOnly
              rows={14}
              className={`${staffSurface.input} min-h-[320px]`}
            />
            <StaffButton
              variant="primary"
              onClick={() => void handleCopy()}
              disabled={names.length === 0 || saving}
              className="w-full"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {saving ? 'Saving…' : copied ? 'Copied!' : 'Copy Output'}
            </StaffButton>
            {savedForExtraction ? (
              <p className="text-xs text-[#7d6c60]">
                Attendance already saved for this extraction. Re-extract the log (or change the
                date) to save again. Copy still works.
              </p>
            ) : null}
            {!canSaveAttendance && (
              <p className="text-xs text-[#e8a060]">
                You can still copy output, but saving requires Events Team or `edit_cruddy`.
              </p>
            )}
          </div>
        </StaffSheet>
      </div>
    </div>
  );
}
