/**
 * Browser entry: installs the stale-chunk guard, flags software rendering, starts the foldable
 * store, mounts App.
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { installChunkReloadGuard } from '@/lib/chunkReload';
import { startFoldStore } from '@/hooks/useFoldable';
import { installPreviewFetch } from '@/lib/previewAs';

// Recover from stale code-split chunks after a deploy: if a dynamic import fails because its
// hashed file no longer exists, reload once to fetch the current build instead of crashing.
installChunkReloadGuard();

// Foldable detection: sets data-fold-display / data-fold-posture / data-width-class on <html>.
startFoldStore();

/** Renderer-string fragments that indicate a software (non-GPU) WebGL backend. */
const SOFTWARE_RENDERER_SIGNATURES = [
  'swiftshader', // Chrome's software fallback when hardware acceleration is off
  'llvmpipe', // Mesa software rasterizer (Linux/Firefox)
  'software',
  'microsoft basic render', // Windows software adapter
  'apple software renderer',
];

/**
 * Detects whether the browser is compositing with real GPU acceleration. A plain
 * WebGL-context check isn't enough: browsers with hardware acceleration disabled
 * still expose a *software* WebGL context (SwiftShader/llvmpipe), which composites
 * on the CPU and makes ambient animations and backdrop blur extremely slow. We
 * additionally inspect the unmasked renderer string and treat known software
 * backends as "no acceleration" so the cheap-rendering CSS fallback kicks in.
 *
 * @returns True when a hardware-accelerated WebGL context is available.
 */
function hasHardwareAcceleration(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = (probe.getContext('webgl') ||
      probe.getContext('experimental-webgl')) as WebGLRenderingContext | null;
    if (!gl) return false;

    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugInfo) {
      const renderer = String(
        gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '',
      ).toLowerCase();
      if (renderer && SOFTWARE_RENDERER_SIGNATURES.some((sig) => renderer.includes(sig))) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

// Mark the document before first paint so CSS can fall back to cheap rendering
// (no backdrop blur / ambient animations) on machines without GPU acceleration.
if (!hasHardwareAcceleration()) {
  document.documentElement.dataset.gpu = 'off';
}

if (__PREVIEW_PANEL__) installPreviewFetch();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
