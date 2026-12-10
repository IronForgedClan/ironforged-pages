/** Sheet that holds the Discord JSON import: pick a file, watch progress, read the result. */
import { Loader2, Upload, X } from 'lucide-react';
import { StaffButton } from '@/components/staff/StaffButton';
import { StaffSheet } from '@/components/staff/StaffSheet';
import { staffSurface } from '@/components/staff/staffTheme';
import { ImportStatusPanel } from './ImportStatusPanel';
import type { useUserImport } from './useUserImport';

interface ImportSheetProps {
  importer: ReturnType<typeof useUserImport>;
  canManage: boolean;
  onClose: () => void;
}

/**
 * Modal sheet around the import flow; the file input lives here so the header stays plain.
 *
 * @param props - The import state from {@link useUserImport}, the permission flag and close handler.
 * @returns The sheet.
 */
export function ImportSheet({ importer, canManage, onClose }: ImportSheetProps) {
  const { inputRef, importing, progress, phase, total, summary, error, handleFile } = importer;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Import from Discord"
      onClick={() => !importing && onClose()}
      onKeyDown={(event) => event.key === 'Escape' && !importing && onClose()}
    >
      <div
        className="max-h-[100dvh] w-full max-w-xl overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <StaffSheet
          title="Import from Discord"
          description="Upload a Discord member export (JSON). Names, RSNs and roles are synced in batches."
          actions={
            <StaffButton
              variant="ghost"
              className="h-11 w-11 px-0"
              aria-label="Close"
              disabled={importing}
              onClick={onClose}
            >
              <X className="h-4 w-4" aria-hidden />
            </StaffButton>
          }
        >
          <div className="space-y-4">
            <input
              ref={inputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleFile}
            />
            <StaffButton
              variant="primary"
              className="min-h-[44px] w-full sm:w-auto"
              disabled={!canManage || importing}
              onClick={() => inputRef.current?.click()}
            >
              {importing ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Upload className="h-4 w-4" aria-hidden />
              )}
              Choose JSON file
            </StaffButton>
            {error ? (
              <p
                role="alert"
                className="break-words border border-[#f07178] bg-[#f07178]/10 p-3 text-sm text-[#f07178]"
              >
                {error}
              </p>
            ) : null}
            {importing || progress > 0 ? (
              <ImportStatusPanel
                importingUsers={importing}
                importProgress={progress}
                importPhase={phase}
                importUserTotal={total}
                importSummary={summary}
              />
            ) : (
              <p className={staffSurface.prose}>No file chosen yet.</p>
            )}
          </div>
        </StaffSheet>
      </div>
    </div>
  );
}
