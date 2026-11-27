import { Canvas } from '@react-three/fiber';
import { useMemo, useSyncExternalStore } from 'react';
import { CONFIG } from '../core/config.ts';
import { createController } from '../core/controller.ts';
import { createJump } from '../core/jump.ts';
import type { InputState } from '../core/input.ts';
import { createSurface } from '../core/sphere.ts';
import {
  PLATFORM_WALK_RADIUS,
  WORLDS,
  nameInSentence,
  walkRadius,
  type WorldLook,
} from '../core/worlds.ts';
import { currentWorld, subscribeWorld } from '../state/world.ts';
import { Sky } from './Sky.tsx';
import { SphereWalker } from './SphereWalker.tsx';
import { SurfaceCamera } from './SurfaceCamera.tsx';
import { WorldSurface } from './WorldSurface.tsx';
import { useKeyboardInput } from './useKeyboardInput.ts';

/** Distance of the Sun light from the centre; only its direction matters. */
const SUN_LIGHT_DISTANCE = 20;

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * The 3D scene: the figure on the world the address names (`#/mars`, the Moon by default), lit
 * from the Sun's direction, under its sky. Only the current world's maps are requested; a new
 * world rebuilds the world's subtree, the canvas stays.
 */
export function Scene() {
  const id = useSyncExternalStore(subscribeWorld, currentWorld);
  const look: WorldLook = WORLDS[id];
  const input = useKeyboardInput();
  return (
    <Canvas
      className="scene"
      dpr={[1, 2]}
      camera={{ fov: CONFIG.camera.fov, near: 0.05, far: 1000 }}
      id="scene"
      tabIndex={0}
      role="application"
      aria-roledescription="world"
      aria-label={`${capitalise(`on ${nameInSentence(id)}`)}. Walk with W A S D or the arrow keys, hold Shift to walk slowly, press Space to jump.`}
    >
      <World key={id} look={look} input={input} />
    </Canvas>
  );
}

/** One world: its lights, ground, the figure, the camera and the sky. */
function World({ look, input }: { look: WorldLook; input: InputState }) {
  const controller = useMemo(() => createController(0, 0), []);
  const jump = useMemo(() => createJump(), []);
  const surface = useMemo(
    () => createSurface(walkRadius(look), look.spawn.up, look.spawn.towardZ),
    [look],
  );
  const cap = useMemo(
    () =>
      look.ground === 'platform'
        ? { centre: look.spawn.up, maxAngle: PLATFORM_WALK_RADIUS / walkRadius(look) }
        : undefined,
    [look],
  );
  const sun = look.sunDirection;
  return (
    <>
      <ambientLight intensity={look.light.ambient} color={look.light.ambientColor} />
      <directionalLight
        position={[
          sun.x * SUN_LIGHT_DISTANCE,
          sun.y * SUN_LIGHT_DISTANCE,
          sun.z * SUN_LIGHT_DISTANCE,
        ]}
        intensity={look.light.sun}
      />
      <WorldSurface look={look} />
      <SphereWalker
        controller={controller}
        surface={surface}
        jump={jump}
        input={input}
        look={look}
        cap={cap}
      />
      <SurfaceCamera surface={surface} jump={jump} />
      <Sky look={look} surface={surface} />
    </>
  );
}
