/**
 * Seasonal console, Board section: the row ladder on the left, the selected row's tasks edited in place on the right,
 * and a toolbar for Generate and Import. Event and board state live in the console header.
 * Route /staff/seasonal/delve; admiral+ or the seasonal team (staff.seasonal.config).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { StaffButton } from '@/components/staff/StaffButton';
import { staffSurface } from '@/components/staff/staffTheme';
import { useConsoleRefresh } from '@/pages/seasonal/console/SeasonalConsoleContext';
import {
  type DelveTask,
  deleteDelveTask,
  fetchDelveTasks,
  generateDelveBoards,
  isStarted,
  reorderDelveRow,
  resetDelveEvent,
  saveDelveTask,
  setDelveRowShuffle,
  allowsAutoApprove,
  delvePartOptions,
  parseDelveParts,
} from '@/lib/delve';
import { DelveRowLadder } from './delve/DelveRowLadder';
import { DelveRowTable } from './delve/DelveRowTable';
import { DelveImportDialog } from './delve/DelveImportDialog';

const LOCKED = 'Locked: the event has started';
const msg = (e: unknown) => (e instanceof Error ? e.message : 'Request failed');

export default function StaffDelveSetupPage() {
  const refreshConsole = useConsoleRefresh();
  const [params, setParams] = useSearchParams();
  const selectedParam = Math.max(1, Number(params.get('row')) || 1);
  const [tasks, setTasks] = useState<DelveTask[]>([]);
  const [fixedRows, setFixedRows] = useState<number[]>([]);
  const [locked, setLocked] = useState(false);
  const [debug, setDebug] = useState(false);
  const [size, setSize] = useState({ rows: 9, cols: 15 });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [importRow, setImportRow] = useState<number | 'all' | null>(null);

  const load = useCallback(async () => {
    try {
      const t = await fetchDelveTasks();
      setTasks(t.tasks);
      setFixedRows(t.fixed_rows ?? []);
      setLocked(t.locked ?? isStarted(t.starts_at));
      setDebug(t.debug === true);
      setSize({ rows: t.rows ?? 9, cols: t.cols ?? 15 });
    } catch (e) {
      setError(msg(e));
    }
  }, []);
  useEffect(() => void load(), [load]);

  const counts = useMemo(() => {
    const c: Record<number, number> = {};
    for (const t of tasks) c[t.row_index] = (c[t.row_index] ?? 0) + 1;
    return c;
  }, [tasks]);
  const selected = Math.min(size.rows, selectedParam);
  const rowTasks = tasks.filter((t) => t.row_index === selected);
  const ready = Array.from({ length: size.rows }, (_, i) => i + 1).every(
    (r) => counts[r] === size.cols,
  );

  /** Runs one change with shared busy/error handling, then reloads so two editors never drift apart. */
  async function run(fn: () => Promise<unknown>, done?: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await fn();
      if (done) setNotice(done);
    } catch (e) {
      setError(msg(e));
    } finally {
      await load();
      setBusy(false);
      refreshConsole();
    }
  }

  async function saveField(
    task: DelveTask,
    field:
      | 'title'
      | 'required_count'
      | 'proof_hint'
      | 'description'
      | 'item_id'
      | 'auto_approve'
      | 'parts',
    value: string,
  ) {
    const fail = (text: string) => setErrors((m) => ({ ...m, [task.id]: text }));
    if (field === 'title' && !value) return fail('Title is required.');
    const parts = field === 'parts' ? parseDelveParts(value) : (task.parts ?? null);
    if (parts?.some((p) => p.count < 1 || p.count > 50))
      return fail('Each piece needs a count from 1 to 50.');
    // With alternatives every one must fit; the tile needs the shortest.
    const totals = parts?.length
      ? delvePartOptions(parts).map((o) => o.reduce((n, p) => n + p.count, 0))
      : [];
    if (totals.some((n) => n > 50)) return fail('Pieces add up to more than 50.');
    const need = totals.length
      ? Math.min(...totals)
      : field === 'required_count'
        ? value
          ? Number(value)
          : 1
        : task.required_count;
    if (!Number.isInteger(need) || need < 1 || need > 50)
      return fail('Needs must be a whole number from 1 to 50.');
    const parsed =
      field === 'auto_approve'
        ? value === '1'
        : field === 'required_count'
          ? need
          : field === 'item_id'
            ? value
              ? Number(value)
              : null
            : value || null;
    const next =
      field === 'parts'
        ? { ...task, parts: parts?.length ? parts : null, required_count: need }
        : { ...task, [field]: parsed };
    // Show the change at once, so a second edit on this task builds on it instead of the old values.
    setTasks((ts) => ts.map((t) => (t.id === task.id ? next : t)));
    try {
      await saveDelveTask({
        id: task.id,
        row_index: next.row_index,
        title: next.title,
        description: next.description,
        proof_hint: next.proof_hint,
        required_count: next.required_count,
        item_id: next.item_id ?? null,
        auto_approve: allowsAutoApprove(next),
        parts: next.parts ?? null,
      });
      setErrors((m) => {
        const rest = { ...m };
        delete rest[task.id];
        return rest;
      });
    } catch (e) {
      fail(msg(e));
      await load();
    }
  }

  return (
    <div className={staffSurface.page}>
      {/* Event and board state are in the console header; this toolbar only holds the board actions. */}
      <div className="flex flex-wrap items-center gap-2">
        <StaffButton
          variant="primary"
          disabled={!ready || busy}
          title={
            ready ? undefined : 'Every row needs exactly as many tasks as the board has columns'
          }
          onClick={() =>
            void run(async () => {
              const r = await generateDelveBoards();
              setNotice(
                r.generated.length
                  ? `Generated boards for ${r.generated.length} team(s).`
                  : 'Every team already has a board.',
              );
            })
          }
        >
          {locked ? 'Fill missing boards' : 'Generate boards'}
        </StaffButton>
        <StaffButton
          disabled={busy || locked}
          title={locked ? LOCKED : undefined}
          onClick={() => setImportRow('all')}
        >
          Import CSV
        </StaffButton>
        {debug ? (
          <StaffButton
            disabled={busy}
            title="Staging only: deletes every board, every tile claim, and tasks in rows past the board size"
            onClick={() => {
              if (
                !window.confirm(
                  'Clear every team board, every tile claim, and tasks in rows past the board? This cannot be undone.',
                )
              )
                return;
              void run(async () => {
                const r = await resetDelveEvent();
                setNotice(
                  `Cleared ${r.boards} board(s), ${r.claims} claim(s) and ${r.tasks} out-of-range task(s).`,
                );
              });
            }}
          >
            Debug: Clear board history
          </StaffButton>
        ) : null}
        {locked ? (
          <p role="status" className="text-sm text-amber-400">
            {`${LOCKED}. Text, counts and icons can still be edited.`}
          </p>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="border border-[#f07178] px-3 py-2 text-sm text-[#f07178]">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="border border-[#3dba7a] px-3 py-2 text-sm text-[#3dba7a]">
          {notice}
        </p>
      ) : null}

      <div className="grid min-w-0 gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <DelveRowLadder
          rows={size.rows}
          perRow={size.cols}
          counts={counts}
          fixedRows={fixedRows}
          selected={selected}
          onSelect={(row) =>
            setParams((p) => {
              p.set('row', String(row));
              return p;
            })
          }
        />
        <DelveRowTable
          key={selected}
          row={selected}
          perRow={size.cols}
          tasks={rowTasks}
          shuffleOn={!fixedRows.includes(selected)}
          locked={locked}
          busy={busy}
          errors={errors}
          onSave={(t, f, v) => void saveField(t, f, v)}
          onAdd={(title) => void run(() => saveDelveTask({ row_index: selected, title }))}
          onDelete={(id) => void run(() => deleteDelveTask(id))}
          onReorder={(ids) => void run(() => reorderDelveRow(selected, ids))}
          onShuffle={(on) =>
            void run(
              () => setDelveRowShuffle(selected, on),
              `Row ${selected} ${on ? 'shuffles per team' : 'keeps this order for every team'} from the next Generate boards.`,
            )
          }
          onPaste={() => setImportRow(selected)}
        />
      </div>

      {importRow !== null ? (
        <DelveImportDialog
          row={importRow === 'all' ? undefined : importRow}
          maxRow={size.rows}
          onClose={() => setImportRow(null)}
          onDone={(n) => {
            setImportRow(null);
            setNotice(`Saved ${n} task(s).`);
            void load();
          }}
        />
      ) : null}
    </div>
  );
}
