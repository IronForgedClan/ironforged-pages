/** Rising ember particles for the 3D forge scene (ForgeScene, /forge prototype). */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * The 2D furnace's embers in 3D.
 *
 * Deliberately the furnace canvas's behaviour rather than a particle-system default: hard
 * flat quads that spin as they climb and step down a four-colour palette as
 * they cool, with one in five leaving as a white spark. Constants are the 2D
 * ones rescaled from canvas pixels into scene units.
 */

const EMBER_PALETTE = ['#fbf948', '#d8841a', '#da2e1a', '#74180d'].map((hex) =>
  new THREE.Color(hex).convertSRGBToLinear(),
);
const SPARK = new THREE.Color('#ceceb5').convertSRGBToLinear();

const RATE = 18;
const LIFE: [number, number] = [2.4, 5.6];
const RISE: [number, number] = [0.037, 0.092];
const SIZE: [number, number] = [0.006, 0.013];
const RISE_ACCEL = 0.012;
const SWAY_ACCEL = 0.022;

type Ember = {
  alive: boolean;
  pos: THREE.Vector3;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  r: number;
  rot: number;
  spin: number;
  hot: boolean;
  phase: number;
  freq: number;
};

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export function Embers({
  heat,
  origin = [0, 0.3, 0],
  axis = [0, 1, 0],
  spread = 0.26,
  max = 150,
}: {
  heat: React.MutableRefObject<number>;
  /** The centre of the bowl. Embers start clear of it, not inside it. */
  origin?: [number, number, number];
  /** Which way the mouth faces, so they leave it rather than climb through rock. */
  axis?: [number, number, number];
  spread?: number;
  max?: number;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const pending = useRef(0);
  const time = useRef(0);

  const pool = useMemo<Ember[]>(
    () =>
      Array.from({ length: max }, () => ({
        alive: false,
        pos: new THREE.Vector3(),
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        max: 1,
        r: 0.01,
        rot: 0,
        spin: 0,
        hot: false,
        phase: 0,
        freq: 1,
      })),
    [max],
  );

  const scratch = useMemo(
    () => ({
      matrix: new THREE.Matrix4(),
      quat: new THREE.Quaternion(),
      spinQuat: new THREE.Quaternion(),
      scale: new THREE.Vector3(),
      colour: new THREE.Color(),
      axis: new THREE.Vector3(0, 0, 1),
    }),
    [],
  );

  function spawn(e: Ember) {
    e.alive = true;
    // Start on the plane of the mouth, pushed clear along its axis: the bowl
    // centre itself is inside the rock, which is what made them clip out of it.
    const n = new THREE.Vector3(...axis).normalize();
    const side = new THREE.Vector3(0, 1, 0).cross(n);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    side.normalize();
    const upish = new THREE.Vector3().crossVectors(n, side).normalize();
    const a = Math.random() * Math.PI * 2;
    const rad = Math.sqrt(Math.random()) * spread * 0.85;

    e.pos
      .set(origin[0], origin[1], origin[2])
      .addScaledVector(n, spread * 0.9)
      .addScaledVector(side, Math.cos(a) * rad)
      .addScaledVector(upish, Math.sin(a) * rad);

    // leave along the mouth, then buoyancy takes over
    const out = rnd(0.02, 0.05);
    e.vx = n.x * out + rnd(-0.01, 0.01);
    e.vy = rnd(...RISE) + n.y * out;
    e.vz = n.z * out + rnd(-0.01, 0.01);
    e.life = 0;
    e.max = rnd(...LIFE);
    e.r = rnd(...SIZE);
    e.rot = rnd(0, Math.PI * 2);
    e.spin = rnd(-1.6, 1.6);
    e.hot = Math.random() < 0.2;
    e.phase = Math.random() * Math.PI * 2;
    e.freq = rnd(0.7, 2.1);
  }

  useFrame(({ camera }, delta) => {
    const mesh = ref.current;
    if (!mesh) return;
    const dt = Math.min(delta, 0.05);
    time.current += dt;
    const h = heat.current;

    pending.current += RATE * h * dt;
    while (pending.current >= 1) {
      pending.current -= 1;
      const free = pool.find((e) => !e.alive);
      if (!free) break;
      spawn(free);
    }

    const { matrix, quat, spinQuat, scale, colour, axis } = scratch;
    quat.copy(camera.quaternion);

    for (let i = 0; i < pool.length; i++) {
      const e = pool[i];
      if (!e.alive) {
        matrix.makeScale(0, 0, 0);
        mesh.setMatrixAt(i, matrix);
        continue;
      }

      e.life += dt;
      if (e.life >= e.max) {
        e.alive = false;
        matrix.makeScale(0, 0, 0);
        mesh.setMatrixAt(i, matrix);
        continue;
      }

      e.vy += RISE_ACCEL * dt;
      e.vx += Math.sin(time.current * e.freq + e.phase) * SWAY_ACCEL * dt;
      e.vx *= 0.995;
      e.pos.x += e.vx * dt;
      e.pos.y += e.vy * dt;
      e.pos.z += e.vz * dt;
      e.rot += e.spin * dt;

      // k runs 1 at birth to 0 at death, exactly as the 2D version reads it
      const k = 1 - e.life / e.max;
      const size = e.r * (0.5 + k * 0.6);

      spinQuat.setFromAxisAngle(axis, e.rot);
      scale.setScalar(size);
      matrix.compose(e.pos, quat.clone().multiply(spinQuat), scale);
      mesh.setMatrixAt(i, matrix);

      const step = Math.min(EMBER_PALETTE.length - 1, ((1 - k) * EMBER_PALETTE.length) | 0);
      colour.copy(e.hot && k > 0.85 ? SPARK : EMBER_PALETTE[step]);
      mesh.setColorAt(i, colour);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, max]} frustumCulled={false}>
      {/* a diamond, like the 2D one: a square turned on its point */}
      <planeGeometry args={[1.4, 1.4]} />
      <meshBasicMaterial toneMapped={false} transparent={false} side={THREE.DoubleSide} />
    </instancedMesh>
  );
}
