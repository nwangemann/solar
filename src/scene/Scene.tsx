import { Canvas } from '@react-three/fiber';
import { useMemo } from 'react';
import { CONFIG } from '../core/config.ts';
import { createController } from '../core/controller.ts';
import { createJump } from '../core/jump.ts';
import { SPACE_COLOR } from '../core/palette.ts';
import { createSurface } from '../core/sphere.ts';
import { MOON, WORLD_RADIUS } from '../core/worlds.ts';
import { Sky } from './Sky.tsx';
import { SphereWalker } from './SphereWalker.tsx';
import { SurfaceCamera } from './SurfaceCamera.tsx';
import { TexturedSphere } from './TexturedSphere.tsx';
import { useKeyboardInput } from './useKeyboardInput.ts';

/** Distance of the Sun light from the centre; only its direction matters. */
const SUN_LIGHT_DISTANCE = 20;

/**
 * The 3D scene: the figure on the Moon, lit from the Sun's direction, under a starfield with
 * Earth in the sky. A faint ambient light stands in for earthshine, so the night side and the
 * figure's shaded side stay readable.
 */
export function Scene() {
  const look = MOON;
  const input = useKeyboardInput();
  const controller = useMemo(() => createController(0, 0), []);
  const jump = useMemo(() => createJump(), []);
  const surface = useMemo(() => createSurface(WORLD_RADIUS, MOON.spawn.up, MOON.spawn.towardZ), []);
  const sun = look.sunDirection;
  return (
    <Canvas
      className="scene"
      dpr={[1, 2]}
      camera={{ fov: CONFIG.camera.fov, near: 0.05, far: 1000 }}
      id="scene"
      tabIndex={0}
      role="application"
      aria-roledescription="world"
      aria-label="On the Moon. Walk with W A S D or the arrow keys, hold Shift to walk slowly, press Space to jump."
    >
      <color attach="background" args={[SPACE_COLOR]} />
      <ambientLight intensity={0.35} />
      <directionalLight
        position={[
          sun.x * SUN_LIGHT_DISTANCE,
          sun.y * SUN_LIGHT_DISTANCE,
          sun.z * SUN_LIGHT_DISTANCE,
        ]}
        intensity={2.6}
      />
      <TexturedSphere
        radius={WORLD_RADIUS}
        color={look.color}
        texture={look.texture}
        segments={[96, 64]}
      />
      <SphereWalker
        controller={controller}
        surface={surface}
        jump={jump}
        input={input}
        look={look}
      />
      <SurfaceCamera surface={surface} jump={jump} />
      <Sky look={look} />
    </Canvas>
  );
}
