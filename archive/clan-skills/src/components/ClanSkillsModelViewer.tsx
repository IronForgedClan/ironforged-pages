/**
 * RuneProfile-style character viewer for the clan-skills Skills page.
 * Loads a local GLB (downloaded from the RuneProfile default fallback used by
 * https://www.runeprofile.com/yume%20itai — that account has no custom model).
 */

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Loader2 } from 'lucide-react';
import { DEFAULT_CLAN_SKILLS_MODEL_URL } from '@/lib/clanSkillsModelUrl';

/** Matches RuneProfile's GLB → game-unit undo scale. */
const GAME_UNITS_PER_GLTF_UNIT = 128;
/** Card framing used on RuneProfile profile pages. */
const MODEL_SCALE = 0.028;

type ClanSkillsModelViewerProps = {
  /** Absolute or site-relative GLB URL (custom API model or bundled default). */
  modelUrl?: string;
};

/**
 * Interactive 3D character panel — orbit + gentle idle sway.
 *
 * @param props - Optional custom model URL from clan-skills config.
 * @returns Viewer element.
 */
export function ClanSkillsModelViewer({
  modelUrl = DEFAULT_CLAN_SKILLS_MODEL_URL,
}: ClanSkillsModelViewerProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    setLoading(true);
    setError(null);

    let disposed = false;
    let frameId = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let controls: OrbitControls | null = null;
    let resizeObserver: ResizeObserver | null = null;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 200);
    camera.position.set(0, 1.4, 14);

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        failIfMajorPerformanceCaveat: false,
      });
    } catch {
      setError('3D unavailable');
      setLoading(false);
      return undefined;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 8;
    controls.maxDistance = 28;
    controls.minPolarAngle = Math.PI * 0.25;
    controls.maxPolarAngle = Math.PI * 0.55;
    controls.target.set(0, 0.2, 0);

    const ambient = new THREE.AmbientLight(0xffe6c8, 1.35);
    const key = new THREE.DirectionalLight(0xfff0d8, 1.6);
    key.position.set(4, 8, 6);
    const fill = new THREE.DirectionalLight(0x88aacc, 0.55);
    fill.position.set(-5, 3, -4);
    scene.add(ambient, key, fill);

    // Soft ground blob under the character (RuneProfile-style).
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = shadowCanvas.height = 128;
    const ctx = shadowCanvas.getContext('2d');
    if (ctx) {
      const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      gradient.addColorStop(0, 'rgba(0,0,0,0.45)');
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 128, 128);
    }
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 3.2),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -1.55;
    scene.add(shadow);

    const pivot = new THREE.Group();
    scene.add(pivot);

    const fit = () => {
      if (!renderer || !host) return;
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    fit();
    resizeObserver = new ResizeObserver(fit);
    resizeObserver.observe(host);

    const loader = new GLTFLoader();
    loader.load(
      modelUrl || DEFAULT_CLAN_SKILLS_MODEL_URL,
      (gltf) => {
        if (disposed) return;

        // Match RuneProfile GLB normalisation (game units + axis remap).
        const normalised = new THREE.Group();
        normalised.rotation.x = Math.PI / 2;
        normalised.scale.setScalar(GAME_UNITS_PER_GLTF_UNIT);
        normalised.add(gltf.scene);

        const wrapped = new THREE.Group();
        wrapped.add(normalised);
        // RuneProfile card framing.
        wrapped.rotation.set(-1.55, 0, 0.1);
        wrapped.scale.setScalar(MODEL_SCALE);
        wrapped.position.set(0, -1.35, 0);

        wrapped.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const material of materials) {
            if (!material) continue;
            material.side = THREE.FrontSide;
            if (material.transparent) material.depthWrite = false;
          }
        });

        pivot.add(wrapped);

        // Frame the full character in the panel with a little padding.
        const box = new THREE.Box3().setFromObject(pivot);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z, 0.01);
        const fitDistance = (maxDim * 0.55) / Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
        if (!controls) return;
        controls.target.copy(center);
        camera.position.set(center.x, center.y + maxDim * 0.08, center.z + fitDistance * 1.35);
        controls.minDistance = fitDistance * 0.85;
        controls.maxDistance = fitDistance * 2.8;
        controls.update();
        shadow.position.set(center.x, box.min.y + 0.02, center.z);

        setLoading(false);
      },
      undefined,
      () => {
        if (disposed) return;
        setError('Could not load character model');
        setLoading(false);
      },
    );

    const clock = new THREE.Clock();
    const animate = () => {
      frameId = window.requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      // Front-facing idle: turn side to side (no full 360).
      pivot.rotation.y = Math.sin(t * 1.6) * 0.45;
      controls?.update();
      renderer?.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      resizeObserver?.disconnect();
      controls?.dispose();
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentElement === host) {
          host.removeChild(renderer.domElement);
        }
      }
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const material of materials) {
            if (!material) continue;
            const map = (material as THREE.MeshBasicMaterial).map;
            map?.dispose();
            material.dispose();
          }
        }
      });
      shadowTex.dispose();
    };
  }, [modelUrl]);

  return (
    <div
      className="relative h-full min-h-[280px] w-full overflow-hidden rounded-md border-2 border-[#5c4037] bg-[#14100e] shadow-[inset_0_0_40px_rgba(0,0,0,0.45)] sm:min-h-[340px]"
      style={{
        backgroundImage:
          'radial-gradient(ellipse at 50% 30%, rgba(90,60,35,0.4), transparent 60%), linear-gradient(#1c1612, #0f0c0b)',
      }}
    >
      <div ref={hostRef} className="absolute inset-0" />
      {loading && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-stone-400">
          <Loader2 className="h-6 w-6 animate-spin text-amber-400" />
        </div>
      )}
      {error && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-4 text-center text-xs text-stone-400">
          {error}
        </div>
      )}
      <p className="pointer-events-none absolute bottom-2 left-0 right-0 text-center text-[10px] text-stone-500">
        Drag to rotate
      </p>
    </div>
  );
}
