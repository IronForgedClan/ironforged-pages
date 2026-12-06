/**
 * /staff/web-admin/controls: developer / super-admin console. Developer or super_admin role
 * (staff.web-admin).
 *
 * Hosts the "View Access As" development toggle, which lets a
 * super-admin enable the navbar access-preview dropdowns used to simulate how
 * the site looks for other ranks/teams. It stays off by default so the preview
 * UI never shows up in normal use.
 */

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { StaffButton } from '@/components/staff/StaffButton';
import { StaffPageHeader } from '@/components/staff/StaffPageHeader';
import { StaffSecretField } from '@/components/staff/StaffSecretField';
import { staffSurface } from '@/components/staff/staffTheme';
import { API_URLS } from '@/lib/api-config';
import { jsonAuthHeaders } from '@/lib/apiClient';
import { Check, Code2, Eye, Lightbulb, Loader2, Save, ShieldAlert } from 'lucide-react';

/**
 * Accessible on/off switch styled for the ember-ops console.
 */
function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center border transition-colors ${
        checked ? 'border-[#e24f12] bg-[#e24f12]/80' : 'border-[#5c4037] bg-[#0e0c0a]'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform border border-[#5c4037] bg-[#f3e8df] transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

/**
 * Suggestion webhook settings as a stacked section (not a card).
 */
function SuggestionWebhookSection() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const endpoint = `${API_URLS.API}/clan/app-config/suggestion-webhook`;

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch(endpoint, { credentials: 'include', headers: jsonAuthHeaders() });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || `Failed to load config (${res.status}).`);
        if (alive) setUrl(String(data?.url || ''));
      } catch (loadError) {
        if (alive) {
          setError(loadError instanceof Error ? loadError.message : 'Failed to load config.');
        }
      } finally {
        if (alive) setLoading(false);
      }
    };
    void load();
    return () => {
      alive = false;
    };
  }, [endpoint]);

  const handleSave = async (): Promise<void> => {
    setError(null);
    setSaved(false);
    setSaving(true);
    try {
      const res = await fetch(endpoint, {
        method: 'PUT',
        credentials: 'include',
        headers: jsonAuthHeaders(),
        body: JSON.stringify({ url: url.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || `Failed to save (${res.status}).`);
      setUrl(String(data?.url || ''));
      setSaved(true);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Failed to save config.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-4 border-t border-[#5c4037] pt-8">
      <div>
        <p className="staff-section-code mb-2">cfg.webhook</p>
        <h2 className="staff-serif flex items-center gap-2 text-xl text-[#f3e8df]">
          <Lightbulb className="h-5 w-5 text-[#e8a060]" />
          Suggestion Box Webhook
        </h2>
        <p className={`mt-2 max-w-2xl ${staffSurface.prose}`}>
          Discord webhook that member suggestions are posted to. Suggestions are always archived
          server-side; leave this blank to disable the Discord relay only.
        </p>
      </div>
      {loading ? (
        <div className={`flex items-center gap-2 ${staffSurface.prose}`}>
          <Loader2 className="h-4 w-4 animate-spin text-[#e8a060]" />
          Loading current setting…
        </div>
      ) : (
        <div className="space-y-3">
          <StaffSecretField
            id="suggestion-webhook-url"
            value={url}
            onChange={(next) => {
              setUrl(next);
              setSaved(false);
            }}
            placeholder="https://discord.com/api/webhooks/…"
            disabled={saving}
          />
          <div className="flex items-center gap-3">
            <StaffButton type="button" variant="primary" onClick={handleSave} disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Saving…
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" /> Save
                </>
              )}
            </StaffButton>
            {saved && (
              <span className="staff-stamp border-[#3dba7a] text-[#3dba7a]">
                <Check className="h-3.5 w-3.5" /> ok
              </span>
            )}
          </div>
        </div>
      )}
      {error && (
        <div className="border border-[#f07178] bg-[#f07178]/10 px-3 py-2 text-sm text-[#f07178]">
          {error}
        </div>
      )}
    </section>
  );
}

/**
 * Web Admin — stacked sections on one work surface (not a card stack).
 */
export function StaffWebAdminPage() {
  const { user, loading, isSuperAdmin, accessViewEnabled, setAccessViewEnabled } = useAuth();

  if (loading || !user) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-[#e8a060]" />
      </div>
    );
  }

  return (
    <div className={staffSurface.page}>
      <StaffPageHeader
        sectionCode="staff.web_admin"
        title="Web Admin"
        description="Developer-only site controls."
        icon={<Code2 className="h-5 w-5" />}
      />

      <div className="space-y-0">
        <section className="space-y-4 pb-8">
          <div>
            <p className="staff-section-code mb-2">cfg.access</p>
            <h2 className="staff-serif flex items-center gap-2 text-xl text-[#f3e8df]">
              <Eye className="h-5 w-5 text-[#e8a060]" />
              View Access As
            </h2>
            <p className={`mt-2 max-w-2xl ${staffSurface.prose}`}>
              Development tool. When enabled, super-admins get Rank and Team dropdowns in the
              profile menu to preview the site as other ranks/teams. Turn it off to hide the preview
              UI and restore your real access.
            </p>
          </div>
          <div className="flex items-center justify-between gap-4 border-y border-[#5c4037] py-4">
            <div>
              <p className="staff-mono text-sm font-bold uppercase tracking-wide text-[#f3e8df]">
                Enable access preview
              </p>
              <p className={`text-xs ${staffSurface.prose}`}>
                {accessViewEnabled
                  ? 'Preview dropdowns are visible.'
                  : 'Preview dropdowns are hidden.'}
              </p>
            </div>
            <Toggle
              checked={accessViewEnabled}
              onChange={setAccessViewEnabled}
              label="Enable view access as"
            />
          </div>

          {!isSuperAdmin && (
            <div className="flex items-start gap-2 text-sm text-[#e8a060]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                You can toggle this setting, but the preview dropdowns only appear for super-admin
                accounts.
              </span>
            </div>
          )}
        </section>

        <SuggestionWebhookSection />
      </div>
    </div>
  );
}
