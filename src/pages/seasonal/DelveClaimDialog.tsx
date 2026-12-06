/**
 * Task panel for an open Delve tile (drawer on desktop, bottom sheet on phones): proof
 * upload, optional pet claim and staff override. Opened by DelveBoardPage.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ImageUp, X } from 'lucide-react';
import { StoneButton } from '@/components/if/Stone';
import {
  DelveApiError,
  staffOverrideCompleteDelveTile,
  delveIconUrl,
  submitDelveClaim,
  type DelveTile,
} from '@/lib/delve';

/**
 * Task panel for an open tile. Not a centred modal: on desktop a drawer on the right that leaves the board
 * usable (picking another open tile switches it), on phones a bottom sheet. Visible close button and
 * Escape. Calls `onDone` after a successful submit.
 */
export function DelveClaimDialog({
  tile,
  petAvailable = false,
  staffOverride = false,
  onClose,
  onDone,
}: {
  tile: DelveTile;
  /** The team hasn't used its pet in this tile's row yet. */
  petAvailable?: boolean;
  /** Staging: show the auto-complete button. */
  staffOverride?: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [usePet, setUsePet] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const task = tile.task;

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  if (!task) return null;

  function choose(next: File | null) {
    if (next && !/^image\/(png|jpeg|webp)$/.test(next.type)) {
      setError('Screenshots must be PNG, JPG or WebP.');
      return;
    }
    setError('');
    setFile(next);
    setPreview(next ? URL.createObjectURL(next) : null);
  }

  async function submit() {
    if (!file || !task) return;
    setBusy(true);
    setError('');
    try {
      await submitDelveClaim(task.id, file, note, petAvailable && usePet);
      onDone();
    } catch (e) {
      setError(e instanceof DelveApiError ? e.message : 'Could not submit. Try again.');
      setBusy(false);
    }
  }

  async function overrideComplete() {
    if (!task || !window.confirm(`Staff override: mark "${task.title}" complete for this team?`))
      return;
    setBusy(true);
    setError('');
    try {
      await staffOverrideCompleteDelveTile(task.id);
      onDone();
    } catch (e) {
      setError(e instanceof DelveApiError ? e.message : 'Staff override failed.');
      setBusy(false);
    }
  }

  const p = tile.progress;
  const needs =
    task.required_count > 1 ? `needs ${task.required_count} screenshots` : 'needs 1 screenshot';

  // Portalled to <body>: the page's enter animation uses a transform, which would otherwise make this
  // `position: fixed` panel stick to the page wrapper instead of the screen (the sheet ended up under the footer).
  return createPortal(
    <aside
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      className="if-theme if-panel fixed inset-x-0 bottom-0 z-50 flex max-h-[80dvh] flex-col sm:inset-x-auto sm:bottom-auto sm:right-4 sm:top-24 sm:max-h-[calc(100dvh-7rem)] sm:w-[420px]"
      style={{
        position: 'fixed',
        boxShadow:
          'inset 2px 2px 0 var(--if-stone-hi), inset -2px -2px 0 var(--if-stone-lo), 0 12px 32px rgba(0,0,0,0.6)',
      }}
    >
      <header className="flex items-start gap-3 border-b-2 border-black p-4">
        <div className="if-delve-tile shrink-0" style={{ width: 64 }}>
          {task.item_id != null ? (
            <img
              src={delveIconUrl(task.item_id)}
              alt=""
              width={40}
              height={40}
              style={{ width: 40, height: 40 }}
            />
          ) : null}
        </div>
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="if-title text-2xl leading-tight">
            {task.title}
          </h2>
          <p className="text-base" style={{ color: 'var(--if-text-muted)' }}>
            {`Row ${tile.row} · ${needs}`}
            {p && p.required > 1 ? ` · ${p.approved} approved, ${p.pending} waiting` : ''}
          </p>
        </div>
        <StoneButton
          ref={closeRef}
          aria-label="Close"
          onClick={onClose}
          className="w-11 shrink-0 !px-0"
        >
          <X className="h-5 w-5" />
        </StoneButton>
      </header>

      <div
        className="flex min-h-0 flex-col gap-4 overflow-y-auto p-4 text-base"
        style={{ fontFamily: 'var(--if-font-body)' }}
      >
        {task.description ? <p className="leading-relaxed">{task.description}</p> : null}
        {task.proof_hint ? (
          <section className="if-panel if-panel--chat px-3 py-2">
            <h3
              className="text-lg"
              style={{ fontFamily: 'var(--if-font-ui)', color: 'var(--if-osrs-orange)' }}
            >
              How to prove it
            </h3>
            <p className="mt-1">{task.proof_hint}</p>
          </section>
        ) : null}

        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            choose(e.dataTransfer.files?.[0] ?? null);
          }}
          className={`flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed p-3 text-center ${
            dragging
              ? 'border-[var(--if-osrs-yellow)] bg-[var(--if-void)]'
              : 'border-[var(--if-stone-hi)] bg-[var(--if-void)] hover:border-[var(--if-osrs-orange)]'
          }`}
        >
          <input
            type="file"
            aria-label="Screenshot"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(e) => choose(e.target.files?.[0] ?? null)}
          />
          {preview ? (
            <>
              <img
                src={preview}
                alt="Selected screenshot"
                className="max-h-40 max-w-full object-contain"
              />
              <span
                className="text-sm"
                style={{ color: 'var(--if-text-muted)' }}
              >{`${file?.name ?? ''} · tap to change`}</span>
            </>
          ) : (
            <>
              <ImageUp aria-hidden className="h-6 w-6" style={{ color: 'var(--if-osrs-orange)' }} />
              <span>Drop a screenshot here, or tap to choose</span>
              <span className="text-sm" style={{ color: 'var(--if-text-dim)' }}>
                PNG, JPG or WebP
              </span>
            </>
          )}
        </label>

        <label className="flex flex-col gap-1">
          <span
            className="text-lg"
            style={{ fontFamily: 'var(--if-font-ui)', color: 'var(--if-osrs-orange)' }}
          >
            Note (optional)
          </span>
          <textarea
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
            className="min-h-16 border-2 border-black bg-[var(--if-void)] p-2"
          />
        </label>

        {petAvailable ? (
          <label className="flex min-h-11 items-start gap-2">
            <input
              type="checkbox"
              className="mt-1 accent-[var(--if-smolder)]"
              checked={usePet}
              onChange={(e) => setUsePet(e.target.checked)}
            />
            <span>
              Use our pet for this row
              {usePet ? (
                <span className="mt-1 block text-sm" style={{ color: 'var(--if-text-muted)' }}>
                  Show the pet drop in the screenshot. Once approved it completes this tile, and
                  your team can't use a pet again in this row.
                </span>
              ) : null}
            </span>
          </label>
        ) : null}

        {error ? (
          <p role="alert" style={{ color: 'var(--if-quest-none)' }}>
            {error}
          </p>
        ) : null}
      </div>

      <footer className="flex flex-col gap-2 border-t-2 border-black p-4">
        <StoneButton variant="primary" className="w-full" disabled={!file || busy} onClick={submit}>
          {busy ? 'Submitting…' : 'Submit'}
        </StoneButton>
        {staffOverride && tile.state !== 'completed' ? (
          <StoneButton className="w-full" disabled={busy} onClick={overrideComplete}>
            Staff Override: Complete Tile
          </StoneButton>
        ) : null}
      </footer>
    </aside>,
    document.body,
  );
}
