/** Site-wide animated forge backdrop (canvas embers over CSS glow layers), mounted once by App.tsx. */
import { useEffect, useRef } from 'react';
import { ForgeTheme, useForgeTheme } from '@/contexts/ForgeThemeContext';

/** A single drifting ember in the forge backdrop's canvas particle system. */
interface EmberParticle {
  x: number;
  y: number;
  size: number;
  speedY: number;
  speedX: number;
  opacity: number;
  hue: number;
  wobble: number;
}

/**
 * Creates one ember particle used by the forge backdrop.
 *
 * @param width - Current canvas width.
 * @param height - Current canvas height.
 * @returns Particle configured for upward drift motion.
 */
function createParticle(width: number, height: number): EmberParticle {
  return {
    x: Math.random() * width,
    y: height + Math.random() * 120,
    size: 1.4 + Math.random() * 3.8,
    speedY: 0.2 + Math.random() * 0.6,
    speedX: (Math.random() - 0.5) * 0.4,
    opacity: 0.25 + Math.random() * 0.65,
    hue: Math.random() > 0.78 ? 38 : 18,
    wobble: Math.random() * 0.035,
  };
}

/**
 * Resolves the fill/glow colors for an ember particle under the active theme.
 *
 * Molten/default keeps the original orange-amber embers (hue 18 core, hue 38 accent). Frost
 * swaps them for a cold palette: icy blue for most embers and near-white for the accents, so
 * the same particle system reads as fire or frost without changing the motion.
 *
 * @param theme - Active backdrop theme.
 * @param hue - The particle's base hue (18 = main ember, 38 = brighter accent).
 * @returns Fill, shadow, and glow color strings for the particle.
 */
function resolveParticleColors(
  theme: ForgeTheme,
  hue: number,
): { fill: string; shadow: string; glow: string } {
  if (theme === 'frost') {
    const isAccent = hue === 38;
    return isAccent
      ? {
          fill: 'hsl(196, 55%, 90%)',
          shadow: 'hsla(196, 80%, 90%, 0.95)',
          glow: 'hsl(196, 70%, 94%)',
        }
      : {
          fill: 'hsl(205, 92%, 62%)',
          shadow: 'hsla(205, 100%, 66%, 0.95)',
          glow: 'hsl(205, 100%, 72%)',
        };
  }
  // Molten / default — original forge embers.
  return {
    fill: `hsl(${hue}, 96%, 58%)`,
    shadow: `hsla(${hue}, 100%, 60%, 0.95)`,
    glow: `hsl(${hue}, 100%, 66%)`,
  };
}

/**
 * Shared animated forge backdrop used across site pages.
 * Adds visible smoldering embers and orange pixel motion.
 *
 * The ember palette follows the active {@link ForgeTheme} — the seasonal event tab flips this
 * to a frost (blue/white) look for the Frost team while keeping the molten look for everyone else.
 *
 * @returns Fixed background layers with canvas-based particle animation.
 */
export function AnimatedForgeBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { theme } = useForgeTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    let frameId = 0;
    const particles: EmberParticle[] = [];

    // Without GPU acceleration the canvas is software-rendered, where the
    // per-particle shadow blur is extremely expensive. Detect WebGL as a proxy
    // for hardware acceleration and start in a cheaper mode when it's absent.
    const hasHardwareAcceleration = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = (probe.getContext('webgl') ||
          probe.getContext('experimental-webgl')) as WebGLRenderingContext | null;
        if (!gl) return false;
        // A WebGL context alone isn't enough — browsers with hardware
        // acceleration off still expose a software backend (SwiftShader/llvmpipe)
        // that is slow to composite. Treat known software renderers as no-accel.
        const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
        if (debugInfo) {
          const renderer = String(
            gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '',
          ).toLowerCase();
          const softwareSignatures = [
            'swiftshader',
            'llvmpipe',
            'software',
            'microsoft basic render',
            'apple software renderer',
          ];
          if (renderer && softwareSignatures.some((sig) => renderer.includes(sig))) {
            return false;
          }
        }
        return true;
      } catch {
        return false;
      }
    })();
    // May also be flipped on at runtime if frames are consistently slow.
    let lowPerf = !hasHardwareAcceleration;

    /**
     * Resizes canvas to viewport and repopulates particles for consistency.
     * Uses a lower particle density in low-performance mode.
     */
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      particles.length = 0;
      const divisor = lowPerf ? 26000 : 8200;
      const cap = lowPerf ? 70 : 230;
      const density = Math.min(cap, Math.floor((canvas.width * canvas.height) / divisor));
      for (let index = 0; index < density; index += 1) {
        particles.push(createParticle(canvas.width, canvas.height));
      }
    };

    // Adaptive downgrade: if several consecutive frames run long (software
    // rendering can't keep up), drop to low-perf mode and thin out particles.
    let lastFrameTime = performance.now();
    let slowFrames = 0;
    const SLOW_FRAME_MS = 40; // ~25fps
    const SLOW_FRAME_LIMIT = 15;

    /**
     * Draws one animation frame of ember particles.
     */
    const render = () => {
      if (!lowPerf) {
        const now = performance.now();
        const delta = now - lastFrameTime;
        lastFrameTime = now;
        if (delta > SLOW_FRAME_MS) {
          slowFrames += 1;
          if (slowFrames >= SLOW_FRAME_LIMIT) {
            lowPerf = true;
            resize();
          }
        } else if (slowFrames > 0) {
          slowFrames -= 1;
        }
      }

      context.clearRect(0, 0, canvas.width, canvas.height);
      for (const particle of particles) {
        particle.y -= particle.speedY;
        particle.x += particle.speedX + Math.sin(particle.y * particle.wobble) * 0.32;
        if (particle.y < -18 || particle.x < -20 || particle.x > canvas.width + 20) {
          Object.assign(particle, createParticle(canvas.width, canvas.height));
        }

        const colors = resolveParticleColors(theme, particle.hue);
        context.globalAlpha = particle.opacity;
        context.fillStyle = colors.fill;
        const size = Math.max(1, Math.round(particle.size));

        if (lowPerf) {
          // Cheap path: flat squares only, no shadow blur or glow overdraw.
          context.fillRect(Math.round(particle.x), Math.round(particle.y), size, size);
          continue;
        }

        context.shadowColor = colors.shadow;
        context.shadowBlur = size * 3.2;
        // Draw as crisp squares to preserve pixel-art ember feel.
        context.fillRect(Math.round(particle.x), Math.round(particle.y), size, size);
        context.shadowBlur = 0;

        context.globalAlpha = particle.opacity * 0.32;
        context.fillStyle = colors.glow;
        const glowSize = size + 2;
        context.fillRect(
          Math.round(particle.x - (glowSize - size) / 2),
          Math.round(particle.y - (glowSize - size) / 2),
          glowSize,
          glowSize,
        );
      }
      context.globalAlpha = 1;
      frameId = window.requestAnimationFrame(render);
    };

    resize();
    render();
    window.addEventListener('resize', resize);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener('resize', resize);
    };
    // Re-run on theme change so the animation loop picks up the new ember palette.
  }, [theme]);

  const themeClass =
    theme === 'frost' ? ' forge-bg--frost' : theme === 'molten' ? ' forge-bg--molten' : '';

  return (
    <div aria-hidden className={`forge-bg fixed inset-0 pointer-events-none -z-10${themeClass}`}>
      <canvas ref={canvasRef} className="forge-bg__canvas" />
      <div className="forge-bg__core" />
      <div className="forge-bg__embers" />
      <div className="forge-bg__pixels" />
      <div className="forge-bg__vignette" />
    </div>
  );
}
