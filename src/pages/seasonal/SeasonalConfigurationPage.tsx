/**
 * Seasonal console, Event section (`/staff/seasonal/config`): the event row (id, name, status, dates,
 * Delve board size, who can see it) in one form, and the browser-only developer preview.
 * Admiral+ or the seasonal team (staff.seasonal.config).
 *
 * Works in the offseason: with no event row it says so and lets staff create one. D1 is the source of
 * truth, so sheet locators are not editable here; stored sheet values are echoed back unchanged on save.
 * Plugin and inbox relays live under Plugin (Seasonal Integration).
 */

import { useCallback, useEffect, useState } from 'react';
import { StaffButton } from '@/components/staff/StaffButton';
import { StaffSheet } from '@/components/staff/StaffSheet';
import { staffSurface } from '@/components/staff/staffTheme';
import { apiFetchWithAuthFallback as sharedApiFetch } from '@/lib/apiClient';
import {
  normalizeSeasonalVisibilityScope,
  type SeasonalVisibilityScope,
  writeCachedSeasonalVisibilityScope,
} from '@/lib/seasonalVisibilityScope';
import { readSeasonalDevPreview, writeSeasonalDevPreview } from '@/lib/seasonalDevPreview';
import { useConsoleRefresh } from '@/pages/seasonal/console/SeasonalConsoleContext';

/** JSON default for this page's calls; the shared helper adds the staging bearer and 401 retry. */
const apiFetchWithAuthFallback = (path: string, init?: RequestInit): Promise<Response> =>
  sharedApiFetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers as Record<string, string> | undefined),
    },
  });

interface EventForm {
  id: string;
  name: string;
  starts_at: string;
  ends_at: string;
  signups_open_at: string;
  signups_close_at: string;
  /** Ingots, as typed; blank means the API default (50000). */
  entry_cost_ingots: string;
  status: string;
  /** Delve board size, as typed (validated on save). */
  board_rows: string;
  board_cols: string;
  visibility: SeasonalVisibilityScope;
}

const EMPTY_EVENT: EventForm = {
  id: '',
  name: '',
  starts_at: '',
  ends_at: '',
  signups_open_at: '',
  signups_close_at: '',
  entry_cost_ingots: '',
  status: 'draft',
  board_rows: '9',
  board_cols: '15',
  visibility: 'admiral',
};

