/**
 * Canvas that draws the traced Delve boss art (delveMokiArt.ts) with its ember motion.
 * Used by DelveBoardPage, SeasonalSignupPage and SeasonalTile.
 */
import { useEffect, useRef } from 'react';
import type { ForgeShape } from '@/components/staff/staffForgeArt';
import { DELVE_MOKI_ART } from './delveMokiArt';

// A canvas 0px wide or tall makes drawImage throw (zoomed out below 100%, or a collapsed flank), so keep 1px.
const canvasPx = (n: number) => Math.max(1, Math.round(n));

const ART = DELVE_MOKI_ART;
const PAL = {
  core: ['#C98A1E', '#F4B83C', '#FBF948', '#FFFFC8'],
  molten: ['#9A4E14', '#C77526', '#E08A1C', '#F4B83C'],
  vein: ['#4A0610', '#7A0A16', '#B0121E', '#DA2E1A'],
  halo: '#DA6A1A',
} as const;

/**
 * Seasonal: a flat-poly Santa hat on the Doom's real head (the small one with the golden eye, between the
 * arm shields), in the art's units. Its tip flops left and both sides tuck behind the arm shields.
 */
const SANTA_HAT: ForgeShape[] = [
  {
    c: '#6E0A12',
    role: 'hat',
    p: [
      [0.532, 0.156],
      [0.552, 0.178],
      [0.548, 0.256],
      [0.52, 0.228],
      [0.488, 0.204],
      [0.466, 0.224],
      [0.47, 0.208],
      [0.5, 0.178],
    ],
  },
  {
    c: '#A8101A',
    role: 'hat',
    p: [
      [0.478, 0.264],
      [0.494, 0.218],
      [0.512, 0.178],
      [0.532, 0.156],
      [0.546, 0.198],
      [0.564, 0.256],
    ],
  },
  {
    c: '#D42129',
    role: 'hat',
    p: [
      [0.484, 0.262],
      [0.498, 0.22],
      [0.514, 0.184],
      [0.528, 0.166],
      [0.516, 0.218],
      [0.51, 0.26],
    ],
  },
  {
    c: '#E8474A',
    role: 'hat',
    p: [
      [0.506, 0.198],
      [0.522, 0.17],
      [0.528, 0.166],
      [0.514, 0.206],
    ],
  },
  {
    c: '#8C0D16',
    role: 'hat',
    p: [
      [0.532, 0.156],
      [0.5, 0.178],
      [0.47, 0.208],
      [0.462, 0.224],
      [0.476, 0.198],
      [0.506, 0.168],
    ],
  },
  {
    c: '#E6E1D3',
    role: 'hat',
    p: [
      [0.452, 0.272],
      [0.458, 0.254],
      [0.512, 0.25],
      [0.57, 0.246],
      [0.574, 0.266],
      [0.52, 0.276],
      [0.456, 0.29],
    ],
  },
  {
    c: '#ADA594',
    role: 'hat',
    p: [
      [0.454, 0.28],
      [0.52, 0.268],
      [0.574, 0.26],
      [0.574, 0.266],
      [0.52, 0.278],
      [0.456, 0.29],
    ],
  },
  {
    c: '#FFFFFF',
    role: 'hat',
    p: [
      [0.478, 0.264],
      [0.482, 0.254],
      [0.5, 0.252],
      [0.496, 0.262],
    ],
  },
  {
    c: '#F6F3EA',
    role: 'hat',
    p: [
      [0.514, 0.258],
      [0.518, 0.25],
      [0.538, 0.248],
      [0.534, 0.257],
    ],
  },
  {
    c: '#D9D3C4',
    role: 'hat',
    p: [
      [0.47, 0.241],
      [0.463, 0.251],
      [0.453, 0.251],
      [0.446, 0.241],
      [0.446, 0.227],
      [0.453, 0.217],
      [0.463, 0.217],
      [0.47, 0.227],
    ],
  },
  {
    c: '#FFFFFF',
    role: 'hat',
    p: [
      [0.4615, 0.2318],
      [0.4577, 0.2371],
      [0.4523, 0.2371],
      [0.4485, 0.2318],
      [0.4485, 0.2242],
      [0.4523, 0.2189],
      [0.4577, 0.2189],
      [0.4615, 0.2242],
    ],
  },
];

/** The arm shields' inner edges; the hat is erased wherever it would sit in front of either shield. */
const SHIELD_LEFT: ForgeShape = {
  c: '#000000',
  role: 'cut',
  p: [
    [0, 0.1],
    [0.44, 0.1],
    [0.452, 0.142],
    [0.46, 0.205],
    [0.452, 0.255],
    [0.41, 0.366],
    [0.377, 0.46],
    [0, 0.46],
  ],
};
const SHIELD_RIGHT: ForgeShape = {
  c: '#000000',
  role: 'cut',
  p: [
    [0.566, 0.195],
    [0.63, 0.155],
    [0.95, 0.17],
    [0.95, 0.62],
    [0.543, 0.62],
    [0.551, 0.42],
    [0.561, 0.295],
  ],
};

/** Mean of a shape's points, in art units. */
const centroid = (s: ForgeShape): [number, number] => {
  let x = 0;
  let y = 0;
  for (const p of s.p) {
    x += p[0];
    y += p[1];
  }
  return [x / s.p.length, y / s.p.length];
};

/**
 * Doom of Mokhaiotl in flat traced polys (same recipe as the staff furnace, StaffForgeCanvas): the body is
 * baked once, then the eye, teeth and brow veins pulse on top. The whole
 * boss breathes up and down, Santa hat included unless `hat` is false. `mood` (about 0.5 to 1.5) scales the pulse.
 * Stops when off screen or the tab is hidden; reduced motion gets one still frame.
 */
