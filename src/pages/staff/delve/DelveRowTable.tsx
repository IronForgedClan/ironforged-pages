/** One Delve row's tasks as an in-place-editable table, with order, delete and the row's shuffle switch. */
import { useRef, useState, type KeyboardEvent } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { StaffButton } from '@/components/staff/StaffButton';
import { staffSurface } from '@/components/staff/staffTheme';
import { allowsAutoApprove, formatDelveParts, type DelveTask } from '@/lib/delve';
import { DelveItemPicker } from './DelveItemPicker';

const LOCKED = 'Locked: the event has started';
type Field =
  | 'title'
  | 'required_count'
  | 'proof_hint'
  | 'description'
  | 'item_id'
  | 'auto_approve'
  | 'parts';

/** Click to edit; Enter or blur saves, Escape restores. Saving an unchanged value sends nothing. */
function Cell({
  value,
  label,
  numeric = false,
  placeholder = '—',
  onCommit,
}: {
  value: string;
  label: string;
  numeric?: boolean;
  /** Shown while empty. */
  placeholder?: string;
  onCommit: (next: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  // Removing a focused input fires blur in Chromium; this stops Escape saving or Enter saving twice.
  const settled = useRef(false);
  const commit = () => {
    if (settled.current) return;
    settled.current = true;
    if (draft !== null && draft.trim() !== value) onCommit(draft.trim());
    setDraft(null);
  };
  if (draft === null) {
    return (
      <button
        type="button"
        aria-label={`Edit ${label}`}
        onClick={() => {
          settled.current = false;
          setDraft(value);
        }}
        className={`min-h-11 w-full truncate px-2 text-left text-sm hover:bg-[var(--if-button)] ${staffSurface.focusRing} ${
          value ? 'text-[var(--if-text)]' : 'text-[var(--if-text-dim)]'
        }`}
        title={value || undefined}
      >
        {value || placeholder}
      </button>
    );
  }
  const keys = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') commit();
    if (e.key === 'Escape') {
      settled.current = true;
      setDraft(null);
    }
  };
  return (
    <input
      autoFocus
      aria-label={label}
      inputMode={numeric ? 'numeric' : undefined}
      className={`${staffSurface.input} min-h-11`}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={keys}
      onBlur={commit}
    />
  );
}

export function DelveRowTable({
  row,
  perRow,
  tasks,
  shuffleOn,
  locked,
  busy,
  errors,
  onSave,
  onAdd,
  onDelete,
  onReorder,
  onShuffle,
  onPaste,
}: {
  row: number;
  /** Tasks each row needs (the board's column count). */
  perRow: number;
  /** This row's tasks, in their saved order. */
  tasks: DelveTask[];
  shuffleOn: boolean;
  locked: boolean;
  busy: boolean;
  /** Last save error per task id. */
  errors: Record<string, string>;
  onSave: (task: DelveTask, field: Field, value: string) => void;
  onAdd: (title: string) => void;
  onDelete: (id: string) => void;
  onReorder: (ids: string[]) => void;
  onShuffle: (on: boolean) => void;
  onPaste: () => void;
}) {
  const [confirm, setConfirm] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const cancelAdd = useRef(false);
  const full = tasks.length >= perRow;
  const swap = (i: number, j: number) => {
    const ids = tasks.map((t) => t.id);
    [ids[i], ids[j]] = [ids[j], ids[i]];
    onReorder(ids);
  };
  const orderTitle = locked
    ? LOCKED
    : shuffleOn
      ? 'Order only matters when shuffle is off'
      : undefined;

  return (
    <section className="staff-sheet min-w-0" aria-labelledby={`row-${row}-title`}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--if-edge)] p-3">
        <h2 id={`row-${row}-title`} className={`${staffSurface.title} text-xl`}>
          {`Row ${row}`}
          <span className={`${staffSurface.mono} ml-2`}>{`${tasks.length}/${perRow}`}</span>
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex min-h-11 items-center gap-2 text-sm text-[var(--if-text)]">
            <input
              type="checkbox"
              aria-label={`Shuffle row ${row}`}
              checked={shuffleOn}
              disabled={busy}
              onChange={(e) => onShuffle(e.target.checked)}
            />
            Shuffle per team
          </label>
          <StaffButton
            disabled={busy || locked || full || adding !== null}
            title={locked ? LOCKED : full ? 'Row is full' : undefined}
            onClick={() => setAdding('')}
          >
            + Add task
          </StaffButton>
          <StaffButton
            disabled={busy || locked}
            title={locked ? LOCKED : undefined}
            onClick={onPaste}
          >
            Paste / Import
          </StaffButton>
        </div>
      </header>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[700px] table-fixed text-sm">
          <colgroup>
            <col className="w-24" />
            <col className="w-14" />
            <col />
            <col className="w-20" />
            <col className="w-[22%]" />
            <col className="w-[22%]" />
            <col className="w-28" />
          </colgroup>
          <thead className={staffSurface.mono}>
            <tr className="text-left">
              <th className="px-2 py-2 font-normal">Order</th>
              <th className="px-1 font-normal">Icon</th>
              <th className="px-2 font-normal">Title</th>
              <th className="px-2 font-normal">Needs</th>
              <th className="px-2 font-normal">Proof hint</th>
              <th className="px-2 font-normal">Description</th>
              <th className="px-2 font-normal" title="Claude may approve claims for this tile">
                Auto
              </th>
              <th className="px-2 font-normal" aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {tasks.map((t, i) => (
              <tr key={t.id} className="border-t border-[var(--if-edge)] align-top">
                <td className="whitespace-nowrap px-1">
                  <button
                    type="button"
                    aria-label={`Move ${t.title} up`}
                    disabled={busy || locked || shuffleOn || i === 0}
                    title={orderTitle}
                    onClick={() => swap(i, i - 1)}
                    className="inline-flex h-11 w-11 items-center justify-center disabled:opacity-30"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${t.title} down`}
                    disabled={busy || locked || shuffleOn || i === tasks.length - 1}
                    title={orderTitle}
                    onClick={() => swap(i, i + 1)}
                    className="inline-flex h-11 w-11 items-center justify-center disabled:opacity-30"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                </td>
                <td className="px-1">
                  <DelveItemPicker
                    itemId={t.item_id}
                    label={t.title}
                    disabled={busy}
                    onPick={(id) => onSave(t, 'item_id', id == null ? '' : String(id))}
                  />
                </td>
                <td>
                  <Cell
                    value={t.title}
                    label={`title of ${t.title}`}
                    onCommit={(v) => onSave(t, 'title', v)}
                  />
                  {/* "One of each" tiles: the pieces players pick from, so a piece can't be sent twice. `|` adds an alternative. */}
                  <Cell
                    value={formatDelveParts(t.parts)}
                    label={`pieces of ${t.title}`}
                    placeholder="+ pieces (a + 2x b | 25x c)"
                    onCommit={(v) => onSave(t, 'parts', v)}
                  />
                  {errors[t.id] ? (
                    <p role="alert" className="px-2 pb-1 text-xs text-[#f07178]">
                      {errors[t.id]}
                    </p>
                  ) : null}
                </td>
                <td>
                  {t.parts?.length ? (
                    <span
                      title="Set by its pieces"
                      className="flex min-h-11 items-center px-2 text-sm text-[var(--if-text-muted)]"
                    >
                      {t.required_count}
                    </span>
                  ) : (
                    <Cell
                      value={String(t.required_count ?? 1)}
                      label={`screenshots needed for ${t.title}`}
                      numeric
                      onCommit={(v) => onSave(t, 'required_count', v)}
                    />
                  )}
                </td>
                <td>
                  <Cell
                    value={t.proof_hint ?? ''}
                    label={`proof hint for ${t.title}`}
                    onCommit={(v) => onSave(t, 'proof_hint', v)}
                  />
                </td>
                <td>
                  <Cell
                    value={t.description ?? ''}
                    label={`description of ${t.title}`}
                    onCommit={(v) => onSave(t, 'description', v)}
                  />
                </td>
                <td className="px-1 text-center">
                  {/* Not locked by the start: staff switch off tiles Claude can't judge mid-event. */}
                  <label className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center">
                    <input
                      type="checkbox"
                      aria-label={`Auto-approve ${t.title}`}
                      className="h-4 w-4 accent-[#e8a060]"
                      checked={allowsAutoApprove(t)}
                      disabled={busy}
                      onChange={(e) => onSave(t, 'auto_approve', e.target.checked ? '1' : '0')}
                    />
                  </label>
                </td>
                <td className="whitespace-nowrap px-1">
                  <StaffButton
                    size="sm"
                    variant="danger"
                    className="min-h-11"
                    disabled={busy || locked}
                    title={locked ? LOCKED : undefined}
                    aria-label={
                      confirm === t.id ? `Confirm delete ${t.title}` : `Delete ${t.title}`
                    }
                    onClick={() => (confirm === t.id ? onDelete(t.id) : setConfirm(t.id))}
                    onBlur={() => setConfirm((c) => (c === t.id ? null : c))}
                  >
                    {confirm === t.id ? 'Sure?' : 'Delete'}
                  </StaffButton>
                </td>
              </tr>
            ))}
            {adding !== null ? (
              <tr className="border-t border-[var(--if-edge)]">
                <td />
                <td colSpan={4} className="p-1">
                  <input
                    autoFocus
                    aria-label="New task title"
                    placeholder="Title, then Enter (Escape to cancel)"
                    className={`${staffSurface.input} min-h-11`}
                    value={adding}
                    onChange={(e) => setAdding(e.target.value)}
                    onKeyDown={(e) => {
                      // Enter just leaves the box; the save happens once, in onBlur.
                      if (e.key === 'Enter') e.currentTarget.blur();
                      if (e.key === 'Escape') {
                        cancelAdd.current = true;
                        setAdding(null);
                      }
                    }}
                    onBlur={() => {
                      // Saved once a title is filled in; an empty line or Escape just closes.
                      if (!cancelAdd.current && adding.trim() && !busy) onAdd(adding.trim());
                      cancelAdd.current = false;
                      setAdding(null);
                    }}
                  />
                </td>
                <td />
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      {!tasks.length && adding === null ? (
        <p className={`${staffSurface.prose} p-4`}>
          No tasks yet. Add them one by one, or paste a block from a sheet.
        </p>
      ) : null}
    </section>
  );
}
