/** One client row: status, holder, scopes, and Edit / Renew / Revoke while the key is not revoked. */
import { StaffButton } from '@/components/staff/StaffButton';
import { staffSurface } from '@/components/staff/staffTheme';
import { clientStatus, formatDay } from './clientStatus';
import { ValidForSelect } from './formFields';
import { DEFAULT_VALID_FOR } from './validFor';
import type { ApiClient } from './types';

const TONE = {
  revoked: 'text-[#f07178]',
  expired: 'text-[#f07178]',
  expiring: 'text-[var(--if-osrs-yellow)]',
  active: '',
  'no-expiry': '',
} as const;

const btn = 'min-h-[44px]';

/** Which inline confirm the row is showing, if any. */
export type RowMode = { kind: 'revoke' } | { kind: 'renew'; validFor: string } | null;

/** One `<li>`; the page owns which row shows a confirm and what each action does. */
export function ClientRow({
  c,
  now,
  busy,
  mode,
  onMode,
  onEdit,
  onRevoke,
  onRenew,
}: {
  c: ApiClient;
  now: Date;
  busy: boolean;
  mode: RowMode;
  onMode: (mode: RowMode) => void;
  onEdit: () => void;
  onRevoke: () => void;
  onRenew: (validFor: string) => void;
}) {
  const status = clientStatus(c, now);
  return (
    <li className="space-y-1 border-t border-[rgba(255,178,92,0.08)] px-3 py-2.5 first:border-t-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="min-w-0 break-words font-semibold text-[var(--if-text)]">{c.name}</span>
        <span className={`${staffSurface.mono} ${TONE[status.kind]}`}>
          {c.revoked_at ? `Revoked ${formatDay(c.revoked_at)}` : status.label}
        </span>
      </div>
      <p className={`${staffSurface.mono} break-words`}>{c.scopes.join(', ')}</p>
      <p className={staffSurface.mono}>
        {c.issued_to ? `Held by ${c.issued_to_name ?? c.issued_to} · ` : ''}
        Created {formatDay(c.created_at)} ·{' '}
        {c.last_used_at ? `last used ${formatDay(c.last_used_at)}` : 'never used'}
      </p>
      {c.revoked_at ? null : mode?.kind === 'renew' ? (
        <div className="flex flex-wrap items-center gap-2">
          <ValidForSelect
            value={mode.validFor}
            onChange={(v) => onMode({ kind: 'renew', validFor: v })}
          />
          <StaffButton
            size="sm"
            variant="primary"
            className={btn}
            disabled={busy}
            aria-label={`Confirm renew ${c.name}`}
            onClick={() => onRenew(mode.validFor)}
          >
            Confirm renew
          </StaffButton>
          <StaffButton size="sm" variant="ghost" className={btn} onClick={() => onMode(null)}>
            Cancel
          </StaffButton>
        </div>
      ) : mode?.kind === 'revoke' ? (
        <div className="flex flex-wrap gap-2">
          <StaffButton
            size="sm"
            variant="danger"
            className={btn}
            disabled={busy}
            aria-label={`Confirm revoke ${c.name}`}
            onClick={onRevoke}
          >
            Confirm revoke
          </StaffButton>
          <StaffButton size="sm" variant="ghost" className={btn} onClick={() => onMode(null)}>
            Cancel
          </StaffButton>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <StaffButton
            size="sm"
            className={btn}
            aria-label={`Edit ${c.name}`}
            disabled={busy}
            onClick={onEdit}
          >
            Edit
          </StaffButton>
          <StaffButton
            size="sm"
            className={btn}
            aria-label={`Renew ${c.name}`}
            disabled={busy}
            onClick={() => onMode({ kind: 'renew', validFor: DEFAULT_VALID_FOR })}
          >
            Renew
          </StaffButton>
          <StaffButton
            size="sm"
            variant="danger"
            className={btn}
            aria-label={`Revoke ${c.name}`}
            disabled={busy}
            onClick={() => onMode({ kind: 'revoke' })}
          >
            Revoke
          </StaffButton>
        </div>
      )}
    </li>
  );
}
