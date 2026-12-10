/**
 * /staff/seasonal/teams: seasonal team assignment, which publishes the roster the RuneLite plugin
 * syncs. Admiral+ or the seasonal team (staff.seasonal.config).
 *
 * Backed by `GET/PUT /clan/seasonal-event/teams`. The PUT **replaces** the whole roster (the
 * plugin treats the response as authoritative and clears slots beyond the returned count), so
 * this page always sends every team and says so in the UI.
 *
 * Works in the offseason: the API resolves its event id from `dropInboxConfig`
 * (`seasonal_event_id || plugin_keyword`, which has a default), not from a `seasonal_events`
 * row.
 */

import {
  type ChangeEvent,
  type DragEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Download,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  TriangleAlert,
  Upload,
} from 'lucide-react';
import { useConsoleRefresh } from '@/pages/seasonal/console/SeasonalConsoleContext';
import { StaffButton } from '@/components/staff/StaffButton';
import { StaffSheet } from '@/components/staff/StaffSheet';
import { staffSurface } from '@/components/staff/staffTheme';
import { apiFetchWithAuthFallback } from '@/lib/apiClient';
import { downloadCsv } from '@/lib/downloadCsv';
import { fetchDelveLive } from '@/lib/delve';
import {
  type ClanMemberOption,
  MAX_TEAMS,
  type SeasonalTeam,
  buildSeasonalTeamCsv,
  findDuplicateRsns,
  nextFreeSlot,
  parseSeasonalTeamCsv,
  rsnKey,
  unknownRsns,
} from '@/lib/seasonalTeamRoster';

/** Swatch shown when a team has no colour yet; the plugin falls back to its own palette. */
const DEFAULT_NEW_TEAM_COLOR = '#e24f12';

/** JSON default for this page's calls; the shared helper adds the staging bearer and 401 retry. */
const apiFetch = (path: string, init?: RequestInit): Promise<Response> =>
  apiFetchWithAuthFallback(path, init, { 'Content-Type': 'application/json' });

/**
 * Staff editor for the seasonal team roster.
 *
 * @returns Team assignment UI.
 */
