/**
 * /staff/events/photos: the photos in the homepage slider. Events team at every rank, brigadier and up
 * (staff.events.photos).
 */
import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ImagePlus } from 'lucide-react';
import { StaffButton } from '@/components/staff/StaffButton';
import { staffSurface } from '@/components/staff/staffTheme';
import {
  deleteSlide,
  fetchAllSlides,
  photoProblem,
  reorderSlides,
  updateSlide,
  uploadSlide,
  type HomepageSlide,
} from '@/lib/homepageSlides';

type Pending = {
  key: string;
  file: File;
  preview: string;
  caption: string;
  state: 'ready' | 'sending' | 'failed';
  error?: string;
};

const errorText = (e: unknown) =>
  e instanceof Error ? e.message : 'Something went wrong. Try again.';

function PhotoCard({
  slide,
  index,
  count,
  onCaption,
  onMove,
  onHidden,
  onRemove,
  moving,
}: {
  slide: HomepageSlide;
  index: number;
  count: number;
  /** A reorder is being saved: moves wait so two in flight can't land out of order. */
  moving: boolean;
  onCaption: (caption: string) => void;
  onMove: (delta: number) => void;
  onHidden: () => void;
  onRemove: () => void;
}) {
  const [caption, setCaption] = useState(slide.caption ?? '');
  const [confirming, setConfirming] = useState(false);
  const save = () => caption.trim() !== (slide.caption ?? '') && onCaption(caption.trim());

  return (
    <li className={`${staffSurface.panel} flex flex-col gap-3 p-3 sm:flex-row sm:items-center`}>
      <div className="flex shrink-0 items-center gap-2">
        <span className={staffSurface.mono}>{index + 2}</span>
        <img
          src={slide.image_url}
          alt=""
          className={`h-24 w-40 border-2 border-[var(--if-edge)] bg-black object-contain ${slide.hidden ? 'opacity-40' : ''}`}
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-center gap-2">
          <input
            aria-label={`Caption for photo ${index + 2}`}
            className={staffSurface.input}
            value={caption}
            maxLength={120}
            placeholder="No caption"
            onChange={(e) => setCaption(e.target.value)}
            onBlur={save}
            onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
          />
          {slide.hidden ? (
            <span className={`${staffSurface.mono} border border-current px-1.5 py-0.5`}>
              Hidden
            </span>
          ) : null}
        </div>
        {confirming ? (
          <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--if-text)]">
            Remove this photo from the slider for good?
            <StaffButton size="sm" variant="danger" onClick={onRemove}>
              Yes, remove
            </StaffButton>
            <StaffButton size="sm" variant="ghost" onClick={() => setConfirming(false)}>
              Cancel
            </StaffButton>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <StaffButton
              size="sm"
              variant="secondary"
              aria-label="Move up"
              disabled={moving || index === 0}
              onClick={() => onMove(-1)}
            >
              <ArrowUp className="h-4 w-4" />
            </StaffButton>
            <StaffButton
              size="sm"
              variant="secondary"
              aria-label="Move down"
              disabled={moving || index === count - 1}
              onClick={() => onMove(1)}
            >
              <ArrowDown className="h-4 w-4" />
            </StaffButton>
            <StaffButton size="sm" variant="secondary" onClick={onHidden}>
              {slide.hidden ? 'Show' : 'Hide'}
            </StaffButton>
            <StaffButton size="sm" variant="ghost" onClick={() => setConfirming(true)}>
              Remove
            </StaffButton>
          </div>
        )}
      </div>
    </li>
  );
}