export function DelveMokiCanvas({
  mood = 1,
  hat = true,
  className,
}: {
  mood?: number;
  hat?: boolean;
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const moodRef = useRef(mood);
  useEffect(() => {
    moodRef.current = mood;
  }, [mood]);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const body = document.createElement('canvas');
    const bx = body.getContext('2d');
    const hatCv = document.createElement('canvas');
    const hx = hatCv.getContext('2d');
    if (!host || !canvas || !ctx || !bx) return;

    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const glow = ART.shapes.filter(
      (s) => s.role === 'core' || s.role === 'molten' || s.role === 'vein',
    );
    const cores = ART.shapes.filter((s) => s.role === 'core');
    const eye = cores.length ? centroid(cores[0]) : ([0.5, 0.35] as [number, number]);

    let W = 0;
    let H = 0;
    let dpr = 1;
    const G = { x: 0, y: 0, w: 0, h: 0 };

    const path = (
      cx: CanvasRenderingContext2D,
      s: ForgeShape,
      dy = 0,
      k = 1,
      o: [number, number] = [0, 0],
    ) => {
      cx.beginPath();
      s.p.forEach(([px, py], i) => {
        const x = G.x + (o[0] + (px - o[0]) * k) * G.w;
        const y = G.y + dy + (o[1] + (py - o[1]) * k) * G.h;
        if (i) cx.lineTo(x, y);
        else cx.moveTo(x, y);
      });
      cx.closePath();
    };

    function layout() {
      const r = host!.getBoundingClientRect();
      W = Math.max(1, r.width);
      H = Math.max(1, r.height);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas!.width = canvasPx(W * dpr);
      canvas!.height = canvasPx(H * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      // whole boss, centred, filling the lower ~84% (the hat uses the headroom)
      G.h = Math.min(H * 0.84, (W * 0.94) / ART.aspect);
      G.w = G.h * ART.aspect;
      G.x = (W - G.w) / 2;
      G.y = H - G.h;
      body.width = canvasPx(W * dpr);
      body.height = canvasPx(H * dpr);
      bx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      bx!.clearRect(0, 0, W, H);
      for (const s of ART.shapes) {
        if (s.role === 'cut') continue;
        path(bx!, s);
        bx!.fillStyle = s.c;
        bx!.fill();
      }
      bx!.globalCompositeOperation = 'destination-out';
      for (const s of ART.shapes) {
        if (s.role !== 'cut') continue;
        path(bx!, s);
        bx!.fill();
      }
      bx!.globalCompositeOperation = 'source-over';
      if (hat && hx) {
        // drawn on its own layer so the shield edge can clip it, then laid onto the body
        hatCv.width = canvasPx(W * dpr);
        hatCv.height = canvasPx(H * dpr);
        hx.setTransform(dpr, 0, 0, dpr, 0, 0);
        for (const s of SANTA_HAT) {
          path(hx, s);
          hx.fillStyle = s.c;
          hx.fill();
        }
        hx.globalCompositeOperation = 'destination-out';
        for (const s of [SHIELD_LEFT, SHIELD_RIGHT]) {
          path(hx, s);
          hx.fill();
        }
        hx.globalCompositeOperation = 'source-over';
        bx!.setTransform(1, 0, 0, 1, 0, 0);
        bx!.drawImage(hatCv, 0, 0);
        bx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    }

    let t = 0;
    function draw(dt: number) {
      t += dt;
      const m = moodRef.current;
      const b = Math.max(0, (0.55 + 0.45 * Math.sin(t * 1.7)) * m);
      const dy = Math.sin(t * 0.9) * G.h * 0.012;

      ctx!.clearRect(0, 0, W, H);
      // halo behind the eye, additive, swelling with the pulse
      ctx!.globalCompositeOperation = 'lighter';
      for (const [k, a] of [
        [3.4, 0.09],
        [2.3, 0.12],
        [1.5, 0.16],
      ] as const) {
        ctx!.globalAlpha = a * (0.5 + b * 0.6);
        for (const s of cores) {
          path(ctx!, s, dy, k * (1 + b * 0.05), eye);
          ctx!.fillStyle = PAL.halo;
          ctx!.fill();
        }
      }
      ctx!.globalAlpha = 1;
      ctx!.globalCompositeOperation = 'source-over';
      ctx!.drawImage(body, 0, dy, W, H);

      glow.forEach((s, i) => {
        const pal = PAL[s.role as 'core' | 'molten' | 'vein'];
        const speed = s.role === 'core' ? 5.3 : s.role === 'vein' ? 1.1 : 1.9;
        const f = 0.5 + 0.5 * Math.sin(t * speed + i * 1.7);
        path(ctx!, s, dy);
        ctx!.fillStyle = pal[Math.min(pal.length - 1, (f * b * pal.length * 0.9) | 0)];
        ctx!.fill();
      });
    }

    let raf = 0;
    let running = false;
    let last = 0;
    const frame = (now: number) => {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      draw(dt);
    };
    const start = () => {
      if (running || reduce || document.hidden) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };
    const still = () => {
      t = 1.2;
      draw(0);
    };

    layout();
    if (reduce) still();
    const ro = new ResizeObserver(() => {
      layout();
      if (reduce) still();
    });
    ro.observe(host);
    const io = new IntersectionObserver((en) => (en[0]?.isIntersecting ? start() : stop()));
    io.observe(host);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onVis);
    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [hat]);

  return (
    <div ref={hostRef} className={className} aria-hidden>
      <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%' }} />
    </div>
  );
}
