/**
 * /staff/web-admin/api-clients: keys for the read-only /v1 bot API. Super admin only
 * (staff.web-admin.api-clients).
 *
 * Data: /admin/api-clients (list, create, PATCH, renew, DELETE) and /admin/api-clients/holders
 * (ironforged-services src/routes/admin.js). The key comes back once, from POST or renew, and is
 * never listed again. Every client request carries `?target=` so prod and staging never mix.
 * On staging, Production goes straight to prod's API with a separate prod sign-in
 * (src/lib/prodKeys.ts); the staging API never touches prod keys.
 */
import { Fragment, useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, Copy, Loader2 } from 'lucide-react';
import { StaffButton } from '@/components/staff/StaffButton';
import { StaffSegmented } from '@/components/staff/StaffSegmented';
import { staffSurface } from '@/components/staff/staffTheme';
import { isNonProductionSiteHost, publicPluginApiOrigin } from '@/lib/api-config';
import {
  forgetProdKeysToken,
  keysEndpoint,
  prodKeysLoginUrl,
  prodKeysToken,
  rememberTarget,
  rememberedTarget,
} from '@/lib/prodKeys';
import { ClientRow, type RowMode } from './api-clients/ClientRow';
import { EditClientSheet } from './api-clients/EditClientSheet';
import { HolderPicker, ScopeCheckboxes, ValidForSelect } from './api-clients/formFields';
import { DEFAULT_VALID_FOR, toValidDays } from './api-clients/validFor';
import type { ClientPatch } from './api-clients/clientEdits';
import type { ApiClient, Holder } from './api-clients/types';

type NewKey = { name: string; key: string; replaces?: string; oldRevoked?: boolean };

const TARGET_LABEL: Record<string, string> = { prod: 'Production', staging: 'Staging' };

/** Reads `{ error }` from a failed response, falling back to a plain sentence. */
async function failure(res: Response, fallback: string): Promise<Error> {
  const body = await res.json().catch(() => ({}));
  return new Error(typeof body?.error === 'string' ? body.error : `${fallback} (${res.status}).`);
}

