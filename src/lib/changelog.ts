/** Strips the maintainer preamble from CHANGELOG.md for the public /changelog page. */
/** The release notes, minus the file's maintainer preamble (everything above the first `---`). */
export function releaseNotes(md: string): string {
  const cut = md.indexOf('\n---');
  return cut === -1 ? md : md.slice(md.indexOf('\n', cut + 1) + 1);
}
