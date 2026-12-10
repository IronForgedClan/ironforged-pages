/**
 * /staff/users: who is signed in, and how their Discord account, clan roster entry and site roles
 * line up. Admiral+ rank only (route key staff.users). Parts live in ./users/.
 */
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RefreshCw, Trash2, Upload, Users } from 'lucide-react';
import { StaffButton } from '@/components/staff/StaffButton';
import { StaffPageHeader } from '@/components/staff/StaffPageHeader';
import { staffSurface } from '@/components/staff/staffTheme';
import { ImportSheet } from './users/ImportSheet';
import { PeopleList } from './users/PeopleList';
import { PersonPanel } from './users/PersonPanel';
import { PurgeDialog } from './users/PurgeDialog';
import { ProblemStrip } from './users/ProblemStrip';
import { countBuckets, filterUsers, type BucketId } from './users/userProblems';
import { useStaffUsers } from './users/useStaffUsers';
import { useUserImport } from './users/useUserImport';

/**
 * The staff Users page. The selected person is the `?user=` search param, so a link opens them
 * and the browser Back button closes the panel.
 *
 * @returns Problem tiles, the people list, the person panel and the import sheet.
 */
export function StaffUsersPage() {
  const data = useStaffUsers();
  const importer = useUserImport(data.reload);
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [roleId, setRoleId] = useState('all');
  const [bucket, setBucket] = useState<BucketId | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  // Candidate ids for the purge dialog; null when it is closed.
  const [purgeIds, setPurgeIds] = useState<string[] | null>(null);
  // Fixed at mount: the "new this week" window need not tick while the page is open.
  const [now] = useState(Date.now);

  const counts = useMemo(() => countBuckets(data.users, now), [data.users, now]);
  const people = useMemo(
    () => filterUsers(data.users, { search, bucket, roleId }, now),
    [data.users, search, bucket, roleId, now],
  );

  const selectedId = params.get('user');
  const selected = selectedId ? data.users.find((u) => u.discord_id === selectedId) : undefined;

  /** Opens a person (pushes history so Back returns to the list) or closes the panel. */
  const select = (discordId: string | null) =>
    setParams(discordId ? { user: discordId } : {}, { replace: false });

  return (
    <div className={staffSurface.page}>
      <StaffPageHeader
        sectionCode="Leadership"
        title="Users"
        description={
          data.loading
            ? 'Loading people…'
            : `${data.users.length.toLocaleString()} people signed in, matched against the clan roster and their site roles.`
        }
        icon={<Users className="h-5 w-5" aria-hidden />}
        actions={
          <>
            <StaffButton
              variant="secondary"
              className="min-h-[44px]"
              disabled={data.refreshing || data.loading}
              onClick={() => void data.reload()}
            >
              <RefreshCw
                className={`h-4 w-4 ${data.refreshing ? 'animate-spin' : ''}`}
                aria-hidden
              />
              Refresh
            </StaffButton>
            <StaffButton
              variant="primary"
              className="min-h-[44px]"
              disabled={!data.canManageUsers}
              onClick={() => setImportOpen(true)}
            >
              <Upload className="h-4 w-4" aria-hidden />
              Import
            </StaffButton>
          </>
        }
      />

      {data.error ? (
        <p
          role="alert"
          className="break-words border border-[#f07178] bg-[#f07178]/10 p-3 text-sm text-[#f07178]"
        >
          {data.error}
        </p>
      ) : null}
      {data.success ? (
        <p
          role="status"
          className="break-words border border-[#3dba7a] bg-[#3dba7a]/10 p-3 text-sm text-[#3dba7a]"
        >
          {data.success}
        </p>
      ) : null}

      <ProblemStrip counts={counts} active={bucket} onPick={setBucket} />

      {bucket === 'off_roster' && people.length > 0 ? (
        <StaffButton
          variant="danger"
          className="min-h-[44px] w-full sm:w-auto"
          disabled={!data.canManageUsers}
          onClick={() => setPurgeIds(people.map((p) => p.discord_id))}
        >
          <Trash2 className="h-4 w-4" aria-hidden />
          Purge {people.length.toLocaleString()} logins
        </StaffButton>
      ) : null}

      {data.loading ? (
        <p className={staffSurface.prose}>Loading people…</p>
      ) : (
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
          {/* On phones the panel replaces the list while someone is open; Back restores it. */}
          <div className={selected ? 'hidden lg:block' : ''}>
            <PeopleList
              people={people}
              roles={data.roles}
              now={now}
              search={search}
              roleId={roleId}
              selectedId={selected?.discord_id ?? null}
              onSearch={setSearch}
              onRole={setRoleId}
              onSelect={select}
            />
          </div>
          {selected ? (
            <PersonPanel
              person={selected}
              roles={data.roles}
              rosterEntry={data.roster ? (data.roster.get(selected.discord_id) ?? null) : undefined}
              canManage={data.canManageUsers}
              busy={data.busy}
              now={now}
              onBack={() => select(null)}
              onToggleRole={data.toggleRole}
              onBan={data.setBan}
              onSaveRsn={data.saveRsn}
              onSync={data.syncFromIronForged}
              onRemoveLogin={(discordId) => setPurgeIds([discordId])}
            />
          ) : (
            <p
              className={`hidden border border-dashed border-[#3a2a22] p-8 lg:block ${staffSurface.prose}`}
            >
              Pick someone to see their Discord account, roster entry and roles side by side.
            </p>
          )}
        </div>
      )}

      {purgeIds ? (
        <PurgeDialog
          discordIds={purgeIds}
          users={data.users}
          onClose={() => setPurgeIds(null)}
          onDone={(message) => {
            data.setSuccess(message);
            select(null);
            void data.reload();
          }}
        />
      ) : null}

      {importOpen ? (
        <ImportSheet
          importer={importer}
          canManage={data.canManageUsers}
          onClose={() => setImportOpen(false)}
        />
      ) : null}
    </div>
  );
}
