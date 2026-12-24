/**
 * /staff/seasonal/integration: the plugin host and the optional drop relays (Discord, sheet,
 * API). Seasonal team, staff rank and up (staff.seasonal.integration).
 */
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { StaffButton } from '@/components/staff/StaffButton';
import { StaffSecretField } from '@/components/staff/StaffSecretField';
import { StaffSheet } from '@/components/staff/StaffSheet';
import { staffSurface } from '@/components/staff/staffTheme';
import { publicPluginApiOrigin } from '@/lib/api-config';
import { apiFetchWithAuthFallback } from '@/lib/apiClient';
import { CheckCircle2, Loader2, RefreshCw, Save } from 'lucide-react';

type SubmissionTarget = 'discord' | 'sheet' | 'api';

/** JSON default for this page's calls; the shared helper adds the staging bearer and 401 retry. */
const apiFetch = (path: string, init?: RequestInit): Promise<Response> =>
  apiFetchWithAuthFallback(path, init, { 'Content-Type': 'application/json' });

/**
 * Seasonal desk — shared plugin host and optional drop relays.
 *
 * @returns Seasonal integration settings page.
 */
export function StaffSeasonalIntegrationPage() {
  const pluginOrigin = publicPluginApiOrigin();

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [catalogCount, setCatalogCount] = useState<number | null>(null);

  const [submissionTarget, setSubmissionTarget] = useState<SubmissionTarget>('discord');
  const [relayLoading, setRelayLoading] = useState(true);
  const [relaySaving, setRelaySaving] = useState(false);
  const [dropDiscordWebhookUrl, setDropDiscordWebhookUrl] = useState('');
  const [dropSheetWebhookUrl, setDropSheetWebhookUrl] = useState('');
  const [dropApiUrl, setDropApiUrl] = useState('');
  const [dropLogWebhookUrl, setDropLogWebhookUrl] = useState('');
  const [seasonalEventPassphrase, setSeasonalEventPassphrase] = useState('');
  const [seasonalEventId, setSeasonalEventId] = useState('if_event_list_rl_v1');
  const [autoApprove, setAutoApprove] = useState(false);

  const loadRelay = useCallback(async () => {
    setRelayLoading(true);
    try {
      const res = await apiFetch('/clan/seasonal-event/submission-target');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(String(data?.error || 'Failed to load drop relay.'));
      const value = String(data?.submission_target || 'discord');
      setSubmissionTarget(value === 'sheet' || value === 'api' ? value : 'discord');
      setDropDiscordWebhookUrl(String(data?.discord_webhook_url || ''));
      setDropSheetWebhookUrl(String(data?.sheet_webhook_url || ''));
      setDropApiUrl(String(data?.api_url || ''));
      setDropLogWebhookUrl(String(data?.log_webhook_url || ''));
      setSeasonalEventPassphrase(String(data?.seasonal_event_passphrase || data?.passphrase || ''));
      setAutoApprove(data?.auto_approve === true);
      setSeasonalEventId(
        String(data?.seasonal_event_id || data?.plugin_keyword || 'if_event_list_rl_v1'),
      );
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Failed to load drop relay.');
    } finally {
      setRelayLoading(false);
    }
  }, []);

  const loadCatalog = useCallback(async () => {
    try {
      const res = await apiFetch('/clan/drop-catalog/live');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCatalogCount(null);
        return;
      }
      const rows = Array.isArray(data?.items) ? data.items : [];
      setCatalogCount(rows.length);
    } catch {
      setCatalogCount(null);
    }
  }, []);

  useEffect(() => {
    void loadRelay();
    void loadCatalog();
  }, [loadRelay, loadCatalog]);

  const saveRelay = async () => {
    setRelaySaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await apiFetch('/clan/seasonal-event/submission-target', {
        method: 'PUT',
        body: JSON.stringify({
          submission_target: submissionTarget,
          discord_webhook_url: dropDiscordWebhookUrl.trim(),
          sheet_webhook_url: dropSheetWebhookUrl.trim(),
          api_url: dropApiUrl.trim(),
          log_webhook_url: dropLogWebhookUrl.trim(),
          seasonal_event_id: seasonalEventId.trim(),
          seasonal_event_passphrase: seasonalEventPassphrase.trim(),
          auto_approve: autoApprove,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(String(data?.error || 'Failed to save drop relay.'));
      setSuccess('Inbox settings saved.');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Failed to save drop relay.');
    } finally {
      setRelaySaving(false);
    }
  };

  const accepting = catalogCount != null && catalogCount > 0;

  return (
    <div className="space-y-6">
      {/* Title and summary come from the seasonal console. */}

      {error ? (
        <p className="border border-[#f07178] bg-[#f07178]/10 px-3 py-2 text-sm text-[#f07178]">
          {error}
        </p>
      ) : null}
      {success ? (
        <p className="flex items-start gap-2 border border-[#3dba7a] bg-[#3dba7a]/10 px-3 py-2 text-sm text-[#3dba7a]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{success}</span>
        </p>
      ) : null}

      <StaffSheet
        code="cfg.plugin"
        title="Plugin API"
        description="RuneLite and other clients use the public Iron Forged host — not the website gateway."
      >
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div className="min-w-0">
            <dt className={staffSurface.sectionCode}>Catalog</dt>
            <dd className="mt-1 break-all text-[#f3e8df]">GET {pluginOrigin}/plugins/seasonal</dd>
          </div>
          <div className="min-w-0">
            <dt className={staffSurface.sectionCode}>Submit</dt>
            <dd className="mt-1 break-all text-[#f3e8df]">
              POST {pluginOrigin}/plugins/seasonal/drops
            </dd>
          </div>
          <div>
            <dt className={staffSurface.sectionCode}>Accepting submissions</dt>
            <dd className="mt-1 text-[#f3e8df]">
              {catalogCount == null
                ? 'Unknown'
                : accepting
                  ? `Yes · ${catalogCount} catalog rows`
                  : 'No · empty catalog'}
            </dd>
          </div>
        </dl>
        <p className={`mt-4 ${staffSurface.prose}`}>
          The plugin submits while the live catalog has enabled items (the Drop Catalog page is
          retired for now; its items are unchanged). Review submissions in{' '}
          <Link to="/staff/seasonal/drop-inbox" className="text-[#e8a060] underline">
            Drop Inbox
          </Link>
          .
        </p>
      </StaffSheet>

      <StaffSheet
        code="cfg.auth"
        title="Seasonal event identity"
        description="Seasonal Event ID picks which event this is. Seasonal Event Passphrase is what Event List shows on the overlay and sends to authenticate a drop."
      >
        {relayLoading ? (
          <p className={`flex items-center gap-2 ${staffSurface.prose}`}>
            <Loader2 className="h-4 w-4 animate-spin text-[#e8a060]" />
            Loading…
          </p>
        ) : (
          <div className="space-y-4">
            <label className="block">
              <span className={`${staffSurface.sectionCode} mb-1 block`}>Seasonal Event ID</span>
              <input
                id="seasonal-event-id"
                className={staffSurface.input}
                value={seasonalEventId}
                onChange={(event) => setSeasonalEventId(event.target.value)}
                placeholder="if_event_list_rl_v1"
              />
              <span className={`mt-1.5 block ${staffSurface.prose}`}>
                Published on the catalog snapshot as{' '}
                <code className="text-[#e8a060]">seasonal_event_id</code>. Event List sends it with
                each drop so inbox rows match this event. Default is{' '}
                <code className="text-[#e8a060]">if_event_list_rl_v1</code>.
              </span>
            </label>
            <label className="block">
              <span className={`${staffSurface.sectionCode} mb-1 block`}>
                Seasonal Event Passphrase
              </span>
              <StaffSecretField
                id="seasonal-event-passphrase"
                value={seasonalEventPassphrase}
                onChange={setSeasonalEventPassphrase}
                placeholder="Phrase shown on the event overlay"
              />
              <span className={`mt-1.5 block ${staffSurface.prose}`}>
                Enter the same phrase in Event List. The plugin shows it on the overlay and uses it
                to authenticate submits. Leave blank to require a Discord login instead. Not
                published on the public catalog GET.
              </span>
            </label>
            <label className="flex min-h-11 cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4 shrink-0 accent-[#e8a060]"
                checked={autoApprove}
                onChange={(event) => setAutoApprove(event.target.checked)}
              />
              <span className={staffSurface.prose}>
                Let Claude approve Delve claims by itself when the screenshot shows the tile’s drop
                and this passphrase. Anything it can’t confirm, and pet claims, wait for staff.
                Tiles can be switched off one by one under Board.
              </span>
            </label>
            <StaffButton
              variant="primary"
              className="min-h-11"
              onClick={() => void saveRelay()}
              disabled={relaySaving}
            >
              {relaySaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save event identity
            </StaffButton>
          </div>
        )}
      </StaffSheet>

      <StaffSheet
        code="cfg.relay"
        title="Optional drop relay"
        description="Inbox is the source of truth. These URLs only ping Discord, a sheet, or a custom API after the row is stored."
      >
        {relayLoading ? (
          <p className={`flex items-center gap-2 ${staffSurface.prose}`}>
            <Loader2 className="h-4 w-4 animate-spin text-[#e8a060]" />
            Loading relay…
          </p>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {(
                [
                  { value: 'discord', label: 'Discord', hint: 'Webhook + screenshot' },
                  { value: 'sheet', label: 'Google Sheet', hint: 'Apps Script webhook' },
                  { value: 'api', label: 'API', hint: 'Custom JSON endpoint' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSubmissionTarget(opt.value)}
                  className={`min-h-11 border px-3 py-3 text-left ${staffSurface.focusRing} ${
                    submissionTarget === opt.value
                      ? 'border-[#e8a060] bg-[#e8a060]/15 text-[#fff4e6]'
                      : 'border-[#5c4037] bg-[#0e0c0a] text-[#b9a89a]'
                  }`}
                >
                  <span className="block text-sm font-bold">{opt.label}</span>
                  <span className="mt-0.5 block text-[11px] text-[#7d6c60]">{opt.hint}</span>
                </button>
              ))}
            </div>
            <label className="block">
              <span className={`${staffSurface.sectionCode} mb-1 block`}>
                Discord webhook{submissionTarget === 'discord' ? ' · active' : ''}
              </span>
              <StaffSecretField
                id="drop-discord-webhook"
                value={dropDiscordWebhookUrl}
                onChange={setDropDiscordWebhookUrl}
                placeholder="https://discord.com/api/webhooks/…"
              />
            </label>
            <label className="block">
              <span className={`${staffSurface.sectionCode} mb-1 block`}>
                Google Sheet webhook{submissionTarget === 'sheet' ? ' · active' : ''}
              </span>
              <StaffSecretField
                id="drop-sheet-webhook"
                value={dropSheetWebhookUrl}
                onChange={setDropSheetWebhookUrl}
                placeholder="https://script.google.com/macros/s/…/exec"
              />
            </label>
            <label className="block">
              <span className={`${staffSurface.sectionCode} mb-1 block`}>
                API URL{submissionTarget === 'api' ? ' · active' : ''}
              </span>
              <StaffSecretField
                id="drop-api-url"
                value={dropApiUrl}
                onChange={setDropApiUrl}
                placeholder="https://example.com/drop-intake"
              />
            </label>
            <label className="block">
              <span className={`${staffSurface.sectionCode} mb-1 block`}>Audit log webhook</span>
              <StaffSecretField
                id="drop-log-webhook"
                value={dropLogWebhookUrl}
                onChange={setDropLogWebhookUrl}
                placeholder="Optional Discord webhook for every submit attempt"
              />
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <StaffButton
                variant="primary"
                className="min-h-11"
                onClick={() => void saveRelay()}
                disabled={relaySaving}
              >
                {relaySaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save relay
              </StaffButton>
              <StaffButton
                className="min-h-11"
                onClick={() => void loadRelay()}
                disabled={relayLoading}
              >
                <RefreshCw className="h-4 w-4" />
                Refresh
              </StaffButton>
            </div>
          </div>
        )}
      </StaffSheet>
    </div>
  );
}
