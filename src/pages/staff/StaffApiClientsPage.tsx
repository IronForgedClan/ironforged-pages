/**
 * /staff/web-admin/api-clients: keys for the read-only /v1 bot API. Super admin only
 * (staff.web-admin.api-clients).
 *
 * Data: GET/POST /admin/api-clients and DELETE /admin/api-clients/:id (ironforged-services
 * src/routes/admin.js). The key comes back once, from POST, and is never listed again.
 */
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Check, Copy, Loader2 } from 'lucide-react';
import { StaffButton } from '@/components/staff/StaffButton';
import { staffSurface } from '@/components/staff/staffTheme';
import { API_URLS, publicPluginApiOrigin } from '@/lib/api-config';
import { authHeaders, jsonAuthHeaders } from '@/lib/apiClient';

/** Mirrors API_SCOPES in ironforged-services src/lib/apiClients.js. */
const API_SCOPES = [
  'applicants:read',
  'events:read',
  'attendance:read',
  'seasonal:read',
  'activity:read',
  'competitions:read',
  'metrics:read',
];

type ApiClient = {
  id: string;
  name: string;
  scopes: string[];
  created_at: string;
  created_by: string | null;
  last_used_at: string | null;
  revoked_at: string | null;
};

const day = (iso: string) => new Date(iso).toLocaleDateString([], { dateStyle: 'medium' });

/** Reads `{ error }` from a failed response, falling back to a plain sentence. */
async function failure(res: Response, fallback: string): Promise<Error> {
  const body = await res.json().catch(() => ({}));
  return new Error(typeof body?.error === 'string' ? body.error : `${fallback} (${res.status}).`);
}

