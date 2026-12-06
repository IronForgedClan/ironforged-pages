/**
 * Clan-skills configuration — display name, character model, race start, XP scale, and visibility.
 * Admiral+ only (matches PUT /clan/xp-race/config + model upload routes).
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Play, RefreshCw, Save, Trash2, Upload } from 'lucide-react';
import { ClanSkillsBrand } from '@/components/ClanSkillsBrand';
import { useClanSkillsMeta } from '@/hooks/useClanSkillsMeta';
import { API_URLS } from '@/lib/api-config';
import {
  DEFAULT_CLAN_SKILLS_DISPLAY_NAME,
  normalizeClanSkillsDisplayName,
  writeCachedClanSkillsDisplayName,
} from '@/lib/clanSkillsDisplayName';
import {
  formatClanSkillsModelBytes,
  normalizeClanSkillsModelPath,
  writeCachedClanSkillsModelPath,
} from '@/lib/clanSkillsModelUrl';
import {
  ClanSkillsVisibilityScope,
  normalizeClanSkillsVisibilityScope,
  writeCachedClanSkillsVisibilityScope,
} from '@/lib/clanSkillsVisibilityScope';

/** Matches ironforged-services XP_RACE_MODEL_MAX_BYTES. */
const MODEL_MAX_BYTES = 20 * 1024 * 1024;

/**
 * Converts an ISO timestamp to a `<input type="datetime-local">` value.
 *
 * @param iso - ISO-8601 timestamp.
 */
function isoToDatetimeLocal(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Builds auth headers for staging/preview (bearer) + cookie sessions.
 */
function getAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  try {
    const stagingToken = localStorage.getItem('staging_auth_token');
    if (stagingToken) headers.Authorization = `Bearer ${stagingToken}`;
  } catch {
    // Ignore blocked storage.
  }
  return headers;
}

interface SyncStatus {
  status?: string;
  trackedMembers?: number;
  memberCount?: number;
  computedAt?: string;
  sync?: {
    pass?: number;
    cursor?: number;
    rosterSize?: number;
    syncedThisPass?: number;
    lastTickAt?: string | null;
  };
}

interface SyncStepResult {
  ok?: boolean;
  done?: boolean;
  error?: string;
  phase?: string;
  phaseLabel?: string;
  progress01?: number;
  rosterSize?: number;
  persisted?: number;
  staged?: number;
  synced?: number;
  skipped?: boolean;
  reason?: string;
}

interface SyncProgress {
  phaseLabel: string;
  progress01: number;
  rosterSize: number;
  persisted: number;
  staged: number;
}

/**
 * Configuration page for the clan-skills XP race.
 */
