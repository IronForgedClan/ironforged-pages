/** The Delve rows, top to bottom: fill meter, count and shuffle state. A row picker on phones. */
export function DelveRowLadder({
  rows,
  perRow,
  counts,
  fixedRows,
  selected,
  onSelect,
}: {
  /** Board size: number of rows, and tasks each row needs. */
  rows: number;
  perRow: number;
  /** Task count per row, indexed by row number. */
  counts: Record<number, number>;
  fixedRows: number[];
  selected: number;
  onSelect: (row: number) => void;
}) {
  return (
    <nav aria-label="Delve rows" className="staff-sheet min-w-0 p-2">
      <ol className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
        {Array.from({ length: rows }, (_, i) => i + 1).map((row) => {
          const n = counts[row] ?? 0;
          const full = n === perRow;
          const active = row === selected;
          return (
            <li key={row} className="shrink-0">
              <button
                type="button"
                aria-current={active ? 'true' : undefined}
                aria-label={`Row ${row}, ${n} of ${perRow} tasks${fixedRows.includes(row) ? ', fixed order' : ''}`}
                onClick={() => onSelect(row)}
                className={`flex min-h-11 w-full items-center gap-2 border-2 px-2 text-left text-sm ${
                  active
                    ? 'if-breathe border-[var(--if-osrs-yellow)] bg-[var(--if-button-hi)] text-[var(--if-osrs-white)]'
                    : 'border-transparent text-[var(--if-text)] hover:border-[var(--if-edge)]'
                }`}
              >
                <span className="staff-mono w-4 text-right">{row}</span>
                <span aria-hidden className="hidden h-3 flex-1 gap-px lg:flex">
                  {Array.from({ length: perRow }, (_, i) => (
                    <span
                      key={i}
                      className={`flex-1 ${i < n ? (full ? 'bg-[#3dba7a]' : 'bg-amber-400') : 'bg-black/40'}`}
                    />
                  ))}
                </span>
                <span
                  className={`staff-mono text-xs tabular-nums ${full ? 'text-[#3dba7a]' : 'text-[var(--if-text-muted)]'}`}
                >
                  {full ? `${perRow} ✓` : `${n}/${perRow}`}
                </span>
                {fixedRows.includes(row) ? (
                  <span className="staff-mono text-[10px] uppercase text-[var(--if-text-dim)]">
                    fixed
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
