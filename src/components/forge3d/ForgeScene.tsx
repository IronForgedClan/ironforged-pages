/** Three.js scene for the /forge prototype page: the lava forge model, embers, firelight and camera viewpoints. */
import { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

import { Embers } from './Embers';
import { FORGE_BOWL } from './forgeMeta';
import { LavaForge, TARGET_SIZE } from './LavaForge';

/** The mouth of the forge in scene units — where the fire, light and embers live. */
const BOWL: [number, number, number] = [
  FORGE_BOWL.centre[0] * TARGET_SIZE,
  FORGE_BOWL.centre[1] * TARGET_SIZE,
  FORGE_BOWL.centre[2] * TARGET_SIZE,
];

/** Where the camera stands for each chapter, and what it looks at. */
type Viewpoint = {
  id: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
  /** Multiplies how hard the fire burns while we are here. */
  heat: number;
};

export const VIEWPOINTS: Viewpoint[] = [
  // Targets sit left of the forge so it composes right of frame and the copy
  // column stays clear of it. Distances are set so nothing crops at the edges.
  { id: 'room', label: 'The forge', position: [0.1, 0.95, 3.4], target: [-0.45, 0.35, 0], heat: 1 },
  {
    id: 'mouth',
    label: 'The mouth',
    position: [0.15, 0.62, 1.95],
    target: [-0.22, 0.42, 0.25],
    heat: 1.7,
  },
  {
    id: 'rake',
    label: 'Along the bed',
    position: [1.95, 0.22, 2.1],
    target: [-0.3, 0.25, 0],
    heat: 1.25,
  },
  {
    id: 'behind',
    label: 'Round the back',
    position: [-0.5, 0.85, -2.9],
    target: [-0.3, 0.35, 0],
    heat: 0.85,
  },
  {
    id: 'cool',
    label: 'Stood back',
    position: [0.65, 1.9, 4.3],
    target: [-0.4, 0.2, 0],
    heat: 0.55,
  },
];

/** Moves the camera to the active viewpoint instead of cutting to it. */
function Rig({ view, heat }: { view: Viewpoint; heat: React.MutableRefObject<number> }) {
  const { camera } = useThree();
  const here = useRef(new THREE.Vector3(...view.target));
  const want = useRef(new THREE.Vector3(...view.position));
  const lookAt = useRef(new THREE.Vector3(...view.target));

  useEffect(() => {
    want.current.set(...view.position);
    lookAt.current.set(...view.target);
  }, [view]);

  useFrame((_, delta) => {
    const k = 1 - Math.pow(0.0016, Math.min(delta, 0.05));
    camera.position.lerp(want.current, k);
    here.current.lerp(lookAt.current, k);
    camera.lookAt(here.current);
    heat.current += (view.heat - heat.current) * k;
  });

  return null;
}

/** The fire's own light, flickering off the same heat. */
function ForgeLight({ heat }: { heat: React.MutableRefObject<number> }) {
  const ref = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => {
    const light = ref.current;
    if (!light) return;
    const t = clock.elapsedTime;
    const flicker = 0.82 + 0.18 * (Math.sin(t * 7.3) * 0.5 + Math.sin(t * 11.9) * 0.5);
    // spill onto the rock only; the fire itself is unlit and needs no help
    light.intensity = 1.8 * heat.current * flicker;
  });
  return <pointLight ref={ref} position={BOWL} color="#ff7a2a" distance={5.5} decay={1.9} />;
}

export function ForgeScene({
  view,
  still,
  debug = false,
}: {
  view: Viewpoint;
  still: boolean;
  /** Render the model untouched in flat grey, to read its shape. */
  debug?: boolean;
}) {
  const heat = useRef(view.heat);

  return (
    <Canvas
      dpr={[1, 1.75]}
      frameloop={still ? 'demand' : 'always'}
      camera={{ position: view.position, fov: 42, near: 0.1, far: 40 }}
      // preserveDrawingBuffer costs a little, but without it the canvas comes
      // out blank in screenshots, thumbnails and any capture between frames.
      gl={{ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
      onCreated={({ gl, scene }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 0.95;
        gl.outputColorSpace = THREE.SRGBColorSpace;
        scene.fog = new THREE.FogExp2('#0b0806', 0.1);
      }}
    >
      <color attach="background" args={['#0b0806']} />
      {/* just enough to read the rock; the fire is unlit and carries itself */}
      <ambientLight color={debug ? '#ffffff' : '#3a2214'} intensity={debug ? 1.6 : 0.45} />
      <directionalLight position={[2.5, 3, 2]} intensity={debug ? 1.2 : 0.35} color="#ffb17a" />
      <directionalLight position={[-2, 1.6, -2.5]} intensity={debug ? 0.4 : 0.3} color="#6d8bb0" />
      {!debug && <ForgeLight heat={heat} />}

      {/* ground, so the camera moves read as walking round a thing standing
          somewhere rather than an object tumbling in the dark */}
      {!debug && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]} receiveShadow>
          <circleGeometry args={[9, 48]} />
          <meshStandardMaterial color="#140d09" roughness={1} metalness={0} />
        </mesh>
      )}

      <LavaForge debug={debug} />
      {!debug && (
        <Embers
          heat={heat}
          origin={BOWL}
          axis={FORGE_BOWL.axis}
          spread={FORGE_BOWL.radius * TARGET_SIZE}
        />
      )}

      <Rig view={view} heat={heat} />
    </Canvas>
  );
}