export function SeasonalTeamsPage() {
  const refreshConsole = useConsoleRefresh();
  const [teams, setTeams] = useState<SeasonalTeam[]>([]);
  const [members, setMembers] = useState<ClanMemberOption[]>([]);
  const [eventId, setEventId] = useState<string>('');
  const [eventName, setEventName] = useState<string>('');
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [membersError, setMembersError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [activeSlot, setActiveSlot] = useState<number | null>(null);
  const [manualRsn, setManualRsn] = useState('');

  // Drag is a mouse-only addition on top of the click path — HTML5 drag events never fire on
  // touch, so the buttons stay the only assignment route on phones (and for the keyboard).
  const [drag, setDrag] = useState<{ rsn: string; fromSlot: number | null } | null>(null);
  const [dropSlot, setDropSlot] = useState<number | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const loadTeams = useCallback(async (): Promise<void> => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch('/clan/seasonal-event/teams');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(String(data?.error || 'Failed to load seasonal teams.'));
      const loaded: SeasonalTeam[] = Array.isArray(data?.teams)
        ? data.teams.slice(0, MAX_TEAMS).map((team: SeasonalTeam, index: number) => ({
            slot: Number(team?.slot ?? index + 1),
            key: team?.key,
            name: team?.name,
            color: team?.color,
            members: Array.isArray(team?.members) ? team.members.map(String) : [],
          }))
        : [];
      setTeams(loaded);
      setEventId(String(data?.event_id || ''));
      setEventName(String(data?.event_name || ''));
      setUpdatedAt(data?.updated_at ? String(data.updated_at) : null);
      setActiveSlot(loaded.length ? loaded[0].slot : null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Failed to load seasonal teams.');
    } finally {
      setLoading(false);
    }
  }, []);

  // The member picker is a convenience, not a dependency. The
  // `/clan/members` gate matches the roster write gate (both accept is_seasonal_team_member),
  // so seasonal staff do get the picker — but keep degrading to manual RSN entry rather than
  // dying, since this page must stay usable if the call fails for any other reason.
  const loadMembers = useCallback(async (): Promise<void> => {
    setMembersError(null);
    try {
      const res = await apiFetch('/clan/members');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(String(data?.error || 'Failed to load clan members.'));
      const list: ClanMemberOption[] = Array.isArray(data?.members)
        ? data.members
            .map((member: ClanMemberOption) => ({
              rsn: String(member?.rsn || ''),
              display_name: member?.display_name ? String(member.display_name) : undefined,
              discord_id: member?.discord_id ? String(member.discord_id) : undefined,
              rank: member?.rank ? String(member.rank) : undefined,
            }))
            .filter((member: ClanMemberOption) => member.rsn)
        : [];
      setMembers(list);
    } catch (loadError) {
      setMembersError(
        loadError instanceof Error ? loadError.message : 'Failed to load clan members.',
      );
    }
  }, []);

  useEffect(() => {
    void loadTeams();
    void loadMembers();
  }, [loadTeams, loadMembers]);

  // While Delve is active, a slot that already has a board must not be handed to a new team,
  // or that team would inherit the old one's board and claims. 403/404 -> no reservation.
  const [delveSlots, setDelveSlots] = useState<Set<number>>(new Set());
  useEffect(() => {
    fetchDelveLive()
      .then((live) => setDelveSlots(new Set(live.map((t) => t.slot))))
      .catch(() => setDelveSlots(new Set()));
  }, []);

  const duplicates = useMemo(() => findDuplicateRsns(teams), [teams]);

  const assignedKeys = useMemo(
    () => new Set(teams.flatMap((team) => team.members.map(rsnKey))),
    [teams],
  );

  const filteredMembers = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return members;
    return members.filter(
      (member) =>
        member.rsn.toLowerCase().includes(term) ||
        (member.display_name || '').toLowerCase().includes(term),
    );
  }, [members, search]);

  const activeTeam = teams.find((team) => team.slot === activeSlot) ?? null;

  function updateTeam(slot: number, patch: Partial<SeasonalTeam>): void {
    setSuccess(null);
    setTeams((current) =>
      current.map((team) => (team.slot === slot ? { ...team, ...patch } : team)),
    );
  }

  function addTeam(): void {
    setSuccess(null);
    if (nextFreeSlot(teams, delveSlots) === null && teams.length < MAX_TEAMS) {
      setError(
        'Every free slot still has a Delve board. Reuse a slot from the roster instead of adding a new team.',
      );
      return;
    }
    setTeams((current) => {
      if (current.length >= MAX_TEAMS) return current;
      const slot = nextFreeSlot(current, delveSlots);
      if (slot === null) return current;
      const next = [...current, { slot, name: '', members: [] }].sort((a, b) => a.slot - b.slot);
      setActiveSlot(slot);
      return next;
    });
  }

  function removeTeam(slot: number): void {
    setSuccess(null);
    setTeams((current) => {
      const next = current.filter((team) => team.slot !== slot);
      setActiveSlot((currentSlot) =>
        currentSlot === slot ? (next.length ? next[0].slot : null) : currentSlot,
      );
      return next;
    });
  }

  function addMemberToActiveTeam(rsn: string): void {
    const trimmed = rsn.trim();
    if (!trimmed || activeSlot === null) return;
    setSuccess(null);
    setTeams((current) =>
      current.map((team) => {
        if (team.slot !== activeSlot) return team;
        // Same name twice in one team is never intentional; cross-team duplicates are allowed
        // and warned about instead.
        if (team.members.some((member) => rsnKey(member) === rsnKey(trimmed))) return team;
        return { ...team, members: [...team.members, trimmed] };
      }),
    );
  }

  /**
   * Marks an RSN as in flight.
   *
   * @param event - The dragstart event.
   * @param rsn - RSN being dragged.
   * @param fromSlot - Team the drag started from, or null when it came from the picker.
   */
  function startDrag(event: DragEvent, rsn: string, fromSlot: number | null): void {
    setDrag({ rsn, fromSlot });
    // Firefox refuses to start a drag with no payload. The drop reads state, not this.
    event.dataTransfer?.setData('text/plain', rsn);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
  }

  /**
   * Drops the in-flight RSN onto a team, moving it off the source team if it had one.
   *
   * Unlike clicking, the drop target is explicit, so no team needs to be active first. Dropping
   * onto the team the player is already on is a no-op rather than a duplicate.
   *
   * @param slot - Destination team slot.
   */
  function dropOnTeam(slot: number): void {
    const inFlight = drag;
    setDropSlot(null);
    setDrag(null);
    if (!inFlight || inFlight.fromSlot === slot) return;
    setSuccess(null);
    setTeams((current) =>
      current.map((team) => {
        if (team.slot === inFlight.fromSlot) {
          return {
            ...team,
            members: team.members.filter((member) => rsnKey(member) !== rsnKey(inFlight.rsn)),
          };
        }
        if (team.slot !== slot) return team;
        // Cross-team duplicates are allowed and warned about; the same name twice in one team
        // never is.
        if (team.members.some((member) => rsnKey(member) === rsnKey(inFlight.rsn))) return team;
        return { ...team, members: [...team.members, inFlight.rsn] };
      }),
    );
  }

  function removeMember(slot: number, rsn: string): void {
    setSuccess(null);
    setTeams((current) =>
      current.map((team) =>
        team.slot === slot
          ? { ...team, members: team.members.filter((member) => rsnKey(member) !== rsnKey(rsn)) }
          : team,
      ),
    );
  }

  /**
   * Downloads a CSV staff can fill in Sheets/Excel. Empty drafts get example rows;
   * a populated draft exports as-is so it can be edited and re-imported.
   */
  function downloadTemplate(): void {
    downloadCsv(
      teams.length ? 'seasonal-teams-roster.csv' : 'seasonal-teams-template.csv',
      buildSeasonalTeamCsv(teams),
    );
  }

  /**
   * Replaces the on-page draft from a populated template. Does not publish.
   *
   * @param event - File input change.
   */
  async function importRosterFile(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError(null);
    setSuccess(null);
    try {
      const text =
        typeof file.text === 'function'
          ? await file.text()
          : await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result || ''));
              reader.onerror = () => reject(reader.error ?? new Error('Could not read file.'));
              reader.readAsText(file);
            });
      const result = parseSeasonalTeamCsv(text);
      if (result.errors.length && result.teams.length === 0) {
        throw new Error(result.errors.join(' '));
      }
      setTeams(result.teams);
      setActiveSlot(result.teams.length ? result.teams[0].slot : null);
      const playerCount = result.teams.reduce((sum, team) => sum + team.members.length, 0);
      // Without the member list every RSN would look unknown, so only warn when it loaded.
      const unknown = members.length ? unknownRsns(result.teams, members) : [];
      const extra = [
        ...result.errors,
        ...result.warnings,
        ...(unknown.length ? [`Not a clan member: ${unknown.join(', ')}.`] : []),
      ];
      setSuccess(
        `Imported ${result.teams.length} team${result.teams.length === 1 ? '' : 's'}, ${playerCount} player${playerCount === 1 ? '' : 's'} into the draft. Review, then publish.${
          extra.length ? ` ${extra.join(' ')}` : ''
        }`,
      );
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : 'Failed to import roster CSV.');
    }
  }

  async function saveTeams(): Promise<void> {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const payload = teams.map((team) => {
        const entry: SeasonalTeam = { slot: team.slot, members: team.members };
        if (team.key) entry.key = team.key;
        if (team.name?.trim()) entry.name = team.name.trim();
        // Omit rather than send an empty string: the API rejects anything that is not #RRGGBB.
        if (team.color) entry.color = team.color;
        return entry;
      });
      const res = await apiFetch('/clan/seasonal-event/teams', {
        method: 'PUT',
        body: JSON.stringify({ teams: payload }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const details = Array.isArray(data?.details) ? ` (${data.details.join('; ')})` : '';
        throw new Error(`${String(data?.error || 'Failed to save seasonal teams.')}${details}`);
      }
      setSuccess(
        `Published ${payload.length} team${payload.length === 1 ? '' : 's'} to the plugin roster.`,
      );
      await loadTeams();
      refreshConsole();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Failed to save seasonal teams.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Title and summary come from the seasonal console; only the action stays here. */}
      <div className="flex justify-end">
        <StaffButton
          variant="secondary"
          size="sm"
          onClick={() => void loadTeams()}
          disabled={loading}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden />
          Reload
        </StaffButton>
      </div>

      {/* The roster belongs to the current seasonal event (the one on the Config tab). Players get it
          in the plugin by entering this id as the Seasonal Event ID. */}
      <p className="text-sm text-[var(--if-text)] break-words">
        Teams for <strong>{eventName || eventId || 'no event yet'}</strong>
        {eventId ? (
          <>
            {' · '}players enter <code className={staffSurface.mono}>{eventId}</code> as the
            Seasonal Event ID in the plugin
          </>
        ) : null}
        <span className={staffSurface.mono}>
          {updatedAt
            ? ` · last published ${new Date(updatedAt).toLocaleString()}`
            : ' · never published'}
        </span>
      </p>

      {/* The write is a full replace, not a merge — staff must not assume omitted teams survive. */}
      <div className="flex items-start gap-2 border border-[#e6b450] bg-[#e6b450]/10 px-4 py-3 text-sm text-[#f3e8df]">
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#e6b450]" aria-hidden />
        <span>
          Saving <strong>replaces the entire published roster</strong>. Every team below is sent as
          shown; anything you remove here is removed for the plugin too.
        </span>
      </div>

      {error ? (
        <div className="border border-[#f07178] bg-[#f07178]/10 px-4 py-3 text-sm text-[#f07178]">
          {error}
        </div>
      ) : null}
      {success ? (
        <div className="border border-[#3dba7a] bg-[#3dba7a]/10 px-4 py-3 text-sm text-[#3dba7a]">
          {success}
        </div>
      ) : null}

      {duplicates.size > 0 ? (
        <div
          role="alert"
          className="flex items-start gap-2 border border-[#ffb454] bg-[#ffb454]/10 px-4 py-3 text-sm text-[#f3e8df]"
        >
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#ffb454]" aria-hidden />
          <span>
            <strong>
              {duplicates.size} player{duplicates.size === 1 ? ' is' : 's are'} on more than one
              team.
            </strong>{' '}
            This is allowed — the plugin assigns them to the first matching team and shows a
            conflict warning. Saving is not blocked.
          </span>
        </div>
      ) : null}

      {loading ? (
        <StaffSheet>
          <div className="flex items-center gap-2 py-6 text-sm text-[#b9a89a]">
            <Loader2 className="h-4 w-4 animate-spin text-[#e8a060]" aria-hidden />
            Loading roster…
          </div>
        </StaffSheet>
      ) : (
        // Two panels on desktop; stacks on phones so neither panel is squeezed below ~375px.
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:items-start">
          <StaffSheet
            title="Clan members"
            description={
              activeTeam
                ? `Tap a member to add them to ${activeTeam.name?.trim() || `team ${activeTeam.slot}`}, or drag them onto any team card.`
                : 'Add a team first, then tap members to assign them.'
            }
          >
            <div className="space-y-3">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7d6c60]"
                  aria-hidden
                />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search RSN or display name"
                  aria-label="Search clan members"
                  className={`${staffSurface.input} pl-9`}
                />
              </div>

              {membersError ? (
                <p className="border border-[#e6b450] bg-[#e6b450]/10 px-3 py-2 text-xs text-[#f3e8df]">
                  Could not load the clan member list ({membersError}). You can still type RSNs
                  manually below.
                </p>
              ) : null}

              <ul className="max-h-[22rem] space-y-1 overflow-y-auto lg:max-h-[32rem]">
                {filteredMembers.length === 0 ? (
                  <li className="px-1 py-3 text-sm text-[#7d6c60]">
                    {members.length === 0 ? 'No members loaded.' : 'No members match that search.'}
                  </li>
                ) : (
                  filteredMembers.map((member) => {
                    const assigned = assignedKeys.has(rsnKey(member.rsn));
                    return (
                      // draggable lives on the row, not the button, so the click/keyboard path
                      // through the button is completely unchanged.
                      <li
                        key={member.discord_id || member.rsn}
                        draggable
                        onDragStart={(event) => startDrag(event, member.rsn, null)}
                        onDragEnd={() => {
                          setDrag(null);
                          setDropSlot(null);
                        }}
                        className={drag?.rsn === member.rsn ? 'opacity-50' : undefined}
                      >
                        <button
                          type="button"
                          onClick={() => addMemberToActiveTeam(member.rsn)}
                          disabled={activeSlot === null}
                          className={`flex w-full min-h-11 items-center justify-between gap-2 border border-transparent px-2 py-2 text-left transition hover:border-[#5c4037] hover:bg-[#0e0c0a] disabled:cursor-not-allowed disabled:opacity-50 ${staffSurface.focusRing}`}
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm text-[#f3e8df]">
                              {member.rsn}
                            </span>
                            {member.display_name && member.display_name !== member.rsn ? (
                              <span className="block truncate text-xs text-[#7d6c60]">
                                {member.display_name}
                              </span>
                            ) : null}
                          </span>
                          <span className="flex shrink-0 items-center gap-2">
                            {member.rank ? (
                              <span className="staff-mono text-[11px] uppercase text-[#b9a89a]">
                                {member.rank}
                              </span>
                            ) : null}
                            {assigned ? (
                              <span className="staff-mono text-[11px] text-[#3dba7a]">on</span>
                            ) : null}
                          </span>
                        </button>
                      </li>
                    );
                  })
                )}
              </ul>

              <div className="flex flex-col gap-2 border-t border-[#5c4037] pt-3 sm:flex-row">
                <input
                  value={manualRsn}
                  onChange={(event) => setManualRsn(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter') return;
                    event.preventDefault();
                    addMemberToActiveTeam(manualRsn);
                    setManualRsn('');
                  }}
                  placeholder="Add RSN manually"
                  aria-label="Add RSN manually"
                  className={staffSurface.input}
                />
                <StaffButton
                  variant="secondary"
                  size="sm"
                  disabled={activeSlot === null || !manualRsn.trim()}
                  onClick={() => {
                    addMemberToActiveTeam(manualRsn);
                    setManualRsn('');
                  }}
                >
                  Add
                </StaffButton>
              </div>
            </div>
          </StaffSheet>

          <div className="space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <p className={staffSurface.mono}>
                {teams.length} / {MAX_TEAMS} teams
              </p>
              <div className="flex min-w-0 flex-wrap gap-2">
                <input
                  ref={importInputRef}
                  type="file"
                  accept=".csv,text/csv,text/plain"
                  className="sr-only"
                  aria-label="Import roster CSV"
                  onChange={(event) => void importRosterFile(event)}
                />
                <StaffButton variant="secondary" size="sm" onClick={downloadTemplate}>
                  <Download className="h-4 w-4" aria-hidden />
                  Download template
                </StaffButton>
                <StaffButton
                  variant="secondary"
                  size="sm"
                  onClick={() => importInputRef.current?.click()}
                >
                  <Upload className="h-4 w-4" aria-hidden />
                  Import CSV
                </StaffButton>
                <StaffButton
                  variant="secondary"
                  size="sm"
                  onClick={addTeam}
                  disabled={teams.length >= MAX_TEAMS}
                  title={
                    teams.length >= MAX_TEAMS
                      ? `The plugin renders at most ${MAX_TEAMS} teams.`
                      : undefined
                  }
                >
                  <Plus className="h-4 w-4" aria-hidden />
                  Add team
                </StaffButton>
                <StaffButton
                  variant="primary"
                  size="sm"
                  onClick={() => void saveTeams()}
                  disabled={saving}
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : (
                    <Save className="h-4 w-4" aria-hidden />
                  )}
                  Publish roster
                </StaffButton>
              </div>
            </div>

            {teams.length >= MAX_TEAMS ? (
              <p className="text-xs text-[#e6b450]">
                Maximum of {MAX_TEAMS} teams reached — the plugin cannot display more.
              </p>
            ) : null}

            {teams.length === 0 ? (
              <StaffSheet>
                <p className="py-6 text-sm text-[#b9a89a]">
                  No teams configured. Add a team, or download the CSV template, fill one row per
                  player, and import it. Import only updates this draft — publish when it looks
                  right.
                </p>
              </StaffSheet>
            ) : (
              teams.map((team) => {
                const isActive = team.slot === activeSlot;
                const isDropTarget = dropSlot === team.slot;
                return (
                  // The card is the drop zone. preventDefault on dragOver is mandatory — without
                  // it the browser never fires drop at all.
                  <div
                    key={team.slot}
                    data-testid={`team-drop-${team.slot}`}
                    onDragOver={(event) => {
                      if (!drag) return;
                      event.preventDefault();
                      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
                      setDropSlot(team.slot);
                    }}
                    onDragLeave={(event) => {
                      // dragleave also fires when crossing into a child; ignore those or the
                      // highlight strobes.
                      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                        setDropSlot((current) => (current === team.slot ? null : current));
                      }
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      dropOnTeam(team.slot);
                    }}
                  >
                    <StaffSheet
                      className={
                        isDropTarget
                          ? 'ring-2 ring-[#e8a060] bg-[#e8a060]/10'
                          : isActive
                            ? 'ring-1 ring-[#e8a060]'
                            : undefined
                      }
                    >
                      <div className="space-y-3">
                        {/* Name + swatch keep their own row on phones; if the action buttons share
                          the line the name input collapses to a few characters at 375px. */}
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                          <div className="flex min-w-0 items-center gap-2 sm:flex-1">
                            <span className={`${staffSurface.mono} shrink-0`}>
                              slot {team.slot}
                            </span>
                            <input
                              value={team.name ?? ''}
                              onChange={(event) =>
                                updateTeam(team.slot, { name: event.target.value })
                              }
                              placeholder={`Team ${team.slot} name`}
                              aria-label={`Team ${team.slot} name`}
                              className={`${staffSurface.input} min-w-0 flex-1`}
                            />
                            {/* Native colour input can only produce #RRGGBB, which is exactly what
                            the API accepts — no format validation needed. */}
                            <input
                              type="color"
                              value={team.color || DEFAULT_NEW_TEAM_COLOR}
                              onChange={(event) =>
                                updateTeam(team.slot, { color: event.target.value })
                              }
                              aria-label={`Team ${team.slot} colour`}
                              className="h-11 w-12 shrink-0 cursor-pointer border border-[#5c4037] bg-[#0e0c0a]"
                            />
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {team.color ? (
                              <StaffButton
                                variant="ghost"
                                size="sm"
                                onClick={() => updateTeam(team.slot, { color: undefined })}
                              >
                                Clear colour
                              </StaffButton>
                            ) : null}
                            <StaffButton
                              variant={isActive ? 'primary' : 'secondary'}
                              size="sm"
                              onClick={() => setActiveSlot(team.slot)}
                            >
                              {isActive ? 'Assigning' : 'Assign to'}
                            </StaffButton>
                            <StaffButton
                              variant="danger"
                              size="sm"
                              onClick={() => removeTeam(team.slot)}
                              aria-label={`Remove team ${team.slot}`}
                            >
                              <Trash2 className="h-4 w-4" aria-hidden />
                            </StaffButton>
                          </div>
                        </div>

                        {team.members.length === 0 ? (
                          <p className="text-sm text-[#7d6c60]">No members assigned.</p>
                        ) : (
                          <ul className="flex flex-wrap gap-2">
                            {team.members.map((member) => {
                              const clash = duplicates.has(rsnKey(member));
                              return (
                                <li
                                  key={member}
                                  draggable
                                  onDragStart={(event) => startDrag(event, member, team.slot)}
                                  onDragEnd={() => {
                                    setDrag(null);
                                    setDropSlot(null);
                                  }}
                                  className={
                                    drag?.rsn === member && drag.fromSlot === team.slot
                                      ? 'opacity-50'
                                      : undefined
                                  }
                                >
                                  <span
                                    className={`inline-flex min-h-9 items-center gap-2 border px-2 py-1 text-sm ${
                                      clash
                                        ? 'border-[#ffb454] text-[#ffb454]'
                                        : 'border-[#5c4037] text-[#f3e8df]'
                                    }`}
                                  >
                                    {member}
                                    {clash ? (
                                      <span className="staff-mono text-[10px] uppercase">dup</span>
                                    ) : null}
                                    <button
                                      type="button"
                                      onClick={() => removeMember(team.slot, member)}
                                      aria-label={`Remove ${member} from team ${team.slot}`}
                                      // 44px tappable area; the negative vertical margin keeps
                                      // the chip itself at its min-h-9 height on phones.
                                      className={`-my-2 inline-flex min-h-11 min-w-11 items-center justify-center text-[#7d6c60] transition hover:text-[#f07178] ${staffSurface.focusRing}`}
                                    >
                                      ×
                                    </button>
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    </StaffSheet>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
