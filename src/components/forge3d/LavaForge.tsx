/** Loads and paints the lava forge model for ForgeScene. */
import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import { paintForge, splitForge } from './paintForge';

const MODEL_URL = '/models/lava-forge.glb';
/** How wide the forge stands in scene units, whatever the source model measures. */
export const TARGET_SIZE = 1.7;

/**
 * The TzHaar lava forge (OSRS object 11978), exported from the game cache.
 *
 * The export arrives with a UV debug checker instead of the game's palette and
 * five morph poses we do not want, so tools/brand/build-forge-model.py strips
 * it to positions and faces — 216 vertices, 489 of them — centred and standing
 * on y=0. Colour is painted on here, per face, from the forge palette.
 */
/**
 * Load the model outside React's Suspense.
 *
 * useLoader suspends, and under @react-three/fiber v8 a child suspending
 * before the canvas has committed leaves the renderer uncreated — the canvas
 * sits at its default 300x150 and nothing ever draws, with no error.
 */
function useForgeModel() {
  const [scene, setScene] = useState<THREE.Group | null>(null);

  useEffect(() => {
    let live = true;
    new GLTFLoader().load(
      MODEL_URL,
      (gltf) => {
        if (live) setScene(gltf.scene);
      },
      undefined,
      (error) => console.error('lava forge failed to load', error),
    );
    return () => {
      live = false;
    };
  }, []);

  return scene;
}

export function LavaForge({ debug = false }: { debug?: boolean }) {
  const scene = useForgeModel();

  const object = useMemo(() => {
    if (!scene) return null;
    const root = scene.clone(true);

    // Collect first: adding the fire mesh inside traverse() makes traverse
    // walk into what was just added and paint it again, forever.
    const meshes: THREE.Mesh[] = [];
    root.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) meshes.push(mesh);
    });

    for (const mesh of meshes) {
      const geometry = (mesh.geometry as THREE.BufferGeometry).toNonIndexed();
      geometry.computeVertexNormals();

      if (debug) {
        mesh.geometry = geometry;
        mesh.material = new THREE.MeshStandardMaterial({
          color: '#8d8d8d',
          flatShading: true,
          roughness: 0.78,
        });
        continue;
      }

      const hot = paintForge(geometry);
      const { fire, rock } = splitForge(geometry, hot);

      // Rock is lit and stays dark; fire is unlit so no amount of light
      // washes it out, and it always reads as the brightest thing on screen.
      mesh.geometry = rock;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.material = new THREE.MeshStandardMaterial({
        vertexColors: true,
        flatShading: true,
        roughness: 0.92,
        metalness: 0.02,
      });

      const flames = new THREE.Mesh(
        fire,
        new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
      );
      flames.name = 'forge-fire';
      mesh.add(flames);
    }

    // Still in game units, so scale by what it measures rather than a magic
    // number; the GLB already sits centred on the origin and on y=0.
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    box.getSize(size);

    const holder = new THREE.Group();
    holder.add(root);
    holder.scale.setScalar(TARGET_SIZE / Math.max(size.x, size.y, size.z));
    return holder;
  }, [scene, debug]);

  return object ? <primitive object={object} /> : null;
}
