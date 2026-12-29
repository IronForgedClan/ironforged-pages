/**
 * Task panel for a Delve tile (centred modal on desktop, bottom sheet on phones): row points, state and
 * progress, the tile's submissions, and on an open tile the claim form: proof upload (pick, drop or paste),
 * optional pet claim, and submitting for a teammate. Waiting and finished tiles open read-only. Opened by
 * DelveBoardPage.
 */
import { Fragment, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ImageUp, X } from 'lucide-react';
import { StoneButton } from '@/components/if/Stone';
import { useAuth } from '@/contexts/AuthContext';
import { normalizeRsnKey } from '@/lib/seasonalEventUtils';
import {
  DelveApiError,
  delveIconUrl,
  delvePartStatus,
  delveRowPointsLabel,
  submitDelveClaim,
  type DelveSubmission,
  type DelveTile,
} from '@/lib/delve';
import { DelveRejections, DelveSubmissions } from './DelveSubmissions';

const STATE = {
  locked: { label: 'Locked', color: 'var(--if-text-dim)' },
  open: { label: 'Open', color: 'var(--if-osrs-orange)' },
  pending: { label: 'Waiting on review', color: 'var(--if-osrs-cyan)' },
  completed: { label: 'Complete', color: 'var(--if-quest-done)' },
} as const;

/** A small boxed label in the panel header. */
function Chip({ children, color }: { children: React.ReactNode; color?: string }) {
  return (
    <span
      className="inline-flex items-center border border-black px-2 py-0.5 text-sm"
      style={{ background: 'var(--if-void)', color: color ?? 'var(--if-text-muted)' }}
    >
      {children}
    </span>
  );
}

/** One box per screenshot the tile needs: approved filled green, waiting outlined cyan, the rest empty. */
function ProgressBoxes({
  approved,
  waiting,
  required,
}: {
  approved: number;
  waiting: number;
  required: number;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex gap-1" aria-hidden>
        {Array.from({ length: required }, (_, i) => (
          <span
            key={i}
            className="h-2.5 flex-1 border border-black"
            style={{
              background:
                i < approved
                  ? 'var(--if-quest-done)'
                  : i < approved + waiting
                    ? 'transparent'
                    : 'var(--if-void)',
              outline:
                i >= approved && i < approved + waiting
                  ? '2px dashed var(--if-osrs-cyan)'
                  : undefined,
              outlineOffset: -2,
            }}
          />
        ))}
      </div>
      <p className="text-sm" style={{ color: 'var(--if-text-muted)' }}>
        {`${approved} of ${required} approved${waiting ? ` · ${waiting} waiting` : ''}`}
      </p>
    </div>
  );
}

type PartRow = ReturnType<typeof delvePartStatus>[number];

/** "1 of 2 · waiting · Lynx Titan" style status for one piece. */
function partLabel(p: PartRow): string {
  const sent = p.approved + p.pending;
  const tally = p.count > 1 ? `${sent} of ${p.count}` : '';
  const who = p.senders.join(', ');
  const state = p.full
    ? `${p.pending ? 'waiting' : 'approved'} · ${who}`
    : p.pending
      ? `one waiting · ${who}`
      : '';
  return [tally, state].filter(Boolean).join(' · ');
}

/**
 * The tile's pieces. With `onPick`, radios to choose which piece the screenshot shows (a full piece is taken
 * and disabled); without it, a read-only status list.
 */