export function StaffApiClientsPage() {
  const [clients, setClients] = useState<ApiClient[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [newKey, setNewKey] = useState<{ name: string; key: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);

  /** @returns Whether the list loaded; on failure the error banner already says why. */
  const load = useCallback(async () => {
    try {
      const res = await fetch(`${API_URLS.API}/admin/api-clients`, {
        credentials: 'include',
        headers: authHeaders(),
      });
      if (!res.ok) throw await failure(res, 'Could not load API clients');
      setClients((await res.json()).clients as ApiClient[]);
      setError(null);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load API clients.');
      return false;
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`${API_URLS.API}/admin/api-clients`, {
        method: 'POST',
        credentials: 'include',
        headers: jsonAuthHeaders(),
        body: JSON.stringify({ name: name.trim(), scopes: picked }),
      });
      if (res.status === 409) throw new Error('A client with that name already exists.');
      if (!res.ok) throw await failure(res, 'Could not create the client');
      const body = await res.json();
      setNewKey({ name: body.client.name, key: body.key });
      setCopied(false);
      setName('');
      setPicked([]);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the client.');
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (id: string) => {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`${API_URLS.API}/admin/api-clients/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: authHeaders(),
      });
      if (res.status !== 404 && !res.ok) throw await failure(res, 'Could not revoke the client');
      setConfirming(null);
      const loaded = await load();
      // After load(), which clears the error; 404 means another admin got there first. A failed
      // reload keeps its own error.
      if (res.status === 404 && loaded) setError('Client not found or already revoked.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not revoke the client.');
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!newKey) return;
    setError(null);
    try {
      await navigator.clipboard.writeText(newKey.key);
      setCopied(true);
    } catch {
      setError('Copy failed. Select the key and copy it by hand.');
    }
  };

  const toggle = (scope: string) =>
    setPicked((p) => (p.includes(scope) ? p.filter((s) => s !== scope) : [...p, scope]));

  return (
    <div className="w-full min-w-0 space-y-3 py-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className={`${staffSurface.title} text-2xl`}>API clients</h1>
          <p className={staffSurface.mono}>Keys for the read-only bot API.</p>
        </div>
        <StaffButton size="sm" asChild>
          <a href={`${publicPluginApiOrigin()}/docs`} target="_blank" rel="noreferrer">
            API docs
          </a>
        </StaffButton>
      </div>

      {error ? (
        <div
          role="alert"
          className="break-words border border-[#f07178] bg-[#f07178]/10 px-3 py-2.5 text-sm text-[#f07178]"
        >
          {error}
        </div>
      ) : null}

      {newKey ? (
        <section className="staff-sheet space-y-2 p-4" aria-label="New API key">
          <p className="text-sm text-[var(--if-text)]">
            Key for <strong>{newKey.name}</strong>. It will not be shown again, so copy it now.
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              aria-label="API key"
              readOnly
              value={newKey.key}
              onFocus={(e) => e.currentTarget.select()}
              className={`${staffSurface.input} min-w-0 flex-1 basis-60`}
            />
            <StaffButton onClick={() => void copy()}>
              {copied ? (
                <Check className="h-4 w-4" aria-hidden />
              ) : (
                <Copy className="h-4 w-4" aria-hidden />
              )}
              {copied ? 'Copied' : 'Copy'}
            </StaffButton>
            <StaffButton variant="ghost" onClick={() => setNewKey(null)}>
              Done
            </StaffButton>
          </div>
        </section>
      ) : null}

      <form onSubmit={(e) => void create(e)} className="staff-sheet space-y-3 p-4">
        <h2 className={`${staffSurface.mono} uppercase tracking-wide`}>New client</h2>
        <label className="block space-y-1">
          <span className="text-sm text-[var(--if-text)]">Name</span>
          <input
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            className={staffSurface.input}
          />
        </label>
        <fieldset>
          <legend className="mb-1 text-sm text-[var(--if-text)]">Scopes</legend>
          <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2 lg:grid-cols-3">
            {API_SCOPES.map((scope) => (
              <label
                key={scope}
                className="staff-mono flex min-h-[2.25rem] items-center gap-2 text-sm"
              >
                <input
                  type="checkbox"
                  className="h-5 w-5 shrink-0"
                  checked={picked.includes(scope)}
                  onChange={() => toggle(scope)}
                />
                {scope}
              </label>
            ))}
          </div>
        </fieldset>
        <StaffButton
          type="submit"
          variant="primary"
          disabled={busy || !name.trim() || !picked.length}
        >
          Create client
        </StaffButton>
      </form>

      <section aria-label="Clients" className="staff-sheet p-1">
        <h2 className={`${staffSurface.mono} px-3 pb-1 pt-2 uppercase tracking-wide`}>Clients</h2>
        {clients === null ? (
          !error ? (
            <p className={`flex items-center gap-2 px-3 py-2 ${staffSurface.prose}`}>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading…
            </p>
          ) : null
        ) : clients.length === 0 ? (
          <p className={`px-3 py-2 ${staffSurface.prose}`}>No API clients yet.</p>
        ) : (
          <ul>
            {clients.map((c) => (
              <li
                key={c.id}
                className="space-y-1 border-t border-[rgba(255,178,92,0.08)] px-3 py-2.5 first:border-t-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="min-w-0 break-words font-semibold text-[var(--if-text)]">
                    {c.name}
                  </span>
                  {c.revoked_at ? (
                    <span className={`${staffSurface.mono} text-[#f07178]`}>
                      Revoked {day(c.revoked_at)}
                    </span>
                  ) : confirming === c.id ? (
                    <span className="flex flex-wrap gap-2">
                      <StaffButton
                        size="sm"
                        variant="danger"
                        disabled={busy}
                        aria-label={`Confirm revoke ${c.name}`}
                        onClick={() => void revoke(c.id)}
                      >
                        Confirm revoke
                      </StaffButton>
                      <StaffButton size="sm" variant="ghost" onClick={() => setConfirming(null)}>
                        Cancel
                      </StaffButton>
                    </span>
                  ) : (
                    <StaffButton
                      size="sm"
                      variant="danger"
                      aria-label={`Revoke ${c.name}`}
                      onClick={() => setConfirming(c.id)}
                    >
                      Revoke
                    </StaffButton>
                  )}
                </div>
                <p className={`${staffSurface.mono} break-words`}>{c.scopes.join(', ')}</p>
                <p className={staffSurface.mono}>
                  Created {day(c.created_at)} ·{' '}
                  {c.last_used_at ? `last used ${day(c.last_used_at)}` : 'never used'}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
