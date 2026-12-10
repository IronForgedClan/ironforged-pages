/** Discord JSON import for the staff Users page: reads the file and syncs it in batches. */
import { useRef, useState } from 'react';
import { API_URLS } from '@/lib/api-config';
import { jsonAuthHeaders } from '@/lib/apiClient';
import { normalizeImportedUsers, type ImportSummary } from './staffUsersData';

const BATCH_SIZE = 250;

/**
 * Import state and the file-input handler.
 *
 * @param onImported - Called after a successful import so the list reloads.
 * @returns Progress state, the result, a ref for the file input and its change handler.
 */
export function useUserImport(onImported: () => Promise<void>) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState('');
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  /** Reads the chosen file, normalizes it and posts it batch by batch. */
  async function handleFile(event: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setProgress(5);
    setPhase('Reading import file...');
    setTotal(0);
    setSummary(null);
    setError(null);
    try {
      const rawText = await file.text();
      setProgress(18);
      setPhase('Parsing users and role mappings...');
      const imported = normalizeImportedUsers(JSON.parse(rawText));
      if (imported.length === 0) throw new Error('No valid users found in this JSON import.');

      setTotal(imported.length);
      setProgress(35);
      const batches = Math.ceil(imported.length / BATCH_SIZE);
      const sum: ImportSummary = { imported: 0, failed: 0, autoBanned: 0, autoUnbanned: 0 };
      for (let index = 0; index < batches; index += 1) {
        const batch = imported.slice(index * BATCH_SIZE, (index + 1) * BATCH_SIZE);
        setPhase(`Syncing batch ${index + 1}/${batches} (${batch.length} users)...`);
        const response = await fetch(`${API_URLS.AUTH}/auth/admin/users/import-discord-bulk`, {
          method: 'POST',
          credentials: 'include',
          headers: jsonAuthHeaders(),
          body: JSON.stringify({
            users: batch,
            // `member` is the single access role every imported person gets.
            options: { autoUnbanOnSlagRemoval: true, enforceMemberRole: true },
          }),
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(
            String(payload?.error || `Bulk import failed on batch ${index + 1}/${batches}`),
          );
        }
        sum.imported += Number(payload?.imported || 0);
        sum.failed += Number(payload?.failed || 0);
        sum.autoBanned += Number(payload?.autoBanned || 0);
        sum.autoUnbanned += Number(payload?.autoUnbanned || 0);
        setProgress(Math.min(92, 35 + Math.round(((index + 1) / batches) * 57)));
      }
      setSummary(sum);
      setPhase('Finalizing local data...');
      setProgress(96);
      await onImported();
      setProgress(100);
      setPhase('Import complete');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Failed importing users.');
      setPhase('Import failed');
    } finally {
      setImporting(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return { inputRef, importing, progress, phase, total, summary, error, handleFile };
}
