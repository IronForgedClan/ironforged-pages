/** Canvas rendering of the clan mark with breathing flames. Used by OneSurfacePage. */
import { useEffect, useRef } from 'react';

import { MARK_RING, MARK_SHAPES } from './ironForgedMarkArt';

type Props = {
  /** Rendered size in CSS pixels. */
  size?: number;
  /** 0 banks the fire right down, 1 is the resting burn, higher roars. */
  heat?: number;
  className?: string;
  title?: string;
};

const prefersStill = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Cheap smooth noise — enough wobble for a flame, no dependency. */
function wobble(a: number, t: number) {
  return (
    Math.sin(a * 3.1 + t * 1.7) * 0.5 +
    Math.sin(a * 5.7 - t * 2.3) * 0.3 +
    Math.sin(a * 11.3 + t * 3.1) * 0.2
  );
}

/** Each flame polygon's own angle and phase, worked out once. */
const RING_POLAR = MARK_SHAPES.map((shape) => {
  if (!shape.ring) return null;
  let cx = 0;
  let cy = 0;
  for (const [x, y] of shape.p) {
    cx += x;
    cy += y;
  }
  cx /= shape.p.length;
  cy /= shape.p.length;
  return { angle: Math.atan2(cy - MARK_RING.y, cx - MARK_RING.x) };
});

/**
 * The clan mark as a canvas: the traced vector of the real emblem, with the
 * flame polygons breathing outward so it stays alive without a 4.2 MB GIF.
 * The faithful animation still lives at /brand/mark.webp — this one exists to
 * react to the page it sits on.
 */
export function IronForgedMark({ size = 48, heat = 1, className, title }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const heatRef = useRef(heat);

  useEffect(() => {
    heatRef.current = heat;
  }, [heat]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);

    const still = prefersStill();
    let raf = 0;
    const start = performance.now();

    // requestAnimationFrame is already paused in a background tab, so there is
    // nothing to guard here — and skipping the first frame leaves it blank.
    const draw = (now: number) => {
      const t = still ? 0 : (now - start) / 1000;
      const h = heatRef.current;
      const S = size * dpr;
      ctx.clearRect(0, 0, S, S);

      const cx = MARK_RING.x * S;
      const cy = MARK_RING.y * S;
      const r = MARK_RING.r * S;

      // the heat the mark throws off, ahead of the mark itself
      if (h > 0.02) {
        const halo = ctx.createRadialGradient(cx, cy, r * 0.6, cx, cy, r * 1.34);
        halo.addColorStop(0, 'rgba(255, 92, 26, 0)');
        halo.addColorStop(0.58, `rgba(255, 104, 30, ${0.26 * h})`);
        halo.addColorStop(1, 'rgba(255, 104, 30, 0)');
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 1.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // the mark itself, in trace order; flame polygons ride in and out
      for (let i = 0; i < MARK_SHAPES.length; i++) {
        const shape = MARK_SHAPES[i];
        const polar = RING_POLAR[i];
        let push = 0;
        if (polar && !still) {
          push = 0.022 * (0.5 + 0.5 * wobble(polar.angle, t)) * h;
        } else if (polar) {
          push = 0.008 * h;
        }

        ctx.beginPath();
        for (let v = 0; v < shape.p.length; v++) {
          let px = shape.p[v][0];
          let py = shape.p[v][1];
          if (push !== 0) {
            px += (px - MARK_RING.x) * push;
            py += (py - MARK_RING.y) * push;
          }
          const x = px * S;
          const y = py * S;
          if (v === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = shape.c;
        ctx.fill();
      }

      if (!still) raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [size]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ width: size, height: size }}
      role={title ? 'img' : 'presentation'}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    />
  );
}
