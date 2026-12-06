/** Error boundary around App.tsx's lazy route tree: reloads once on a stale chunk, otherwise shows a recovery card. */
import { Component, ErrorInfo, ReactNode } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { isChunkLoadError, reloadForFreshChunks } from '@/lib/chunkReload';

interface ChunkErrorBoundaryProps {
  children: ReactNode;
}

interface ChunkErrorBoundaryState {
  /** True once an error has been caught (any error, chunk-related or not). */
  hasError: boolean;
  /** True when the caught error is a stale-chunk/dynamic-import failure being auto-recovered. */
  recovering: boolean;
}

/**
 * Error boundary around the lazily-loaded route tree.
 *
 * `Suspense` only handles the pending state of a dynamic import — it does NOT catch an import
 * that *rejects*. After a deploy, a stale chunk hash 404s (served as HTML by the SPA fallback),
 * the import rejects, and without a boundary the throw propagates to the root and unmounts the
 * whole app — a blank white page. This boundary catches that: for a chunk-load error it triggers
 * a one-time reload to fetch fresh assets; for any other error it shows a recoverable card
 * instead of a blank screen.
 */
export class ChunkErrorBoundary extends Component<
  ChunkErrorBoundaryProps,
  ChunkErrorBoundaryState
> {
  constructor(props: ChunkErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, recovering: false };
  }

  /**
   * Maps a thrown error into boundary state. A chunk-load error flips into the recovering state
   * so the UI shows an "updating" message while the reload is kicked off in componentDidCatch.
   *
   * @param error - The thrown value from the child render/import.
   * @returns The next boundary state.
   */
  static getDerivedStateFromError(error: unknown): ChunkErrorBoundaryState {
    return { hasError: true, recovering: isChunkLoadError(error) };
  }

  /**
   * Side-effecting handler: for a stale-chunk error, reload once to pull the current build.
   * Other errors are logged and left on the fallback card for the user to retry manually.
   *
   * @param error - The thrown value.
   * @param info - React component stack for the error.
   * @returns Nothing.
   */
  componentDidCatch(error: unknown, info: ErrorInfo): void {
    if (isChunkLoadError(error)) {
      // A new version likely shipped while this tab was open. Reload to fetch fresh chunks.
      // reloadForFreshChunks() is cooldown-guarded to prevent an infinite reload loop; when it
      // suppresses the reload, drop the "updating" spinner (which would otherwise hang forever
      // with no reload coming) and surface the manual recovery card instead.
      const reloadTriggered = reloadForFreshChunks();
      if (!reloadTriggered) {
        this.setState({ recovering: false });
      }
      return;
    }
    // Non-chunk error — keep it visible in the console for real debugging.
    // eslint-disable-next-line no-console
    console.error('Unhandled render error:', error, info?.componentStack);
  }

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    if (this.state.recovering) {
      return (
        <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
          <p className="text-sm text-stone-300">Updating to the latest version&hellip;</p>
        </div>
      );
    }

    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
        <div className="rounded-xl border border-[#5c4037] bg-[#171717]/80 px-6 py-5">
          <h2 className="text-base font-semibold text-stone-100">Something went wrong</h2>
          <p className="mt-1.5 text-sm text-stone-400">
            This page hit an unexpected error. Reloading usually fixes it.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 inline-flex items-center gap-2 rounded-md border border-[#ffb59e]/40 bg-amber-500/20 px-3 py-1.5 text-sm text-amber-200 transition-colors hover:bg-amber-500/30"
          >
            <RefreshCw className="h-4 w-4" />
            Reload
          </button>
        </div>
      </div>
    );
  }
}