/** ISO UTC to the `datetime-local` value (browser-local wall time, minute precision). */
function isoToLocalInput(iso: unknown): string {
  const d = new Date(String(iso || ''));
  if (Number.isNaN(d.getTime())) return '';
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

/** `datetime-local` value (local wall time) back to ISO UTC; '' stays '' so the API keeps its value. */
function localInputToIso(value: string): string {
  const d = new Date(value);
  return value && !Number.isNaN(d.getTime()) ? d.toISOString() : '';
}

const labelClass = `${staffSurface.sectionCode} block`;

/**
 * Seasonal event settings (seasonal team or admiral+).
 *
 * @returns The Event section of the seasonal console.
 */
export function SeasonalConfigurationPage() {
  const refreshConsole = useConsoleRefresh();
  // null while the first config fetch is in flight; false is the normal offseason state.
  const [hasEvent, setHasEvent] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  // The full GET payload is kept so a save can echo back what this form does not edit: the PUT
  // overwrites sheet settings and caps with defaults if they are left out.
  const [configPayload, setConfigPayload] = useState<{
    event?: Record<string, unknown> | null;
    sheet_config?: unknown;
  } | null>(null);
  const [eventForm, setEventForm] = useState<EventForm>(EMPTY_EVENT);
  const [devPreview, setDevPreview] = useState(() => readSeasonalDevPreview());

  const load = useCallback(async (): Promise<void> => {
    try {
      const [res, visRes] = await Promise.all([
        apiFetchWithAuthFallback('/clan/seasonal-event/config'),
        apiFetchWithAuthFallback('/clan/seasonal-event/visibility'),
      ]);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to fetch seasonal event config');
      const vis = await visRes.json().catch(() => ({}));
      setHasEvent(Boolean(data?.event));
      setConfigPayload(data);
      const ev = data?.event;
      if (ev) {
        setEventForm({
          id: String(ev.id || ''),
          name: String(ev.name || ''),
          starts_at: isoToLocalInput(ev.starts_at),
          ends_at: isoToLocalInput(ev.ends_at),
          signups_open_at: isoToLocalInput(ev.signups_open_at),
          signups_close_at: isoToLocalInput(ev.signups_close_at),
          entry_cost_ingots: ev.entry_cost_ingots == null ? '' : String(ev.entry_cost_ingots),
          status: /^complete/.test(String(ev.status)) ? 'ended' : String(ev.status || 'draft'),
          board_rows: String(ev.board_rows ?? 9),
          board_cols: String(ev.board_cols ?? 15),
          visibility: normalizeSeasonalVisibilityScope(
            ev.seasonal_visibility_scope ?? vis?.visibility_scope,
          ),
        });
      }
    } catch (configError) {
      setError(
        configError instanceof Error ? configError.message : 'Failed to load seasonal event config',
      );
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveEvent(): Promise<void> {
    setSuccess(null);
    if (!eventForm.signups_open_at !== !eventForm.signups_close_at) {
      setError('Set both sign-up dates, or leave both blank.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      // A new id is a new event: it must not inherit the loaded event's sheet, webhooks or caps
      // (the API would also resolve the id from the old sheet_config.event_id).
      const isNew = eventForm.id.trim() !== String(configPayload?.event?.id ?? '');
      const prev = isNew ? {} : configPayload?.event || {};
      let diminishing: unknown = [];
      try {
        diminishing = JSON.parse(String(prev.repeat_diminishing_json || '[]'));
      } catch {
        /* keep [] */
      }
      const response = await apiFetchWithAuthFallback('/clan/seasonal-event/config', {
        method: 'PUT',
        body: JSON.stringify({
          event: {
            ...prev,
            id: eventForm.id.trim(),
            name: eventForm.name.trim(),
            // Delve is the only event type.
            event_type: 'delve',
            status: eventForm.status,
            starts_at: localInputToIso(eventForm.starts_at),
            ends_at: localInputToIso(eventForm.ends_at),
            // Blank clears the window / falls back to the default cost.
            signups_open_at: localInputToIso(eventForm.signups_open_at) || null,
            signups_close_at: localInputToIso(eventForm.signups_close_at) || null,
            entry_cost_ingots:
              eventForm.entry_cost_ingots.trim() === ''
                ? null
                : Number(eventForm.entry_cost_ingots),
            seasonal_visibility_scope: eventForm.visibility,
            board_rows: Number(eventForm.board_rows),
            board_cols: Number(eventForm.board_cols),
          },
          ...(isNew ? {} : { sheet_config: configPayload?.sheet_config }),
          anti_abuse: {
            daily_damage_cap_per_player: prev.daily_damage_cap_per_player ?? null,
            repeat_diminishing: diminishing,
          },
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(String(payload?.error || 'Failed to save event.'));
      writeCachedSeasonalVisibilityScope(eventForm.visibility);
      setSuccess('Event saved.');
      void load();
      refreshConsole();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Failed to save event.');
    } finally {
      setSaving(false);
    }
  }

  const setField = (k: keyof EventForm) => (e: { target: { value: string } }) =>
    setEventForm((f) => ({ ...f, [k]: e.target.value }));

  const field = (k: keyof EventForm, label: string, extra: Record<string, unknown> = {}) => (
    <label className="block">
      <span className={labelClass}>{label}</span>
      <input
        className={`${staffSurface.input} mt-1 min-h-11`}
        value={eventForm[k]}
        onChange={setField(k)}
        aria-label={label}
        {...extra}
      />
    </label>
  );

  return (
    <div className="space-y-4">
      {hasEvent === false ? (
        <p role="status" className="border border-amber-400/50 px-3 py-2 text-sm text-amber-300">
          No seasonal event is configured. That's the normal offseason state; fill in the form below
          to create one.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="border border-[#f07178] px-3 py-2 text-sm text-[#f07178]">
          {error}
        </p>
      ) : null}
      {success ? (
        <p role="status" className="border border-[#3dba7a] px-3 py-2 text-sm text-[#3dba7a]">
          {success}
        </p>
      ) : null}

      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:items-start">
        <StaffSheet
          title="Event settings"
          description="Saving an existing id keeps its sheet settings; a new id creates a new event."
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {field('id', 'Event id')}
            {field('name', 'Name')}
            <label className="block">
              <span className={labelClass}>Status</span>
              <select
                aria-label="Status"
                className={`${staffSurface.select} mt-1 min-h-11`}
                value={eventForm.status}
                onChange={setField('status')}
              >
                <option value="draft">Draft</option>
                <option value="active">Active</option>
                <option value="ended">Ended</option>
              </select>
            </label>
            {field('starts_at', 'Starts', { type: 'datetime-local' })}
            {field('ends_at', 'Ends', { type: 'datetime-local' })}
            {field('signups_open_at', 'Sign-ups open', { type: 'datetime-local' })}
            {field('signups_close_at', 'Sign-ups close', { type: 'datetime-local' })}
            {field('entry_cost_ingots', 'Entry cost (ingots)', {
              type: 'number',
              min: 0,
              step: 1,
              placeholder: '50000',
            })}
            {field('board_rows', 'Board rows (3–12)', { type: 'number', min: 3, max: 12 })}
            {field('board_cols', 'Board columns (5–20)', { type: 'number', min: 5, max: 20 })}
            <p className={`${staffSurface.prose} sm:col-span-2`}>
              Each row needs exactly as many tasks as there are columns. Changing the size clears
              generated boards; it can't change after the start.
            </p>
            <label className="block sm:col-span-2">
              <span className={labelClass}>Who can see it</span>
              <select
                aria-label="Who can see it"
                className={`${staffSurface.select} mt-1 min-h-11`}
                value={eventForm.visibility}
                onChange={setField('visibility')}
              >
                <option value="member">All signed-in members</option>
                <option value="admiral">Admirals and the Seasonal Team only</option>
              </select>
              <span className={`${staffSurface.prose} mt-1 block`}>
                Hidden removes the Seasonal Event page and its menu entry for everyone else. It
                doesn't gate the plugin API.
              </span>
            </label>
          </div>
          <StaffButton
            variant="primary"
            className="mt-4"
            onClick={() => void saveEvent()}
            disabled={saving || !eventForm.id.trim()}
          >
            {saving ? 'Saving…' : 'Save event'}
          </StaffButton>
        </StaffSheet>

        <StaffSheet
          title="Developer preview"
          description="A mock panel for seasonal layout work, in this browser only."
        >
          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm text-[var(--if-text)]">
            <input
              type="checkbox"
              checked={devPreview}
              onChange={(event) => {
                const enabled = event.target.checked;
                setDevPreview(enabled);
                writeSeasonalDevPreview(enabled);
                setSuccess(
                  enabled
                    ? 'Developer preview on for this browser. Reload the seasonal event page to see it.'
                    : 'Developer preview off. Reload the seasonal event page to return to normal.',
                );
              }}
              className="mt-1"
            />
            <span>
              Enable developer preview in this browser
              <span className={`${staffSurface.prose} block`}>
                Never affects other members. Turn it off when you're done.
              </span>
            </span>
          </label>
        </StaffSheet>
      </div>
    </div>
  );
}
