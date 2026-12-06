/** Homepage hero: photo slideshow with tagline, captions and embers. Used by HomeThemePage. */
import { useEffect, useRef, useState } from 'react';

import { HERO_TAGLINE, type Slide } from '@/data/homepage.mock';
import { heroFit } from '@/lib/heroFit';
import { HeroEmbers } from './HeroEmbers';
import { StoneButton } from './Stone';

const REDUCED = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The opening slide: carries the welcome copy; event photos after it show clean. */
const LANDING: Slide = { id: '__landing', imageUrl: '', alt: '' };

export function HeroSlideshow({
  slides: photos,
  intervalMs = 6000,
  paused = false,
}: {
  slides: Slide[];
  intervalMs?: number;
  /** Held open by the menu, on top of hover and focus. */
  paused?: boolean;
}) {
  const slides = [LANDING, ...photos];
  const [index, setIndex] = useState(0);
  const [hold, setHold] = useState(false);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const still = REDUCED();
  const many = slides.length > 1;

  useEffect(() => {
    if (!many || still || paused || hold) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % slides.length), intervalMs);
    return () => window.clearInterval(id);
  }, [many, still, paused, hold, slides.length, intervalMs, index]);

  const [seen, setSeen] = useState<Set<number>>(() => new Set([0]));
  useEffect(() => {
    setSeen((s) => (s.has(index) ? s : new Set(s).add(index)));
  }, [index]);

  const [natural, setNatural] = useState<Record<string, { width: number; height: number }>>({});
  const [box, setBox] = useState({ width: 0, height: 0 });
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setBox({ width: Math.round(width), height: Math.round(height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [slides.length]);

  const go = (next: number) => setIndex((next + slides.length) % slides.length);

  if (photos.length === 0) {
    return (
      <div className="if-hero if-hero--landing">
        <HeroEmbers active />
        <HeroCopy />
      </div>
    );
  }

  // The photo list can shrink under us (it loads after the first render); never point past the end.
  const slide = slides[Math.min(index, slides.length - 1)];
  const onLanding = slide.id === LANDING.id;

  return (
    <div
      ref={hostRef}
      className="if-hero"
      aria-roledescription="carousel"
      aria-label="Clan screenshots"
      onMouseEnter={() => setHold(true)}
      onMouseLeave={() => setHold(false)}
      onFocusCapture={() => setHold(true)}
      onBlurCapture={(e) => {
        if (!hostRef.current?.contains(e.relatedTarget as Node)) setHold(false);
      }}
    >
      {slides.map((s, i) => {
        // Only photos already shown, plus the next one, are fetched: the set
        // is full-size and loading all fourteen up front is ~1.4 MB.
        if (!seen.has(i) && i !== index && i !== (index + 1) % slides.length) return null;
        if (s.id === LANDING.id) {
          return (
            <div
              key={s.id}
              className="if-hero__slide if-hero--landing"
              aria-hidden={i === index ? undefined : true}
              style={{
                opacity: i === index ? 1 : 0,
                transition: still ? 'none' : 'opacity 400ms ease-out',
              }}
            >
              <HeroEmbers active={i === index} />
            </div>
          );
        }
        const size = natural[s.id];
        const fit = size ? heroFit(box, size, dpr) : 'cover';
        return (
          <div
            key={s.id}
            className="if-hero__slide"
            data-fit={fit}
            aria-hidden={i === index ? undefined : true}
            style={{
              opacity: i === index ? 1 : 0,
              transition: still ? 'none' : 'opacity 400ms ease-out',
            }}
          >
            {fit === 'contain' ? (
              <img src={s.imageUrl} alt="" aria-hidden="true" className="if-hero__backdrop" />
            ) : null}
            <img
              src={s.imageUrl}
              alt={i === index ? s.alt : ''}
              aria-label={`Slide ${i + 1} of ${slides.length}`}
              className="if-hero__img"
              decoding="async"
              onLoad={(e) => {
                const { naturalWidth: width, naturalHeight: height } = e.currentTarget;
                setNatural((m) => (m[s.id] ? m : { ...m, [s.id]: { width, height } }));
              }}
            />
          </div>
        );
      })}
      {/* The scrim is for photo captions; on the landing slide it would bury the forge glow. */}
      <div
        className="if-hero__scrim"
        style={{
          opacity: onLanding ? 0 : 1,
          transition: still ? 'none' : 'opacity 400ms ease-out',
        }}
      />

      {onLanding ? <HeroCopy /> : null}

      {many ? (
        <div className="if-hero__controls">
          {slide.caption ? <p className="if-hero__caption">{slide.caption}</p> : null}
          <div className="if-hero__buttons">
            <StoneButton
              aria-label="Previous slide"
              className="if-hero__arrow"
              onClick={() => go(index - 1)}
            >
              ‹
            </StoneButton>
            {slides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                className="if-dot"
                aria-label={`Show slide ${i + 1}`}
                aria-current={i === index || undefined}
                data-on={i === index || undefined}
                onClick={() => go(i)}
              />
            ))}
            {/* A phone has no room for fourteen tap-sized dots, so it gets a
                position readout between the arrows instead. */}
            <span className="if-hero__count" aria-hidden="true">
              {index + 1} / {slides.length}
            </span>
            <StoneButton
              aria-label="Next slide"
              className="if-hero__arrow"
              onClick={() => go(index + 1)}
            >
              ›
            </StoneButton>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function HeroCopy() {
  return (
    <div className="if-hero__copy">
      <p className="if-hero__welcome">Welcome to Iron Forged.</p>
      <h1 className="if-hero__title">Iron Forged</h1>
      <p className="if-hero__tagline">{HERO_TAGLINE}</p>
    </div>
  );
}
