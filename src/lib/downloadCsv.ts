/** Browser download of CSV text, with a UTF-8 BOM so Excel reads non-ASCII RSNs correctly. */

/**
 * Saves CSV text as a file download.
 *
 * @param filename - Suggested file name.
 * @param csv - CSV text without a BOM.
 */
export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