function PartsList({
  parts,
  picked,
  onPick,
}: {
  parts: PartRow[];
  picked?: string;
  onPick?: (name: string) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend
        className="mb-1 text-lg"
        style={{ fontFamily: 'var(--if-font-ui)', color: 'var(--if-osrs-orange)' }}
      >
        {onPick ? 'Which piece is this?' : 'Pieces'}
      </legend>
      {parts.map((p, i) => {
        // A new alternative starts: any one of them finishes the tile.
        const or = i > 0 && (p.option ?? 0) !== (parts[i - 1].option ?? 0);
        const color =
          p.full && !p.pending
            ? 'var(--if-quest-done)'
            : p.full
              ? 'var(--if-osrs-cyan)'
              : 'var(--if-text)';
        return (
          <Fragment key={p.name}>
            {or ? (
              <p className="text-center text-sm" style={{ color: 'var(--if-osrs-orange)' }}>
                or
              </p>
            ) : null}
            <label
              className={`flex min-h-11 items-center gap-2 border-2 px-3 py-1 ${
                onPick && !p.full ? 'cursor-pointer' : ''
              }`}
              style={{
                background: 'var(--if-void)',
                borderColor: onPick && picked === p.name ? 'var(--if-osrs-yellow)' : '#000',
                opacity: onPick && p.full ? 0.6 : 1,
              }}
            >
              {onPick ? (
                <input
                  type="radio"
                  name="delve-part"
                  className="accent-[var(--if-smolder)]"
                  checked={picked === p.name}
                  disabled={p.full}
                  onChange={() => onPick(p.name)}
                />
              ) : null}
              <span className="min-w-0 flex-1 break-words" style={{ color }}>
                {p.name}
              </span>
              <span
                className="shrink-0 text-right text-sm"
                style={{ color: 'var(--if-text-muted)' }}
              >
                {partLabel(p) || (onPick ? '' : 'needed')}
              </span>
            </label>
          </Fragment>
        );
      })}
    </fieldset>
  );
}

/**
 * Modal over the board (backdrop click, Escape and the close button all close it), a bottom sheet on
 * phones. Calls `onDone` after a successful submit.
 */
