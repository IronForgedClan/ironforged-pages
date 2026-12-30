/** Animated OSRS furnace canvas. Used by the Delve board, seasonal sign-up and the /forge prototype. */
import { useEffect, useRef } from 'react';
import { FORGE_ART } from './staffForgeArt';

// A canvas 0px wide or tall makes drawImage throw (zoomed out below 100%, or a collapsed flank), so keep 1px.
const canvasPx = (n: number) => Math.max(1, Math.round(n));

/**
 * OSRS furnace canvas for the staff right bay.
 * Flat-colour polys, stepped palette, hard embers.
 * Canvas is transparent so the site-wide AnimatedForgeBackground shows through.
 */
export function StaffForgeCanvas({
  mood = 1,
  emberScale = 1,
  fit = false,
  className,
}: {
  /** Multiplies the furnace's breathing intensity. 1 is the staff bay default. */
  mood?: number;
  /** Multiplies how many embers rise. 1 is the staff bay default. */
  emberScale?: number;
  /**
   * Fit the whole furnace inside the host instead of the staff bay's oversized
   * bottom-right crop. A number sets how much of the host height it takes;
   * `true` means 0.94.
   */
  fit?: boolean | number;
  /** Extra class on the host, for mounting somewhere other than the staff bay. */
  className?: string;
} = {}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // Live knobs: the draw loop reads these every frame, so a chapter change is
  // felt in the fire rather than restarting the canvas.
  const moodRef = useRef(mood);
  const emberRef = useRef(emberScale);

  useEffect(() => {
    moodRef.current = mood;
    emberRef.current = emberScale;
  }, [mood, emberScale]);

  useEffect(() => {
    const hostEl = hostRef.current;
    const canvasEl = canvasRef.current;
    if (!hostEl || !canvasEl) return;
    const host = hostEl;
    const canvas = canvasEl;

    const ctxRaw = canvas.getContext('2d', { alpha: true, desynchronized: true });
    if (!ctxRaw) return;
    const ctx = ctxRaw;

    const ART = FORGE_ART;
    const PAL = {
      core: ['#FBF948', '#FFFFC8', '#CECEB5'],
      ring: ['#BAA315', '#BDA518', '#D8B92A'],
      molten: ['#74180D', '#DA2E1A', '#D8491A', '#D8841A'],
      ember: ['#FBF948', '#D8841A', '#DA2E1A', '#74180D'],
      spark: '#CECEB5',
      halo: '#B9A613',
    } as const;

    const CFG = {
      breath: 3.6,
      // Host bleeds under the desk; size tuned after +50% then −40%
      scale: 0.972,
      emberRate: 18,
      emberLife: [2.4, 5.6] as [number, number],
      emberRise: [22, 54] as [number, number],
      intensity: 1,
      embers: true,
    };

    const TIERS = {
      high: { dpr: 2, max: 150, fps: 0 },
      med: { dpr: 1.5, max: 90, fps: 0 },
      low: { dpr: 1, max: 45, fps: 30 },
    } as const;
    type TierName = keyof typeof TIERS;
    const ORDER: TierName[] = ['high', 'med', 'low'];

    function detect(): TierName {
      const c = navigator.hardwareConcurrency || 4;
      const m = (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 4;
      if (c <= 2 || m <= 2) return 'low';
      if (c <= 4 || m <= 4) return 'med';
      return 'high';
    }

    let tierName = detect();
    let T = TIERS[tierName];
    let auto = true;
    let downgrades = 0;

    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const gpuOff = document.documentElement.getAttribute('data-gpu') === 'off';
    const rockCv = document.createElement('canvas');
    const rockCx = rockCv.getContext('2d');
    if (!rockCx) return;

    let W = 0;
    let H = 0;
    let dpr = 1;
    let t = 0;
    let lastFrame = 0;
    let lastDraw = 0;
    let spawn = 0;
    let blastE = 0;
    let running = false;
    let raf = 0;
    let acc = 0;
    let n = 0;

    type Ember = {
      x: number;
      y: number;
      vx: number;
      vy: number;
      life: number;
      max: number;
      r: number;
      rot: number;
      spin: number;
      hot: boolean;
      ph: number;
      fq: number;
    };
    const embers: Ember[] = [];
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);

    const G: {
      w: number;
      h: number;
      x: number;
      y: number;
      vx: number;
      vy: number;
      vw: number;
      haloShapes: typeof ART.shapes;
    } = {
      w: 0,
      h: 0,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      vw: 0,
      haloShapes: [],
    };

    function layout() {
      if (fit) {
        // whole furnace, centred, standing on the bottom edge
        const share = typeof fit === 'number' ? fit : 0.94;
        G.h = Math.min(H * share, (W * share) / ART.aspect);
        G.w = G.h * ART.aspect;
        // sit right of centre so a left-hand copy column stays clear of the fire
        G.x = (W - G.w) * 0.78;
        G.y = H - G.h - H * 0.04;
      } else {
        G.w = W * CFG.scale;
        G.h = G.w / ART.aspect;
        G.x = (W - G.w) / 2 + W * 0.3;
        G.y = H - G.h - H * 0.04;
      }
      let sx = 0;
      let sy = 0;
      let c = 0;
      for (const s of ART.shapes) {
        if (s.role === 'core') {
          for (const p of s.p) {
            sx += p[0];
            sy += p[1];
            c++;
          }
        }
      }
      G.vx = G.x + (c ? sx / c : 0.42) * G.w;
      G.vy = G.y + (c ? sy / c : 0.3) * G.h;
      G.vw = G.w * 0.05;
      G.haloShapes = ART.shapes.filter((s) => s.role === 'ring' || s.role === 'core');
    }

    function poly(
      cx: CanvasRenderingContext2D,
      pts: [number, number][],
      colour: string,
      k?: number,
    ) {
      cx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        let x = G.x + pts[i][0] * G.w;
        let y = G.y + pts[i][1] * G.h;
        if (k !== undefined && k !== 1) {
          x = G.vx + (x - G.vx) * k;
          y = G.vy + (y - G.vy) * k;
        }
        if (i) cx.lineTo(x, y);
        else cx.moveTo(x, y);
      }
      cx.closePath();
      cx.fillStyle = colour;
      cx.fill();
    }

    function bake() {
      rockCv.width = canvasPx(W * dpr);
      rockCv.height = canvasPx(H * dpr);
      rockCx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      rockCx!.clearRect(0, 0, W, H);
      for (const s of ART.shapes) {
        if (s.role === 'rock') poly(rockCx!, s.p, s.c);
      }
    }

    function spawnEmber() {
      if (embers.length >= T.max) return;
      embers.push({
        x: G.vx + rnd(-1, 1) * G.vw,
        y: G.vy + rnd(-6, 6),
        vx: rnd(-8, 8),
        vy: -rnd(...CFG.emberRise),
        life: 0,
        max: rnd(...CFG.emberLife),
        r: rnd(1.1, 2.3),
        rot: rnd(0, 6.283),
        spin: rnd(-1.6, 1.6),
        hot: Math.random() < 0.2,
        ph: Math.random() * 6.283,
        fq: rnd(0.7, 2.1),
      });
    }

    function step(dt: number) {
      t += dt;
      blastE = Math.max(0, blastE - dt * 1.7);
      const b =
        (0.55 + 0.45 * Math.sin((t * (Math.PI * 2)) / CFG.breath) + blastE * 0.9) *
        CFG.intensity *
        moodRef.current;

      if (CFG.embers) {
        spawn += CFG.emberRate * emberRef.current * b * dt;
        while (spawn >= 1) {
          spawnEmber();
          spawn -= 1;
        }
      }
      for (let i = embers.length - 1; i >= 0; i--) {
        const e = embers[i];
        e.life += dt;
        if (e.life >= e.max || e.y < -14) {
          embers.splice(i, 1);
          continue;
        }
        e.vy -= 7 * dt;
        e.vx += Math.sin(t * e.fq + e.ph) * 13 * dt;
        e.vx *= 0.995;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.rot += e.spin * dt;
      }
      return b;
    }

    function draw(b: number) {
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      // Transparent clear — site fiery background shows through
      ctx.clearRect(0, 0, W, H);

      ctx.globalCompositeOperation = 'lighter';
      const HALO: [number, number][] = [
        [1.62, 0.055],
        [1.34, 0.075],
        [1.14, 0.095],
      ];
      for (const [k, a] of HALO) {
        ctx.globalAlpha = a * (0.6 + b * 0.5);
        for (const s of G.haloShapes) poly(ctx, s.p, PAL.halo, k * (1 + b * 0.04));
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';

      ctx.drawImage(rockCv, 0, 0, W, H);

      const ri = Math.min(PAL.ring.length - 1, (b * PAL.ring.length * 0.72) | 0);
      for (const s of ART.shapes) {
        if (s.role === 'ring') poly(ctx, s.p, PAL.ring[ri]);
      }

      let mi = 0;
      for (const s of ART.shapes) {
        if (s.role === 'molten') {
          const f = 0.5 + 0.5 * Math.sin(t * 1.6 + mi * 1.9);
          const base = PAL.molten.indexOf(s.c as (typeof PAL.molten)[number]);
          const idx = Math.min(
            PAL.molten.length - 1,
            Math.max(0, (base < 0 ? 1 : base) + ((f * b * 1.6) | 0)),
          );
          poly(ctx, s.p, PAL.molten[idx]);
          mi++;
        }
      }

      const ci = Math.min(PAL.core.length - 1, ((0.5 + 0.5 * Math.sin(t * 7.3)) * b * 2.2) | 0);
      const ck = 0.94 + b * 0.1 + Math.sin(t * 9.1) * 0.012;
      for (const s of ART.shapes) {
        if (s.role === 'core') poly(ctx, s.p, PAL.core[ci], ck);
      }

      if (embers.length) {
        for (const e of embers) {
          const k = 1 - e.life / e.max;
          const c =
            e.hot && k > 0.85
              ? PAL.spark
              : PAL.ember[Math.min(PAL.ember.length - 1, ((1 - k) * PAL.ember.length) | 0)];
          const r = e.r * (0.5 + k * 0.6);
          const co = Math.cos(e.rot) * r;
          const si = Math.sin(e.rot) * r;
          ctx.beginPath();
          ctx.moveTo(e.x + co, e.y + si);
          ctx.lineTo(e.x - si, e.y + co);
          ctx.lineTo(e.x - co, e.y - si);
          ctx.lineTo(e.x + si, e.y - co);
          ctx.closePath();
          ctx.fillStyle = c;
          ctx.fill();
        }
      }
    }

    function resize(force?: boolean) {
      const r = host.getBoundingClientRect();
      const nw = Math.max(1, r.width);
      const nh = Math.max(1, r.height);
      const nd = Math.min(window.devicePixelRatio || 1, T.dpr);
      if (!force && nw === W && nh === H && nd === dpr) return;
      W = nw;
      H = nh;
      dpr = nd;
      canvas.width = canvasPx(W * dpr);
      canvas.height = canvasPx(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      layout();
      bake();
    }

    function setTier(name: TierName, keep?: boolean) {
      tierName = name;
      T = TIERS[name];
      if (!keep) auto = false;
      if (embers.length > T.max) embers.length = T.max;
      resize(true);
    }

    function sample(ms: number) {
      if (!auto || downgrades >= 2) return;
      acc += ms;
      n++;
      if (n < 90) return;
      const avg = acc / n;
      acc = 0;
      n = 0;
      if (avg > 22) {
        const i = ORDER.indexOf(tierName);
        if (i < ORDER.length - 1) {
          setTier(ORDER[i + 1], true);
          downgrades++;
        }
      }
    }

    function frame(now: number) {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      if (T.fps && now - lastDraw < 1000 / T.fps - 1) return;
      const dt = Math.min(0.05, (now - lastFrame) / 1000 || 0.016);
      lastFrame = now;
      lastDraw = now;
      const t0 = performance.now();
      draw(step(dt));
      sample(performance.now() - t0);
    }

    function start() {
      if (running || reduce || gpuOff) return;
      running = true;
      lastFrame = performance.now();
      raf = requestAnimationFrame(frame);
    }

    function stop() {
      running = false;
      cancelAnimationFrame(raf);
    }

    function still() {
      layout();
      bake();
      for (let i = 0; i < 30; i++) {
        spawnEmber();
        const e = embers[embers.length - 1];
        if (e) {
          e.life = rnd(0, e.max * 0.8);
          e.y -= rnd(0, H * 0.45);
        }
      }
      draw(0.8);
    }

    const ro = new ResizeObserver(() => {
      resize();
      if (reduce || gpuOff) still();
    });
    ro.observe(host);

    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) start();
        else stop();
      },
      { threshold: 0 },
    );
    io.observe(host);

    const onVis = () => {
      if (document.hidden) stop();
      else start();
    };
    document.addEventListener('visibilitychange', onVis);

    resize();
    if (reduce || gpuOff) still();
    else start();

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [fit]);

  return (
    <div
      ref={hostRef}
      className={className ? `staff-bay-furnace ${className}` : 'staff-bay-furnace'}
      aria-hidden
    >
      <canvas ref={canvasRef} className="staff-bay-furnace__canvas" />
    </div>
  );
}