export function ClanSkillsConfigurationPage() {
  const { refresh: refreshClanSkillsMeta } = useClanSkillsMeta();
  const modelInputRef = useRef<HTMLInputElement | null>(null);
  const [displayNameInput, setDisplayNameInput] = useState(DEFAULT_CLAN_SKILLS_DISPLAY_NAME);
  const [startLocal, setStartLocal] = useState('');
  const [startIso, setStartIso] = useState<string | null>(null);
  const [xpScaleInput, setXpScaleInput] = useState('1');
  const [xpScaleSaved, setXpScaleSaved] = useState(1);
  const [visibilityScope, setVisibilityScope] = useState<ClanSkillsVisibilityScope>('admiral');
  const [hasCustomModel, setHasCustomModel] = useState(false);
  const [modelUpdatedAt, setModelUpdatedAt] = useState<string | null>(null);
  const [modelBytes, setModelBytes] = useState<number | null>(null);
  const [uploadingModel, setUploadingModel] = useState(false);
  const [removingModel, setRemovingModel] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState<SyncProgress | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadSyncStatus = useCallback(async () => {
    try {
      const res = await fetch(`${API_URLS.API}/clan/xp-race`, {
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      const data = (await res.json().catch(() => null)) as SyncStatus | null;
      if (res.ok && data) setSyncStatus(data);
    } catch {
      /* non-fatal */
    }
  }, []);

  const load = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`${API_URLS.API}/clan/xp-race/config`, {
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || `Failed to load (${res.status})`);
      }
      const startAt = data?.startAt ? String(data.startAt) : null;
      setStartIso(startAt);
      setStartLocal(startAt ? isoToDatetimeLocal(startAt) : '');
      const scale = Number(data?.xpScale ?? data?.xp_scale ?? 1);
      const normalized = Number.isFinite(scale) && scale > 0 ? scale : 1;
      setXpScaleSaved(normalized);
      setXpScaleInput(String(normalized));
      const scope = normalizeClanSkillsVisibilityScope(
        data?.visibilityScope ?? data?.visibility_scope,
      );
      setVisibilityScope(scope);
      writeCachedClanSkillsVisibilityScope(scope);
      const nextName = normalizeClanSkillsDisplayName(data?.displayName ?? data?.display_name);
      setDisplayNameInput(nextName);
      writeCachedClanSkillsDisplayName(nextName);
      const nextModelPath = normalizeClanSkillsModelPath(data?.modelUrl ?? data?.model_url);
      setHasCustomModel(Boolean(data?.hasCustomModel ?? nextModelPath));
      setModelUpdatedAt(
        data?.modelUpdatedAt || data?.model_updated_at
          ? String(data.modelUpdatedAt ?? data.model_updated_at)
          : null,
      );
      const bytes = Number(data?.modelBytes ?? data?.model_bytes);
      setModelBytes(Number.isFinite(bytes) && bytes > 0 ? bytes : null);
      writeCachedClanSkillsModelPath(nextModelPath);
      await loadSyncStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load config');
    } finally {
      setLoading(false);
    }
  }, [loadSyncStatus]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!success) return undefined;
    const timer = window.setTimeout(() => setSuccess(null), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

  const save = async () => {
    if (!startLocal) {
      setError('Pick a race start date/time');
      return;
    }
    const startMs = Date.parse(startLocal);
    if (!Number.isFinite(startMs)) {
      setError('Invalid race start date/time');
      return;
    }
    const xpScale = Number(xpScaleInput);
    if (!Number.isFinite(xpScale) || xpScale <= 0) {
      setError('XP scale must be a positive number (e.g. 1 or 4)');
      return;
    }
    const displayName = normalizeClanSkillsDisplayName(displayNameInput);
    if (!displayName) {
      setError('Display name is required');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`${API_URLS.API}/clan/xp-race/config`, {
        method: 'PUT',
        credentials: 'include',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          startAt: new Date(startMs).toISOString(),
          xpScale,
          visibilityScope,
          displayName,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || `Failed to save (${res.status})`);
      }
      const next = String(data?.startAt || '');
      setStartIso(next || null);
      setStartLocal(next ? isoToDatetimeLocal(next) : startLocal);
      const savedScale = Number(data?.xpScale ?? xpScale);
      setXpScaleSaved(savedScale);
      setXpScaleInput(String(savedScale));
      const savedScope = normalizeClanSkillsVisibilityScope(
        data?.visibilityScope ?? visibilityScope,
      );
      setVisibilityScope(savedScope);
      writeCachedClanSkillsVisibilityScope(savedScope);
      const savedName = normalizeClanSkillsDisplayName(
        data?.displayName ?? data?.display_name ?? displayName,
      );
      setDisplayNameInput(savedName);
      writeCachedClanSkillsDisplayName(savedName);
      await refreshClanSkillsMeta();
      if (data?.resetData) {
        setSuccess('Race start saved. Cache reset — run Sync now to rebuild.');
        setSyncProgress(null);
      } else {
        setSuccess(
          `Saved “${savedName}”. Levels use ${savedScale}× XP per level; visibility: ${
            savedScope === 'admiral' ? 'admirals only' : 'all members'
          }.`,
        );
      }
      await loadSyncStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save config');
    } finally {
      setSaving(false);
    }
  };

  /**
   * One-click full sync: walks prepare → fetch → persist chunks → publish until done or error.
   */
  const runFullSync = async () => {
    setSyncing(true);
    setError(null);
    setSuccess(null);
    setSyncProgress({
      phaseLabel: 'Starting sync…',
      progress01: 0.02,
      rosterSize: 0,
      persisted: 0,
      staged: 0,
    });

    let reset = true;
    try {
      // Safety cap: roster/fetch/persist chunks (~500/75 ≈ 8) + headroom.
      for (let step = 0; step < 40; step += 1) {
        const res = await fetch(`${API_URLS.API}/clan/xp-race/sync-tick`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            ...getAuthHeaders(),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ reset }),
        });
        reset = false;
        const data = (await res.json().catch(() => null)) as SyncStepResult | null;
        if (!res.ok) {
          throw new Error(data?.error || `Sync failed (${res.status})`);
        }
        if (!data) throw new Error('Empty sync response');

        setSyncProgress({
          phaseLabel: data.phaseLabel || data.phase || 'Working…',
          progress01: Math.max(0, Math.min(1, Number(data.progress01) || 0)),
          rosterSize: Number(data.rosterSize) || 0,
          persisted: Number(data.persisted) || 0,
          staged: Number(data.staged) || 0,
        });

        if (data.error) {
          throw new Error(data.phaseLabel || data.error);
        }
        if (data.done) {
          if (data.skipped) {
            setSuccess(`Sync skipped: ${data.reason || data.phaseLabel || 'n/a'}`);
          } else {
            const n = Number(data.synced ?? data.staged ?? data.rosterSize) || 0;
            setSuccess(`Sync complete — cached ${n} members.`);
          }
          await loadSyncStatus();
          return;
        }
      }
      throw new Error('Sync stopped after too many stages — try again');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sync failed');
    } finally {
      setSyncing(false);
    }
  };

  const uploadModel = async (file: File | null | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.glb')) {
      setError('Only .glb models are supported');
      return;
    }
    if (file.size > MODEL_MAX_BYTES) {
      setError('Model must be 20MB or smaller');
      return;
    }
    setUploadingModel(true);
    setError(null);
    setSuccess(null);
    try {
      const body = new FormData();
      body.append('model', file);
      const res = await fetch(`${API_URLS.API}/clan/xp-race/model`, {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || `Upload failed (${res.status})`);
      }
      const nextPath = normalizeClanSkillsModelPath(data?.modelUrl ?? data?.model_url);
      setHasCustomModel(true);
      setModelUpdatedAt(
        data?.modelUpdatedAt || data?.model_updated_at
          ? String(data.modelUpdatedAt ?? data.model_updated_at)
          : null,
      );
      const bytes = Number(data?.modelBytes ?? data?.model_bytes ?? file.size);
      setModelBytes(Number.isFinite(bytes) && bytes > 0 ? bytes : file.size);
      writeCachedClanSkillsModelPath(nextPath);
      await refreshClanSkillsMeta();
      setSuccess('Character model uploaded. Skills will use it immediately.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Model upload failed');
    } finally {
      setUploadingModel(false);
      if (modelInputRef.current) modelInputRef.current.value = '';
    }
  };

  const removeModel = async () => {
    setRemovingModel(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`${API_URLS.API}/clan/xp-race/model`, {
        method: 'DELETE',
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || `Remove failed (${res.status})`);
      }
      setHasCustomModel(false);
      setModelUpdatedAt(null);
      setModelBytes(null);
      writeCachedClanSkillsModelPath(null);
      await refreshClanSkillsMeta();
      setSuccess('Custom model removed. Skills will use the bundled default.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove model');
    } finally {
      setRemovingModel(false);
    }
  };

  const sync = syncStatus?.sync;
  const rosterSize = sync?.rosterSize || syncStatus?.memberCount || 0;
  const progressPct = Math.round((syncProgress?.progress01 || 0) * 100);

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-amber-200">
          <ClanSkillsBrand /> Configuration
        </h1>
        <p className="mt-1 text-sm text-stone-400">
          Set the public name, character model, race start, XP modifier, and who can view the Skills
          tab.{' '}
          <Link to="/clan-skills/skills" className="text-amber-300 hover:underline">
            Skills
          </Link>{' '}
          reads a cron-published cache of Wise Old Man gains since this moment.
        </p>
      </header>

      <div className="space-y-4">
        <div className="rounded-xl border border-[#5c4037]/80 bg-stone-950/35 p-5 space-y-4">
          {loading ? (
            <div className="flex items-center gap-2 text-stone-400">
              <Loader2 className="h-4 w-4 animate-spin text-amber-400" />
              Loading…
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <label
                  htmlFor="clan-skills-display-name"
                  className="text-sm font-medium text-stone-200"
                >
                  Display name
                </label>
                <input
                  id="clan-skills-display-name"
                  type="text"
                  maxLength={64}
                  value={displayNameInput}
                  onChange={(e) => setDisplayNameInput(e.target.value)}
                  placeholder={DEFAULT_CLAN_SKILLS_DISPLAY_NAME}
                  className="w-full max-w-md rounded-lg border border-stone-700 bg-stone-900 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                />
                <p className="text-xs text-stone-500">
                  Shown in the nav and on Skills / Leaderboard / How to Participate (max 64 chars).
                </p>
              </div>

              <div className="space-y-2 border-t border-stone-800 pt-4">
                <p className="text-sm font-medium text-stone-200">Character model</p>
                <p className="text-xs text-stone-500">
                  Optional custom <span className="font-mono">.glb</span> for the Skills viewer (max
                  20MB). Without one, the site uses the bundled default.
                </p>
                <p className="text-xs text-stone-400">
                  {hasCustomModel ? (
                    <>
                      Custom model active
                      {modelBytes != null ? <> · {formatClanSkillsModelBytes(modelBytes)}</> : null}
                      {modelUpdatedAt ? (
                        <>
                          {' '}
                          · updated{' '}
                          <span className="font-mono text-stone-500">{modelUpdatedAt}</span>
                        </>
                      ) : null}
                    </>
                  ) : (
                    'Using bundled default model.'
                  )}
                </p>
                <input
                  ref={modelInputRef}
                  id="clan-skills-model"
                  type="file"
                  accept=".glb,model/gltf-binary,application/octet-stream"
                  className="hidden"
                  onChange={(e) => void uploadModel(e.target.files?.[0])}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => modelInputRef.current?.click()}
                    disabled={uploadingModel || removingModel}
                    className="inline-flex items-center gap-2 rounded-lg border border-amber-500/50 bg-amber-500/10 px-3 py-2 text-sm font-medium text-amber-200 transition-colors hover:bg-amber-500/20 disabled:opacity-50"
                  >
                    {uploadingModel ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    {uploadingModel
                      ? 'Uploading…'
                      : hasCustomModel
                        ? 'Replace model'
                        : 'Upload model'}
                  </button>
                  {hasCustomModel ? (
                    <button
                      type="button"
                      onClick={() => void removeModel()}
                      disabled={uploadingModel || removingModel}
                      className="inline-flex items-center gap-2 rounded-lg border border-stone-700 px-3 py-2 text-sm text-stone-300 hover:border-red-700/60 hover:text-red-200 disabled:opacity-50"
                    >
                      {removingModel ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                      Use default
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-stone-800 pt-4">
                <label
                  htmlFor="clan-skills-race-start"
                  className="text-sm font-medium text-stone-200"
                >
                  Race start
                </label>
                <button
                  type="button"
                  onClick={() => void load()}
                  className="inline-flex items-center gap-1.5 rounded border border-stone-700 px-2 py-1 text-xs text-stone-300 hover:border-amber-600/50 hover:text-amber-200"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Reload
                </button>
              </div>
              <input
                id="clan-skills-race-start"
                type="datetime-local"
                value={startLocal}
                onChange={(e) => setStartLocal(e.target.value)}
                className="w-full max-w-md rounded-lg border border-stone-700 bg-stone-900 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
              />
              <p className="text-xs text-stone-500">
                Changing the start resets the XP cache. Changing only XP scale keeps member XP and
                republishes levels. Use Sync now anytime (required on staging).
                {startIso ? (
                  <>
                    {' '}
                    Current saved: <span className="font-mono text-stone-400">{startIso}</span>
                  </>
                ) : (
                  ' No start configured yet.'
                )}
              </p>

              <div className="space-y-2 border-t border-stone-800 pt-4">
                <label
                  htmlFor="clan-skills-xp-scale"
                  className="text-sm font-medium text-stone-200"
                >
                  XP scale
                </label>
                <input
                  id="clan-skills-xp-scale"
                  type="number"
                  min={0.25}
                  max={100}
                  step={0.25}
                  value={xpScaleInput}
                  onChange={(e) => setXpScaleInput(e.target.value)}
                  className="w-full max-w-[10rem] rounded-lg border border-stone-700 bg-stone-900 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                />
                <p className="text-xs text-stone-500">
                  Multiplier for XP needed per level (1 = normal OSRS table, 4 = 4× XP to level).
                  Allowed 0.25–100. Saved scale:{' '}
                  <span className="font-mono text-stone-400">{xpScaleSaved}×</span>
                </p>
              </div>

              <div className="space-y-2 border-t border-stone-800 pt-4">
                <label
                  htmlFor="clan-skills-visibility"
                  className="text-sm font-medium text-stone-200"
                >
                  Visibility
                </label>
                <select
                  id="clan-skills-visibility"
                  value={visibilityScope}
                  onChange={(e) =>
                    setVisibilityScope(normalizeClanSkillsVisibilityScope(e.target.value))
                  }
                  className="w-full max-w-md rounded-lg border border-stone-700 bg-stone-900 py-2 pl-3 pr-9 text-sm focus:border-amber-500 focus:outline-none"
                >
                  <option value="admiral">Admirals only</option>
                  <option value="member">All members</option>
                </select>
                <p className="text-xs text-stone-500">
                  Controls who can open the Skills tab. How to Participate stays available to all
                  signed-in users. Defaults to admirals only.
                </p>
              </div>

              <button
                type="button"
                onClick={() => void save()}
                disabled={saving || !startLocal}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-sm font-medium text-black transition-colors hover:bg-amber-400 disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save configuration
              </button>
            </>
          )}
        </div>

        <div className="rounded-xl border border-[#5c4037]/80 bg-stone-950/35 p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-stone-200">Aggregation sync</h2>
            <p className="mt-1 text-xs text-stone-500">
              Status: <span className="text-stone-300">{syncStatus?.status || '—'}</span>
              {rosterSize > 0 ? <> · roster {rosterSize}</> : null}
              {syncStatus?.trackedMembers != null ? (
                <> · cached members {syncStatus.trackedMembers}</>
              ) : null}
              {sync?.lastTickAt || syncStatus?.computedAt ? (
                <>
                  {' '}
                  · last update{' '}
                  <span className="font-mono text-stone-400">
                    {sync?.lastTickAt || syncStatus?.computedAt}
                  </span>
                </>
              ) : null}
            </p>
          </div>

          {(syncing || syncProgress) && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs text-stone-400">
                <span className="min-w-0 truncate text-stone-300">
                  {syncProgress?.phaseLabel || 'Working…'}
                </span>
                <span className="shrink-0 font-mono tabular-nums text-amber-200">
                  {progressPct}%
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-black/50">
                <div
                  className="h-full rounded-full bg-amber-500 transition-[width] duration-300 ease-out"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              {syncProgress && (syncProgress.staged > 0 || syncProgress.rosterSize > 0) ? (
                <p className="text-[11px] text-stone-500">
                  {syncProgress.persisted > 0 || syncProgress.staged > 0
                    ? `${syncProgress.persisted}/${syncProgress.staged || syncProgress.rosterSize} members cached`
                    : `${syncProgress.rosterSize} members in roster`}
                </p>
              ) : null}
            </div>
          )}

          <button
            type="button"
            onClick={() => void runFullSync()}
            disabled={syncing || !startIso}
            className="inline-flex items-center gap-2 rounded-lg border border-amber-500/50 bg-amber-500/10 px-4 py-2 text-sm font-medium text-amber-200 transition-colors hover:bg-amber-500/20 disabled:opacity-50"
          >
            {syncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            {syncing ? 'Syncing…' : 'Sync now'}
          </button>
        </div>

        {error && <p className="text-sm text-red-300">{error}</p>}
        {success && <p className="text-sm text-emerald-300">{success}</p>}
      </div>
    </div>
  );
}
