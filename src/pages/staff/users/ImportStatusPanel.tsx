/** Progress bar and result counts for a Discord JSON import on the staff Users page. */
import { staffSurface } from '@/components/staff/staffTheme';
import type { ImportSummary } from './staffUsersData';

interface ImportStatusPanelProps {
  importingUsers: boolean;
  importProgress: number;
  importPhase: string;
  importUserTotal: number;
  importSummary: ImportSummary | null;
}

export function ImportStatusPanel({
  importingUsers,
  importProgress,
  importPhase,
  importUserTotal,
  importSummary,
}: ImportStatusPanelProps) {
  return (
    <div className="space-y-3 border border-[#5c4037] px-4 py-4 sm:px-5">
      <div className="flex items-start justify-between gap-2 staff-mono text-xs font-bold uppercase tracking-wider text-[#e8a060]">
        <span className="min-w-0 flex-1 break-words">{importPhase || 'Import status'}</span>
        <span className="shrink-0 tabular-nums">{Math.round(importProgress)}%</span>
      </div>
      <div className="h-2 overflow-hidden border border-[#5c4037] bg-[#0e0c0a]">
        <div
          className="h-full bg-[#e24f12] transition-all duration-300"
          style={{ width: `${Math.min(100, Math.max(0, importProgress))}%` }}
        />
      </div>
      <p className={staffSurface.prose}>
        {importUserTotal > 0
          ? `Target users: ${importUserTotal.toLocaleString()}`
          : 'Waiting for import file...'}
      </p>
      {importSummary && !importingUsers && (
        <div className="grid grid-cols-2 gap-x-6 gap-y-2 border-t border-[#3a2a22] pt-3 md:grid-cols-4">
          <div>
            <p className="staff-mono text-[11px] font-bold uppercase tracking-wide text-[#7d6c60]">
              Imported
            </p>
            <p className="text-lg font-bold text-[#3dba7a]">
              {importSummary.imported.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="staff-mono text-[11px] font-bold uppercase tracking-wide text-[#7d6c60]">
              Failed
            </p>
            <p className="text-lg font-bold text-[#f07178]">
              {importSummary.failed.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="staff-mono text-[11px] font-bold uppercase tracking-wide text-[#7d6c60]">
              Auto-banned
            </p>
            <p className="text-lg font-bold text-[#e8a060]">
              {importSummary.autoBanned.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="staff-mono text-[11px] font-bold uppercase tracking-wide text-[#7d6c60]">
              Auto-unbanned
            </p>
            <p className="text-lg font-bold text-[#59c2ff]">
              {importSummary.autoUnbanned.toLocaleString()}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
