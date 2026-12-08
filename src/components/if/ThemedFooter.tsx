/** Site footer, rendered by App.tsx under every public page. */
import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';

// Staging-only; the flag is a build-time constant so main builds drop the chunk.
const PreviewStatus = __PREVIEW_PANEL__
  ? lazy(() => import('@/components/dev/PreviewPanel').then((m) => ({ default: m.PreviewStatus })))
  : null;
const StagingSignOut = __PREVIEW_PANEL__
  ? lazy(() => import('@/components/dev/PreviewPanel').then((m) => ({ default: m.StagingSignOut })))
  : null;
const PreviewLink = __PREVIEW_PANEL__
  ? lazy(() => import('@/components/dev/PreviewPanel').then((m) => ({ default: m.PreviewLink })))
  : null;

/**
 * The site footer: a quiet strip under the page, not a stone panel, so it doesn't compete with the
 * content. Copyright, the build version, and the site and outbound links.
 */
export function ThemedFooter() {
  return (
    <footer className="if-foot if-foot--site">
      <span className="if-foot__left whitespace-nowrap">
        <img src="/brand/mark.webp" alt="" width={14} height={14} />© 2026 Iron Forged
        <span>v{__APP_VERSION__}</span>
        {StagingSignOut && (
          <Suspense fallback={null}>
            <StagingSignOut />
          </Suspense>
        )}
        {PreviewStatus && (
          <Suspense fallback={null}>
            <PreviewStatus />
          </Suspense>
        )}
      </span>
      <nav aria-label="Footer" className="if-foot__right">
        <Link className="if-link" to="/about">
          About
        </Link>
        <Link className="if-link" to="/changelog">
          Changelog
        </Link>
        <a
          className="if-link"
          href="https://discord.gg/ironforged"
          target="_blank"
          rel="noopener noreferrer"
        >
          Discord
        </a>
        <a
          className="if-link"
          href="https://wiseoldman.net/groups/4446"
          target="_blank"
          rel="noopener noreferrer"
        >
          WOM
        </a>
        {PreviewLink && (
          <Suspense fallback={null}>
            <PreviewLink />
          </Suspense>
        )}
      </nav>
    </footer>
  );
}