/** @returns The Event Photos staff page. */
export function StaffEventPhotosPage() {
  const [slides, setSlides] = useState<HomepageSlide[] | null>(null);
  const [pending, setPending] = useState<Pending[]>([]);
  const [rejected, setRejected] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [moving, setMoving] = useState(false);
  // Preview URLs still held, freed when an item leaves the list and on unmount (not on every edit).
  const previews = useRef(new Set<string>());

  useEffect(() => {
    fetchAllSlides()
      .then(setSlides)
      .catch((e) => setError(errorText(e)));
  }, []);

  useEffect(() => {
    const held = previews.current;
    return () => held.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const free = (item: Pending) => {
    URL.revokeObjectURL(item.preview);
    previews.current.delete(item.preview);
  };

  const act = async (fn: () => Promise<void>) => {
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(errorText(e));
      fetchAllSlides()
        .then(setSlides)
        .catch(() => {});
    }
  };

  const patch = (id: string, change: { caption?: string; hidden?: boolean }) =>
    act(async () => {
      const next = await updateSlide(id, change);
      setSlides((list) => list?.map((s) => (s.id === id ? next : s)) ?? null);
    });

  const move = (index: number, delta: number) =>
    act(async () => {
      if (!slides || moving) return;
      const next = [...slides];
      [next[index], next[index + delta]] = [next[index + delta], next[index]];
      setSlides(next);
      setMoving(true);
      try {
        await reorderSlides(next.map((s) => s.id));
      } finally {
        setMoving(false);
      }
    });

  const remove = (id: string) =>
    act(async () => {
      await deleteSlide(id);
      setSlides((list) => list?.filter((s) => s.id !== id) ?? null);
    });

  function choose(files: FileList | null) {
    const bad: string[] = [];
    const good: Pending[] = [];
    for (const file of Array.from(files ?? [])) {
      const problem = photoProblem(file);
      if (problem) bad.push(`${file.name} ${problem}`);
      else {
        const preview = URL.createObjectURL(file);
        previews.current.add(preview);
        good.push({
          key: `${file.name}-${file.size}-${Math.random()}`,
          file,
          preview,
          caption: '',
          state: 'ready',
        });
      }
    }
    setRejected(bad);
    setPending((list) => [...list, ...good]);
  }

  async function send(items: Pending[]) {
    setUploading(true);
    for (const item of items) {
      setPending((list) =>
        list.map((p) => (p.key === item.key ? { ...p, state: 'sending', error: undefined } : p)),
      );
      try {
        const slide = await uploadSlide(item.file, item.caption.trim());
        setSlides((list) => [...(list ?? []), slide]);
        free(item);
        setPending((list) => list.filter((p) => p.key !== item.key));
      } catch (e) {
        setPending((list) =>
          list.map((p) =>
            p.key === item.key ? { ...p, state: 'failed', error: errorText(e) } : p,
          ),
        );
      }
    }
    setUploading(false);
  }

  const ready = pending.filter((p) => p.state === 'ready');

  return (
    <div className={staffSurface.page}>
      <section className={`${staffSurface.panel} space-y-3 p-4`} aria-label="Add photos">
        <label className="flex cursor-pointer items-center gap-2 text-[var(--if-text)]">
          <ImagePlus className="h-5 w-5" aria-hidden />
          <span>Add photos (PNG, JPG or WebP, up to 10 MB each, shown as uploaded)</span>
          <input
            type="file"
            multiple
            aria-label="Choose photos"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(e) => {
              choose(e.target.files);
              e.target.value = '';
            }}
          />
        </label>
        {rejected.length ? (
          <ul role="alert" className="text-sm text-[#f07178]">
            {rejected.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        ) : null}
        {pending.length ? (
          <ul className="space-y-2" aria-label="Photos to upload">
            {pending.map((p) => (
              <li key={p.key} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <img
                  src={p.preview}
                  alt=""
                  className="h-16 w-28 border-2 border-[var(--if-edge)] bg-black object-contain"
                />
                <input
                  aria-label={`Caption for ${p.file.name}`}
                  className={staffSurface.input}
                  value={p.caption}
                  maxLength={120}
                  placeholder="Caption (optional)"
                  disabled={p.state === 'sending'}
                  onChange={(e) =>
                    setPending((list) =>
                      list.map((x) => (x.key === p.key ? { ...x, caption: e.target.value } : x)),
                    )
                  }
                />
                {p.state === 'sending' ? (
                  <span className={staffSurface.mono}>Uploading…</span>
                ) : null}
                {p.state === 'failed' ? (
                  <span className="flex items-center gap-2 text-sm text-[#f07178]">
                    {p.error}
                    <StaffButton
                      size="sm"
                      variant="secondary"
                      aria-label={`Retry ${p.file.name}`}
                      onClick={() => send([p])}
                    >
                      Retry
                    </StaffButton>
                  </span>
                ) : null}
                {p.state !== 'sending' ? (
                  <StaffButton
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      free(p);
                      setPending((list) => list.filter((x) => x.key !== p.key));
                    }}
                  >
                    Drop
                  </StaffButton>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
        {ready.length ? (
          <StaffButton disabled={uploading} onClick={() => send(ready)}>
            {`Upload ${ready.length} photo${ready.length === 1 ? '' : 's'}`}
          </StaffButton>
        ) : null}
      </section>

      {error ? (
        <p role="alert" className="text-sm text-[#f07178]">
          {error}
        </p>
      ) : null}

      {slides === null ? (
        error ? null : (
          <p className={staffSurface.mono}>Loading photos…</p>
        )
      ) : slides.length === 0 ? (
        <p className={staffSurface.prose}>
          No photos yet. The homepage slider shows only the landing slide until you add one.
        </p>
      ) : (
        <ol className="space-y-2" aria-label="Slider photos">
          {slides.map((s, i) => (
            <PhotoCard
              key={s.id}
              slide={s}
              index={i}
              count={slides.length}
              onCaption={(caption) => patch(s.id, { caption })}
              onMove={(delta) => move(i, delta)}
              onHidden={() => patch(s.id, { hidden: !s.hidden })}
              onRemove={() => remove(s.id)}
              moving={moving}
            />
          ))}
        </ol>
      )}
    </div>
  );
}
