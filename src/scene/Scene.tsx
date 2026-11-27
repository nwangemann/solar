import { Canvas } from '@react-three/fiber';
import { useMemo } from 'react';
import { CONFIG } from '../core/config.ts';
import { createController } from '../core/controller.ts';
import { GROUND_COLOR, SKY_COLOR } from '../core/palette.ts';
import { createSurface } from '../core/sphere.ts';
import { SphereWalker } from './SphereWalker.tsx';
import { SurfaceCamera } from './SurfaceCamera.tsx';
import { useKeyboardInput } from './useKeyboardInput.ts';

/** Radius of the plain test sphere, world units. Real worlds and their textures replace it. */
const TEST_RADIUS = 6;

/**
 * The 3D scene. For now the figure walks round a plain, faceted test sphere (the facets show
 * movement) under elemental's lighting plus a fill from below, so every side can be seen.
 */
export function Scene() {
  const input = useKeyboardInput();
  const controller = useMemo(() => createController(0, 0), []);
  const surface = useMemo(() => createSurface(TEST_RADIUS), []);
  return (
    <Canvas
      className="scene"
      dpr={[1, 2]}
      camera={{ fov: CONFIG.camera.fov, position: [0, TEST_RADIUS + 3, 4] }}
      id="scene"
      tabIndex={0}
      role="application"
      aria-roledescription="test world"
      aria-label="Test world. Walk with W A S D or the arrow keys; hold Shift to walk slowly."
    >
      <color attach="background" args={[SKY_COLOR]} />
      <hemisphereLight args={['#dfe8ff', '#202630', 1.2]} />
      <directionalLight position={[6, 14, 8]} intensity={1.6} />
      <directionalLight position={[-6, -14, -8]} intensity={0.6} />
      <mesh>
        <sphereGeometry args={[TEST_RADIUS, 48, 32]} />
        <meshStandardMaterial color={GROUND_COLOR} roughness={0.9} flatShading />
      </mesh>
      <SphereWalker controller={controller} surface={surface} input={input} />
      <SurfaceCamera surface={surface} />
    </Canvas>
  );
}
