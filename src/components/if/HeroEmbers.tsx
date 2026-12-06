/** Canvas embers rising over the homepage hero slideshow. Used by HeroSlideshow. */
import { useEffect, useRef } from 'react';

/** One ember: born near the bottom, rises on its own path, burns out. Units are px and seconds. */
type Ember = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  wobble: number;
  freq: number;
  phase: number;
  size: number;
  hue: number;
  age: number;
  life: number;
};

const COUNT = 46;

export function spawnEmber(
  width: number,
  height: number,
  rand: () => number = Math.random,
  anywhere = false,
): Ember {
  const life = 4 + rand() * 6;
  return {
    x: rand() * width,
    y: anywhere ? rand() * height : height + 8,
    vx: (rand() - 0.5) * 14,
    vy: -(18 + rand() * 42),
    wobble: 4 + rand() * 18,
    freq: 0.4 + rand() * 1.2,
    phase: rand() * Math.PI * 2,
    size: 0.8 + rand() * rand() * 2.6,
    hue: 18 + rand() * 24,
    age: anywhere ? rand() * life : 0,
    life,
  };
}

/** Fades in over the first 15% of life and out over the last 40%, with a quick flicker. */
export function emberAlpha(e: Ember): number {
  const t = e.age / e.life;
  if (t <= 0 || t >= 1) return 0;
  const envelope = Math.min(1, t / 0.15) * Math.min(1, (1 - t) / 0.4);
  const flicker = 0.75 + 0.25 * Math.sin(e.age * 9 + e.phase * 3);
  return envelope * flicker;
}

/** Rising embers on a canvas. Draws only while `active` and the tab is visible. */
export function HeroEmbers({ active }: { active: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !active) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let width = 0;
    let height = 0;
    let embers: Ember[] = [];
    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (embers.length === 0)
        embers = Array.from({ length: COUNT }, () => spawnEmber(width, height, Math.random, true));
    };
    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);

    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (document.hidden) return;
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < embers.length; i++) {
        let e = embers[i];
        e.age += dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.age >= e.life || e.y < -10) {
          e = embers[i] = spawnEmber(width, height);
          continue;
        }
        const a = emberAlpha(e);
        const x = e.x + Math.sin(e.age * e.freq * Math.PI * 2 + e.phase) * e.wobble;
        ctx.fillStyle = `hsla(${e.hue}, 100%, 60%, ${a * 0.22})`;
        ctx.beginPath();
        ctx.arc(x, e.y, e.size * 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `hsla(${e.hue + 10}, 100%, 75%, ${a})`;
        ctx.beginPath();
        ctx.arc(x, e.y, e.size, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
    };
  }, [active]);

  return (
    <div className="if-hero__embers" aria-hidden="true">
      <canvas ref={ref} className="if-hero__embers-canvas" />
    </div>
  );
}