/** Super-admin page for creating, editing, renewing and revoking bot API keys. */
export function StaffApiClientsPage() {
  const [clients, setClients] = useState<ApiClient[] | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [targets, setTargets] = useState<string[]>([]);
  const [holders, setHolders] = useState<Holder[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [validFor, setValidFor] = useState(DEFAULT_VALID_FOR);
  const [issuedTo, setIssuedTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [newKey, setNewKey] = useState<NewKey | null>(null);
  const [copied, setCopied] = useState(false);
  const [rowMode, setRowMode] = useState<{ id: string; mode: RowMode } | null>(null);
  const [editing, setEditing] = useState<ApiClient | null>(null);
  const [holderFilter, setHolderFilter] = useState('');
  const [confirmingAll, setConfirmingAll] = useState(false);
  const [needsProdLogin, setNeedsProdLogin] = useState(false);

  const latestLoad = useRef(0);
  const loadedTarget = useRef<string | null>(null);
  /** Targets this site's own API offers; null until it has answered once. */
  const localTargets = useRef<string[] | null>(null);

  /** On staging, whose API can't manage prod keys, Production is offered through prod itself. */
  const prodThroughProd = () =>
    isNonProductionSiteHost() && !localTargets.current?.includes('prod');
  const viaProd = (t?: string) => t === 'prod' && prodThroughProd();

  /** One API call on a client route; always carries the loaded target. */
  const send = (path: string, method: string, body?: unknown) => {
    const { base, init } = keysEndpoint(viaProd(target ?? undefined), body !== undefined);
    return fetch(`${base}${path}${target ? `?target=${encodeURIComponent(target)}` : ''}`, {
      ...init,
      method,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  };

  /** Clears anything open when the page moves to another environment, and loads its holders. */
  const enter = (next: string, remote: boolean, signedIn: boolean) => {
    if (next === loadedTarget.current) return;
    // Anything open belongs to the environment we just left.
    setNewKey(null);
    setEditing(null);
    setRowMode(null);
    setConfirmingAll(false);
    setHolderFilter('');
    setHolders([]);
    loadedTarget.current = next;
    if (!signedIn) return;
    const { base, init } = keysEndpoint(remote, false);
    void (async () => {
      try {
        const res = await fetch(`${base}/holders`, init);
        if (!res.ok) throw await failure(res, 'Could not load holders');
        if (loadedTarget.current === next)
          setHolders(((await res.json()).holders ?? []) as Holder[]);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not load holders.');
      }
    })();
  };

  /**
   * Loads the list. With no target the Worker answers for its own. Production through prod
   * without a prod sign-in shows the sign-in prompt instead of calling anything.
   * @returns Whether the list loaded; on failure the error banner already says why.
   */
  const loadFor = useCallback(async (forTarget?: string) => {
    const mine = ++latestLoad.current;
    const remote = viaProd(forTarget);
    const askProdLogin = () => {
      enter('prod', true, false);
      setClients(null);
      setTarget('prod');
      setNeedsProdLogin(true);
      setError(null);
      rememberTarget('prod');
      return false;
    };
    if (remote && !prodKeysToken()) return askProdLogin();
    try {
      const { base, init } = keysEndpoint(remote, false);
      const res = await fetch(
        `${base}${forTarget ? `?target=${encodeURIComponent(forTarget)}` : ''}`,
        init,
      );
      if (remote && res.status === 401) {
        forgetProdKeysToken();
        return mine === latestLoad.current ? askProdLogin() : false;
      }
      if (!res.ok) throw await failure(res, 'Could not load API clients');
      const body = await res.json();
      // A newer load (a target switch) owns the page; this answer is for the old one.
      if (mine !== latestLoad.current) return false;
      if (!remote) localTargets.current = body.targets as string[];
      enter(body.target, remote, true);
      setNeedsProdLogin(false);
      setClients(body.clients as ApiClient[]);
      setTarget(body.target as string);
      setTargets(body.targets as string[]);
      rememberTarget(body.target);
      setError(null);
      return true;
    } catch (e) {
      if (mine === latestLoad.current)
        setError(e instanceof Error ? e.message : 'Could not load API clients.');
      return false;
    }
    // viaProd and enter read only refs and state setters, so the callback never goes stale.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reload = () => loadFor(target ?? undefined);

  useEffect(() => {
    void loadFor(rememberedTarget());
  }, [loadFor]);

  /** Runs one write with the busy flag and the error banner around it. */
  const act = async (fn: () => Promise<void>, fallback: string) => {
    setError(null);
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : fallback);
    } finally {
      setBusy(false);
    }
  };

  const switchTarget = (next: string) =>
    void act(async () => {
      rememberTarget(next);
      await loadFor(next);
    }, 'Could not switch environment.');

  const create = (e: FormEvent) => {
    e.preventDefault();
    void act(async () => {
      const res = await send('', 'POST', {
        name: name.trim(),
        scopes: picked,
        validDays: toValidDays(validFor),
        ...(issuedTo ? { issuedTo } : {}),
      });
      if (res.status === 409) throw new Error('A client with that name already exists.');
      if (!res.ok) throw await failure(res, 'Could not create the client');
      const body = await res.json();
      setNewKey({ name: body.client.name, key: body.key });
      setCopied(false);
      setName('');
      setPicked([]);
      setValidFor(DEFAULT_VALID_FOR);
      setIssuedTo(null);
      await reload();
    }, 'Could not create the client.');
  };

  const save = (client: ApiClient, patch: ClientPatch) =>
    void act(async () => {
      const res = await send(`/${encodeURIComponent(client.id)}`, 'PATCH', patch);
      if (res.status === 409) throw new Error('A client with that name already exists.');
      if (!res.ok) throw await failure(res, 'Could not save the client');
      setEditing(null);
      await reload();
    }, 'Could not save the client.');

  const renew = (client: ApiClient, days: string) =>
    void act(async () => {
      const res = await send(`/${encodeURIComponent(client.id)}/renew`, 'POST', {
        validDays: toValidDays(days),
      });
      if (!res.ok) throw await failure(res, 'Could not renew the client');
      const body = await res.json();
      setRowMode(null);
      setNewKey({ name: body.client.name, key: body.key, replaces: body.replaces });
      setCopied(false);
      await reload();
    }, 'Could not renew the client.');

  /** DELETE one key; a 404 means another admin got there first, which is the goal anyway. */
  const deleteKey = async (id: string) => {
    const res = await send(`/${encodeURIComponent(id)}`, 'DELETE');
    if (res.status !== 404 && !res.ok) throw await failure(res, 'Could not revoke the client');
    return res.status;
  };

  const revoke = (id: string) =>
    void act(async () => {
      const status = await deleteKey(id);
      setRowMode(null);
      const loaded = await reload();
      // After reload(), which clears the error; a failed reload keeps its own error.
      if (status === 404 && loaded) setError('Client not found or already revoked.');
    }, 'Could not revoke the client.');

  const revokeOld = (replaces: string) =>
    void act(async () => {
      const status = await deleteKey(replaces);
      setNewKey((k) => k && { ...k, replaces: undefined, oldRevoked: status !== 404 });
      const loaded = await reload();
      if (status === 404 && loaded) setError('Old key not found. Check the list.');
    }, 'Could not revoke the old key.');

  const revokeAll = (ids: string[]) =>
    void act(async () => {
      for (const id of ids) await deleteKey(id);
      setConfirmingAll(false);
      await reload();
    }, 'Could not revoke the keys.');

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

  const now = new Date();
  const holderOptions = [
    ...new Map(
      (clients ?? []).filter((c) => c.issued_to).map((c) => [c.issued_to!, c.issued_to_name]),
    ),
  ];
  const shown = (clients ?? []).filter((c) => !holderFilter || c.issued_to === holderFilter);
  const filterName = holderOptions.find(([id]) => id === holderFilter)?.[1] ?? holderFilter;
  const liveOfHolder = shown.filter((c) => !c.revoked_at).map((c) => c.id);
  const btn = 'min-h-[44px]';
  const shownTargets = prodThroughProd()
    ? ['prod', ...(localTargets.current ?? ['staging']).filter((t) => t !== 'prod')]
    : targets;

  return (
    <div className="w-full min-w-0 space-y-3 py-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className={`${staffSurface.title} text-2xl`}>API clients</h1>
          <p className={staffSurface.mono}>Keys for the read-only bot API.</p>
          {target ? (
            <p
              className={`${staffSurface.mono} font-bold ${target === 'prod' ? 'text-[#f07178]' : ''}`}
            >
              Managing: {TARGET_LABEL[target] ?? target}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {shownTargets.length > 1 && target ? (
            <StaffSegmented
              label="Environment"
              value={target}
              onChange={switchTarget}
              disabled={busy}
              options={shownTargets.map((t) => ({
                value: t,
                label: TARGET_LABEL[t] ?? t,
                danger: t === 'prod',
              }))}
            />
          ) : null}
          <StaffButton size="sm" className={btn} asChild>
            <a href={`${publicPluginApiOrigin()}/docs`} target="_blank" rel="noreferrer">
              API docs
            </a>
          </StaffButton>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="break-words border border-[#f07178] bg-[#f07178]/10 px-3 py-2.5 text-sm text-[#f07178]"
        >
          {error}
        </div>
      ) : null}

      {needsProdLogin ? (
        <section className="staff-sheet space-y-2 p-4" aria-label="Production sign-in">
          <p className="text-sm text-[var(--if-text)]">
            Production keys live on the production site. Sign in there once for this tab; you come
            back here.
          </p>
          <StaffButton variant="primary" className={btn} asChild>
            <a href={prodKeysLoginUrl()}>Sign in to production</a>
          </StaffButton>
        </section>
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
            <StaffButton className={btn} onClick={() => void copy()}>
              {copied ? (
                <Check className="h-4 w-4" aria-hidden />
              ) : (
                <Copy className="h-4 w-4" aria-hidden />
              )}
              {copied ? 'Copied' : 'Copy'}
            </StaffButton>
            <StaffButton variant="ghost" className={btn} onClick={() => setNewKey(null)}>
              Done
            </StaffButton>
          </div>
          {newKey.replaces ? (
            <StaffButton
              variant="danger"
              className={`${btn} !whitespace-normal text-left`}
              disabled={busy}
              onClick={() => revokeOld(newKey.replaces!)}
            >
              I've switched over — revoke the old key
            </StaffButton>
          ) : newKey.oldRevoked ? (
            <p className={staffSurface.mono}>The old key is revoked.</p>
          ) : null}
        </section>
      ) : null}

      {needsProdLogin ? null : (
        <form onSubmit={create} className="staff-sheet space-y-3 p-4">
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
          <ScopeCheckboxes picked={picked} onToggle={toggle} />
          <ValidForSelect value={validFor} onChange={setValidFor} />
          <HolderPicker holders={holders} value={issuedTo} onChange={setIssuedTo} />
          <StaffButton
            type="submit"
            variant="primary"
            className={btn}
            disabled={busy || !name.trim() || !picked.length}
          >
            Create client
          </StaffButton>
        </form>
      )}

      {needsProdLogin ? null : (
        <section aria-label="Clients" className="staff-sheet p-1">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-1 pt-2">
            <h2 className={`${staffSurface.mono} uppercase tracking-wide`}>Clients</h2>
            {holderOptions.length ? (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter by holder"
                  value={holderFilter}
                  onChange={(e) => {
                    setHolderFilter(e.target.value);
                    setConfirmingAll(false);
                  }}
                  className={`${staffSurface.select} ${btn} w-auto`}
                >
                  <option value="">All holders</option>
                  {holderOptions.map(([id, holderName]) => (
                    <option key={id} value={id}>
                      {holderName ?? id}
                    </option>
                  ))}
                </select>
                {holderFilter && liveOfHolder.length && !confirmingAll ? (
                  <StaffButton
                    variant="danger"
                    className={btn}
                    aria-label={`Revoke all for ${filterName}`}
                    onClick={() => setConfirmingAll(true)}
                  >
                    Revoke all for {filterName}
                  </StaffButton>
                ) : null}
                {confirmingAll ? (
                  <>
                    <StaffButton
                      variant="danger"
                      className={btn}
                      disabled={busy}
                      aria-label={`Confirm revoke all for ${filterName}`}
                      onClick={() => revokeAll(liveOfHolder)}
                    >
                      Confirm revoke all ({liveOfHolder.length})
                    </StaffButton>
                    <StaffButton
                      variant="ghost"
                      className={btn}
                      onClick={() => setConfirmingAll(false)}
                    >
                      Cancel
                    </StaffButton>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
          {clients === null ? (
            !error ? (
              <p className={`flex items-center gap-2 px-3 py-2 ${staffSurface.prose}`}>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading…
              </p>
            ) : null
          ) : shown.length === 0 ? (
            <p className={`px-3 py-2 ${staffSurface.prose}`}>No API clients yet.</p>
          ) : (
            <ul>
              {shown.map((c) => (
                <Fragment key={c.id}>
                  <ClientRow
                    c={c}
                    now={now}
                    busy={busy}
                    mode={rowMode?.id === c.id ? rowMode.mode : null}
                    onMode={(mode) => setRowMode(mode && { id: c.id, mode })}
                    onEdit={() => setEditing(c)}
                    onRevoke={() => revoke(c.id)}
                    onRenew={(days) => renew(c, days)}
                  />
                  {editing?.id === c.id ? (
                    <li className="px-1 py-2">
                      <EditClientSheet
                        client={editing}
                        holders={holders}
                        busy={busy}
                        onSave={(patch) => save(editing, patch)}
                        onCancel={() => setEditing(null)}
                      />
                    </li>
                  ) : null}
                </Fragment>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
