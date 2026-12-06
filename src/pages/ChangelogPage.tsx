/**
 * /changelog: release notes built from CHANGELOG.md; staging hosts also show the pending
 * file. Public.
 */
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { StonePanel } from '@/components/if/Stone';
import { releaseNotes } from '@/lib/changelog';
import changelog from '../../CHANGELOG.md?raw';
import pending from '../../CHANGELOG.pending.md?raw';

/** Public changelog, built from CHANGELOG.md. Staging also shows what's waiting in the pending file. */
export function ChangelogPage({ showPending = false }: { showPending?: boolean }) {
  const md = (showPending ? `${pending.trim()}\n\n` : '') + releaseNotes(changelog);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-8">
      <StonePanel as="section" className="if-changelog p-5 sm:p-6">
        <h1 className="if-title text-3xl">Changelog</h1>
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{md}</ReactMarkdown>
      </StonePanel>
    </div>
  );
}
