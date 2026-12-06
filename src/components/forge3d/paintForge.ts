/** Recolours the forge model's meshes into the game palette and splits out the fire. Used by LavaForge. */
import * as THREE from 'three';

import { FORGE_BOWL } from './forgeMeta';

/**
 * The game's own palette, the same values the 2D furnace canvas uses.
 * Kept in one place so the 3D forge and the flat one cannot drift apart.
 */
const FORGE_PALETTE = {
  core: ['#fbf948', '#ffffc8', '#ceceb5'],
  ring: ['#baa315', '#bda518', '#d8b92a'],
  molten: ['#74180d', '#da2e1a', '#d8491a', '#d8841a'],
  rock: ['#1d0000', '#261a00', '#2e1800', '#3c1a00', '#853b0e'],
} as const;

const colour = (hex: string) => new THREE.Color(hex).convertSRGBToLinear();

/** One deterministic wobble per face, so banding does not look striped. */
function jitter(x: number, y: number, z: number) {
  const n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

/**
 * Paint the cache model per face.
 *
 * The export ships a UV debug checker rather than the game's colours. Height is
 * the wrong thing to colour by — the fire is not on top of the forge, it is in
 * a bowl cut into one side — so this works outward from the bowl that
 * build-forge-model.py measured: white-hot in the mouth, cooling through molten
 * to rock as faces get further from it.
 *
 * `geometry` must be non-indexed; each face gets one flat colour and a verdict:
 * fire or rock. They are drawn with different materials — fire is unlit so it
 * always reads as the brightest thing on screen, rock is lit so it stays dark
 * and takes the fire's spill. Lighting them the same way is what washed the
 * whole model orange.
 */
export function paintForge(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const count = position.count;
  const colours = new Float32Array(count * 3);
  const hot = new Uint8Array(count / 3);

  geometry.computeBoundingBox();
  const box = geometry.boundingBox ?? new THREE.Box3();
  const size = new THREE.Vector3();
  box.getSize(size);
  const span = Math.max(size.x, size.y, size.z);

  const bowl = new THREE.Vector3(...FORGE_BOWL.centre).multiplyScalar(span);
  const axis = new THREE.Vector3(...FORGE_BOWL.axis).normalize();
  const mouth = FORGE_BOWL.radius * span;
  const minY = box.min.y;
  const spanY = Math.max(1e-6, size.y);

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const centre = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let f = 0; f < count; f += 3) {
    a.fromBufferAttribute(position, f);
    b.fromBufferAttribute(position, f + 1);
    c.fromBufferAttribute(position, f + 2);
    centre
      .copy(a)
      .add(b)
      .add(c)
      .multiplyScalar(1 / 3);

    ab.subVectors(b, a);
    ac.subVectors(c, a);
    normal.crossVectors(ab, ac).normalize();

    // how far out of the mouth this face is, and whether it looks out of it
    const reach = centre.distanceTo(bowl) / mouth;
    const facing = normal.dot(axis);
    const h = (centre.y - minY) / spanY;
    const r = jitter(centre.x, centre.y, centre.z);

    let pick: string;
    let burning: boolean;

    if (reach < 0.8 && facing > -0.35) {
      // inside the bowl, looking out: the fire itself
      pick = FORGE_PALETTE.core[r < 0.5 ? 0 : r < 0.82 ? 1 : 2];
      burning = true;
    } else if (reach < 1.08) {
      // the hot lip around it
      pick = r < 0.45 ? FORGE_PALETTE.ring[0] : FORGE_PALETTE.molten[3];
      burning = true;
    } else if (reach < 1.4) {
      // cooling off the lip, mostly dark already
      pick = r < 0.3 ? FORGE_PALETTE.molten[2] : FORGE_PALETTE.molten[0];
      burning = true;
    } else if (r < 0.07) {
      // the odd vein still running down the mound
      pick = FORGE_PALETTE.molten[1];
      burning = true;
    } else if (h < 0.1) {
      // the apron on the ground
      pick = FORGE_PALETTE.rock[r < 0.6 ? 0 : 1];
      burning = false;
    } else {
      // cooled rock, barely lighter where it faces the sky
      const lit = normal.y > 0.45;
      pick = FORGE_PALETTE.rock[lit ? (r < 0.6 ? 2 : 3) : r < 0.55 ? 0 : 1];
      burning = false;
    }

    hot[f / 3] = burning ? 1 : 0;
    const col = colour(pick);
    for (let v = 0; v < 3; v++) {
      colours[(f + v) * 3] = col.r;
      colours[(f + v) * 3 + 1] = col.g;
      colours[(f + v) * 3 + 2] = col.b;
    }
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return hot;
}

/**
 * Split a painted geometry into the part that burns and the part that does not,
 * so each can take its own material.
 */
export function splitForge(geometry: THREE.BufferGeometry, hot: Uint8Array) {
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const colour = geometry.getAttribute('color') as THREE.BufferAttribute;

  const build = (want: number) => {
    const faces: number[] = [];
    for (let f = 0; f < hot.length; f++) if (hot[f] === want) faces.push(f);
    const pos = new Float32Array(faces.length * 9);
    const col = new Float32Array(faces.length * 9);
    faces.forEach((face, i) => {
      for (let v = 0; v < 3; v++) {
        const src = face * 3 + v;
        for (let c = 0; c < 3; c++) {
          pos[i * 9 + v * 3 + c] = position.getComponent(src, c);
          col[i * 9 + v * 3 + c] = colour.getComponent(src, c);
        }
      }
    });
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.computeVertexNormals();
    return out;
  };

  return { fire: build(1), rock: build(0) };
}
