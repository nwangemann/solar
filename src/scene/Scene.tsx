import { Canvas } from '@react-three/fiber';
import { useMemo } from 'react';
import { CONFIG } from '../core/config.ts';
import { createController } from '../core/controller.ts';
import { GROUND_COLOR, SKY_COLOR } from '../core/palette.ts';
import { FlatWalker } from './FlatWalker.tsx';
import { FollowCamera } from './FollowCamera.tsx';
import { useKeyboardInput } from './useKeyboardInput.ts';

/** Side of the flat test ground, world units. */
const GROUND_SIZE = 12;

/**
 * The 3D scene. For now the figure walks on a flat test ground under elemental's lighting, so
 * its look and motion can be checked against elemental; worlds replace the ground next.
 */
export function Scene() {
  const input = useKeyboardInput();
  const controller = useMemo(() => createController(0, 0), []);
  return (
    <Canvas
      className="scene"
      dpr={[1, 2]}
      camera={{ fov: CONFIG.camera.fov, position: [0, 3, 4] }}
      id="scene"
      tabIndex={0}
      role="application"
      aria-roledescription="test ground"
      aria-label="Test ground. Walk with W A S D or the arrow keys; hold Shift to walk slowly."
    >
      <color attach="background" args={[SKY_COLOR]} />
      <hemisphereLight args={['#dfe8ff', '#202630', 1.2]} />
      <directionalLight position={[6, 14, 8]} intensity={1.6} />
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[GROUND_SIZE, GROUND_SIZE]} />
        <meshStandardMaterial color={GROUND_COLOR} roughness={0.9} />
      </mesh>
      <gridHelper args={[GROUND_SIZE, GROUND_SIZE, '#3a4456', '#3a4456']} position-y={0.001} />
      <FlatWalker controller={controller} input={input} size={GROUND_SIZE} />
      <FollowCamera controller={controller} />
    </Canvas>
  );
}
