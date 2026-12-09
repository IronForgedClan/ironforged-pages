/** Form pieces shared by the create form, the renew confirm and the edit sheet. */
import { useState } from 'react';
import { staffSurface } from '@/components/staff/staffTheme';
import { VALID_FOR } from './validFor';
import { API_SCOPES, type Holder } from './types';

/** The "Valid for" select, used when creating and when renewing. */
export function ValidForSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <label className="flex flex-wrap items-center gap-2 text-sm text-[var(--if-text)]">
      Valid for
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${staffSurface.select} min-h-[44px] w-auto`}
      >
        {VALID_FOR.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Scope checkboxes; `picked` is the selected scope list. */
export function ScopeCheckboxes({
  picked,
  onToggle,
}: {
  picked: string[];
  onToggle: (scope: string) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm text-[var(--if-text)]">Scopes</legend>
      <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2 lg:grid-cols-3">
        {API_SCOPES.map((scope) => (
          <label key={scope} className="staff-mono flex min-h-[44px] items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-5 w-5 shrink-0"
              checked={picked.includes(scope)}
              onChange={() => onToggle(scope)}
            />
            {scope}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Searchable holder choice: a text filter above a select; `null` means no holder. */
export function HolderPicker({
  holders,
  value,
  onChange,
}: {
  holders: Holder[];
  value: string | null;
  onChange: (next: string | null) => void;
}) {
  const [search, setSearch] = useState('');
  const q = search.trim().toLowerCase();
  // The current pick stays listed even when the search hides it, or the select would go blank.
  const shown = holders.filter((h) => h.id === value || h.name.toLowerCase().includes(q));
  return (
    <div className="space-y-1">
      <span className="text-sm text-[var(--if-text)]">Holder (optional)</span>
      <div className="flex flex-wrap gap-2">
        <input
          aria-label="Search holders"
          placeholder="Search…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={`${staffSurface.input} min-h-[44px] min-w-0 flex-1 basis-40`}
        />
        <select
          aria-label="Holder"
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value || null)}
          className={`${staffSurface.select} min-h-[44px] min-w-0 flex-1 basis-40`}
        >
          <option value="">No holder</option>
          {shown.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
