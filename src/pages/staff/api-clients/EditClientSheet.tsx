/** Edit sheet for one API client: name, scopes and holder. Saves only what changed. */
import { useEffect, useRef, useState } from 'react';
import { StaffButton } from '@/components/staff/StaffButton';
import { StaffSheet } from '@/components/staff/StaffSheet';
import { staffSurface } from '@/components/staff/staffTheme';
import { diffClient } from './clientEdits';
import { HolderPicker, ScopeCheckboxes } from './formFields';
import type { ClientPatch } from './clientEdits';
import type { ApiClient, Holder } from './types';

/** Inline sheet; `onSave` receives only the changed fields. */
export function EditClientSheet({
  client,
  holders,
  busy,
  onSave,
  onCancel,
}: {
  client: ApiClient;
  holders: Holder[];
  busy: boolean;
  onSave: (patch: ClientPatch) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(client.name);
  const [scopes, setScopes] = useState(client.scopes);
  const [issuedTo, setIssuedTo] = useState(client.issued_to);
  const nameRef = useRef<HTMLInputElement>(null);
  // Focusing scrolls the sheet into view, which matters on a phone where the row is far above.
  useEffect(() => nameRef.current?.focus(), []);
  const patch = diffClient(client, { name: name.trim(), scopes, issuedTo });
  const changed = Object.keys(patch).length > 0;

  return (
    <div role="region" aria-label="Edit client">
      <StaffSheet title={`Edit ${client.name}`}>
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="text-sm text-[var(--if-text)]">Name</span>
            <input
              ref={nameRef}
              value={name}
              maxLength={80}
              onChange={(e) => setName(e.target.value)}
              className={`${staffSurface.input} min-h-[44px]`}
            />
          </label>
          <ScopeCheckboxes
            picked={scopes}
            onToggle={(s) =>
              setScopes((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]))
            }
          />
          <HolderPicker holders={holders} value={issuedTo} onChange={setIssuedTo} />
          <div className="flex flex-wrap gap-2">
            <StaffButton
              variant="primary"
              className="min-h-[44px]"
              disabled={busy || !changed || !name.trim() || !scopes.length}
              onClick={() => onSave(patch)}
            >
              Save
            </StaffButton>
            <StaffButton variant="ghost" className="min-h-[44px]" onClick={onCancel}>
              Cancel
            </StaffButton>
          </div>
        </div>
      </StaffSheet>
    </div>
  );
}