export function DelveClaimDialog({
  tile,
  petAvailable = false,
  readOnly = false,
  members = [],
  submissions = [],
  onClose,
  onDone,
}: {
  tile: DelveTile;
  /** The team hasn't used its pet in this tile's row yet. */
  petAvailable?: boolean;
  /** Staff looking at a team's board: everything shown, nothing can be sent. */
  readOnly?: boolean;
  /** The team's players; any but the viewer can be picked to submit for. */
  members?: string[];
  /** This tile's claims, newest first (rejected ones open in their own dialog). */
  submissions?: DelveSubmission[];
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
  const [forTeammate, setForTeammate] = useState(false);
  const [teammate, setTeammate] = useState('');
  const [part, setPart] = useState('');
  const { user } = useAuth();
  const me = normalizeRsnKey(user?.rsn ?? '');
  const teammates = members.filter((m) => normalizeRsnKey(m) !== me);
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const task = tile.task;
  const canClaim = tile.state === 'open' && !readOnly;
  const usingPet = petAvailable && usePet;
  const pieces = task?.parts?.length ? delvePartStatus(task.parts, submissions) : null;
  const openPieces = pieces?.filter((x) => !x.full) ?? [];
  // With one piece left there's nothing to choose.
  const chosen = part || (openPieces.length === 1 ? openPieces[0].name : '');

  useEffect(() => {
    closeRef.current?.focus();
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  // Ctrl+V anywhere while the panel is open takes a copied screenshot.
  const chooseRef = useRef<(f: File | null) => void>(() => {});
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const pasted = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
      if (!pasted) return;
      e.preventDefault();
      chooseRef.current(pasted);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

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
  chooseRef.current = choose;

  async function submit() {
    if (!file || !task || (pieces && !usingPet && !chosen)) return;
    setBusy(true);
    setError('');
    try {
      await submitDelveClaim(
        task.id,
        file,
        note,
        petAvailable && usePet,
        forTeammate && teammate ? teammate : undefined,
        pieces && !usingPet ? chosen : undefined,
      );
      onDone();
    } catch (e) {
      setError(e instanceof DelveApiError ? e.message : 'Could not submit. Try again.');
      setBusy(false);
    }
  }

  const p = tile.progress;
  const waiting = (p?.pending ?? 0) + (p?.pet === 'pending' ? 1 : 0);
  const state = STATE[tile.state];
  const points = delveRowPointsLabel(tile.row);
  const sent = submissions.filter((s) => s.status !== 'rejected');
  const rejections = submissions.filter((s) => s.status === 'rejected');

  // Portalled to <body>: the page's enter animation uses a transform, which would otherwise make this
  // `position: fixed` panel stick to the page wrapper instead of the screen (the sheet ended up under the footer).
  return createPortal(
    <div className="if-theme fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div
        data-testid="delve-panel-backdrop"
        aria-hidden
        className="absolute inset-0"
        style={{ background: 'rgba(0, 0, 0, 0.65)' }}
        onClick={onClose}
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="if-panel relative flex max-h-[88dvh] w-full flex-col sm:max-h-[calc(100dvh-3rem)] sm:max-w-[560px]"
        style={{
          // Solid, unlike the page's see-through panels: the board would show through otherwise.
          background: 'rgb(43, 36, 29)',
          boxShadow:
            'inset 2px 2px 0 var(--if-stone-hi), inset -2px -2px 0 var(--if-stone-lo), 0 16px 48px rgba(0,0,0,0.7)',
        }}
      >
        <header className="flex items-start gap-3 border-b-2 border-black p-4">
          <div className={`if-delve-tile is-${tile.state} shrink-0`} style={{ width: 64 }}>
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
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <h2 id={titleId} className="if-title text-2xl leading-tight">
              {task.title}
            </h2>
            <div className="flex flex-wrap gap-1.5">
              <Chip>{`Row ${tile.row}`}</Chip>
              {points ? <Chip color="var(--if-osrs-yellow)">{points}</Chip> : null}
              <Chip color={state.color}>{state.label}</Chip>
              {waiting && tile.state === 'open' ? (
                <Chip color="var(--if-osrs-cyan)">{`${waiting} waiting review`}</Chip>
              ) : null}
            </div>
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
          {!task.parts?.length && p && p.required > 1 && tile.state !== 'completed' ? (
            <ProgressBoxes approved={p.approved} waiting={p.pending} required={p.required} />
          ) : null}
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

          {/* An open tile with nothing sent yet goes straight to the form. */}
          {pieces && !canClaim ? <PartsList parts={pieces} /> : null}
          {sent.length || !canClaim ? <DelveSubmissions submissions={sent} /> : null}
          <DelveRejections rejections={rejections} />

          {canClaim ? (
            <>
              {pieces && !usingPet ? (
                <PartsList parts={pieces} picked={chosen} onPick={setPart} />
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
                    <ImageUp
                      aria-hidden
                      className="h-6 w-6"
                      style={{ color: 'var(--if-osrs-orange)' }}
                    />
                    <span>Drop or paste (Ctrl+V) a screenshot, or tap to choose</span>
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

              {teammates.length ? (
                <div className="flex flex-col gap-2">
                  <label className="flex min-h-11 items-center gap-2">
                    <input
                      type="checkbox"
                      className="accent-[var(--if-smolder)]"
                      checked={forTeammate}
                      onChange={(e) => setForTeammate(e.target.checked)}
                    />
                    <span>Submitting for a teammate</span>
                  </label>
                  {forTeammate ? (
                    <select
                      aria-label="Teammate"
                      value={teammate}
                      onChange={(e) => setTeammate(e.target.value)}
                      className="min-h-11 border-2 border-black bg-[var(--if-void)] px-2"
                    >
                      <option value="">Pick a teammate</option>
                      {teammates.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  ) : null}
                </div>
              ) : null}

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
                      <span
                        className="mt-1 block text-sm"
                        style={{ color: 'var(--if-text-muted)' }}
                      >
                        Show the pet drop in the screenshot. Once approved it completes this tile,
                        and your team can't use a pet again in this row.
                      </span>
                    ) : null}
                  </span>
                </label>
              ) : (
                <p className="text-sm" style={{ color: 'var(--if-text-muted)' }}>
                  Your team's pet for this row is already used or waiting on review.
                </p>
              )}
            </>
          ) : null}

          {error ? (
            <p role="alert" style={{ color: 'var(--if-quest-none)' }}>
              {error}
            </p>
          ) : null}
        </div>

        {canClaim ? (
          <footer className="flex flex-col gap-2 border-t-2 border-black p-4">
            <StoneButton
              variant="primary"
              className="w-full"
              disabled={
                !file ||
                busy ||
                (forTeammate && !teammate) ||
                Boolean(pieces && !usingPet && !chosen)
              }
              onClick={submit}
            >
              {busy ? 'Submitting…' : 'Submit'}
            </StoneButton>
            <p className="text-center text-sm" style={{ color: 'var(--if-text-dim)' }}>
              Your team sees it on this tile as soon as it's sent.
            </p>
          </footer>
        ) : null}
      </section>
    </div>,
    document.body,
  );
}
