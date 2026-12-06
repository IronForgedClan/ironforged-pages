/** Paste or import Delve tasks: from a row (lines go into that row) or for all rows (lines start with the row). */
import { useMemo, useState } from 'react';
import { StaffButton } from '@/components/staff/StaffButton';
import { staffSurface } from '@/components/staff/staffTheme';
import { bulkSaveDelveTasks, DELVE_TASK_CSV_TEMPLATE, parseDelveTaskCsv } from '@/lib/delve';

export function DelveImportDialog({
  row,
  maxRow,
  onClose,
  onDone,
}: {
  /** Set when opened from a row: lines have no row column and all land there. */
  row?: number;
  /** The board's row count, for validating the row column in all-rows mode. */
  maxRow: number;
  onClose: () => void;
  onDone: (count: number) => void;
}) {
  const [text, setText] = useState('');
  const [replace, setReplace] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const parsed = useMemo(
    () => parseDelveTaskCsv(text, row ? { row } : { maxRow }),
    [text, row, maxRow],
  );
  const columns = row
    ? 'title, description, proof hint, count, item id'
    : 'row, title, description, proof hint, count, item id';

  async function send() {
    setBusy(true);
    setError('');
    try {
      const r = await bulkSaveDelveTasks(parsed.tasks, !row && replace);
      onDone(r.tasks.length);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed');
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delve-import-title"
      onClick={() => !text.trim() && onClose()}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <div
        className="staff-sheet flex max-h-[100dvh] w-full max-w-3xl flex-col gap-3 overflow-y-auto p-4 sm:max-h-[90dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="delve-import-title" className={`${staffSurface.title} text-xl`}>
          {row ? `Paste tasks into row ${row}` : 'Import tasks for all rows'}
        </h2>
        <p className={staffSurface.prose}>
          One task per line: <code>{columns}</code>. Copy cells straight from a sheet
          (tab-separated) or paste CSV. Only the title is required; count is screenshots needed
          (default 1). Nothing is saved if any line is bad or a row would go past the board width.
        </p>
        {!row ? (
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="file"
              accept=".csv,text/csv,text/plain"
              aria-label="CSV file"
              className="block min-w-0 max-w-full text-sm text-[var(--if-text)]"
              onChange={(e) => void e.target.files?.[0]?.text().then(setText)}
            />
            <a
              href={`data:text/csv;charset=utf-8,${encodeURIComponent(DELVE_TASK_CSV_TEMPLATE)}`}
              download="delve-tasks-template.csv"
              className="inline-flex min-h-11 items-center text-sm text-[var(--if-osrs-orange)] underline"
            >
              Download CSV template
            </a>
          </div>
        ) : null}
        <textarea
          autoFocus
          aria-label="Tasks to import"
          rows={8}
          className={`${staffSurface.input} font-mono`}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        {parsed.tasks.length ? (
          <div className="max-h-56 overflow-auto border border-[var(--if-edge)]">
            <table className="w-full text-left text-xs">
              <thead className={staffSurface.mono}>
                <tr>
                  <th className="px-2 py-1 font-normal">Row</th>
                  <th className="px-2 font-normal">Title</th>
                  <th className="px-2 font-normal">Needs</th>
                  <th className="px-2 font-normal">Proof hint</th>
                  <th className="px-2 font-normal">Item</th>
                </tr>
              </thead>
              <tbody>
                {parsed.tasks.map((t, i) => (
                  <tr key={i} className="border-t border-[var(--if-edge)] text-[var(--if-text)]">
                    <td className="px-2 py-1">{t.row_index}</td>
                    <td className="px-2">{t.title}</td>
                    <td className="px-2">{t.required_count ?? 1}</td>
                    <td className="px-2">{t.proof_hint ?? ''}</td>
                    <td className="px-2">{t.item_id ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {parsed.errors.length ? (
          <ul role="alert" className="text-sm text-[#f07178]">
            {parsed.errors.slice(0, 5).map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-[#f07178]">
            {error}
          </p>
        ) : null}
        {!row ? (
          <label className="flex items-center gap-2 text-sm text-[var(--if-text)]">
            <input
              type="checkbox"
              checked={replace}
              onChange={(e) => setReplace(e.target.checked)}
            />
            Replace all existing tasks (also clears generated boards)
          </label>
        ) : null}
        <div className="flex flex-wrap justify-end gap-2">
          <StaffButton onClick={onClose}>Cancel</StaffButton>
          <StaffButton
            variant="primary"
            disabled={busy || !parsed.tasks.length || parsed.errors.length > 0}
            onClick={() => void send()}
          >
            {parsed.tasks.length === 1 ? 'Save 1 task' : `Save ${parsed.tasks.length} tasks`}
          </StaffButton>
        </div>
      </div>
    </div>
  );
}
