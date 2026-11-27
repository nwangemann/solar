import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import type { Group } from 'three';
import { CONFIG } from '../core/config.ts';
import { boxBounds, speedOf, stepController, type ControllerState } from '../core/controller.ts';
import { createMotion, updateMotion } from '../core/figure.ts';
import { createGait, stepGait } from '../core/gait.ts';
import { createIntent, moveIntent, type InputState } from '../core/input.ts';
import { Figure } from './Figure.tsx';

/** Longest frame step fed to the controller and gait, so a background tab does not jump. */
const MAX_DT = 0.1;
/** Frame priority: below the figure's and the default 0, so the camera follows this frame's position. */
export const WALKER_FRAME_PRIORITY = -1;

/**
 * The figure walking on the flat test ground: held keys drive `core/controller.ts` (speed,
 * heading, lean) and `core/gait.ts` (breathing, walk cycle), exactly as in elemental. A world's
 * curved surface replaces this walker once the figure walks on spheres.
 */
export function FlatWalker({
  controller,
  input,
  size,
}: {
  controller: ControllerState;
  input: InputState;
  /** Width and depth of the walkable square, world units. */
  size: number;
}) {
  const root = useRef<Group>(null);
  const intent = useMemo(() => createIntent(), []);
  const gait = useMemo(() => createGait(), []);
  const motion = useMemo(() => createMotion(), []);
  const bounds = useMemo(() => boxBounds(size, size, CONFIG.character.radius), [size]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, MAX_DT);
    const p = CONFIG.character;
    moveIntent(input, intent);
    stepController(controller, intent, dt, p, bounds);
    stepGait(gait, speedOf(controller), dt, p);
    updateMotion(motion, gait, p, controller.lean);
    if (root.current) {
      root.current.position.set(controller.x, 0, controller.z);
      root.current.rotation.y = controller.heading;
    }
  }, WALKER_FRAME_PRIORITY);

  return (
    <group ref={root} position={[controller.x, 0, controller.z]} rotation-y={controller.heading}>
      <Figure motion={motion} />
    </group>
  );
}
