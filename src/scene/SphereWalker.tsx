import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Quaternion, Vector3, type Group } from 'three';
import { CONFIG } from '../core/config.ts';
import { speedOf, type ControllerState } from '../core/controller.ts';
import { createMotion, updateMotion } from '../core/figure.ts';
import { createGait, stepGait } from '../core/gait.ts';
import { createIntent, moveIntent, type InputState } from '../core/input.ts';
import { frameQuaternion, stepSurfaceWalker, type SurfaceState } from '../core/sphere.ts';
import { Figure } from './Figure.tsx';

/** Longest frame step fed to the controller and gait, so a background tab does not jump. */
const MAX_DT = 0.1;
/** Frame priority: below the figure's and the default 0, so the camera follows this frame's position. */
export const WALKER_FRAME_PRIORITY = -1;

const Y_AXIS = new Vector3(0, 1, 0);

/**
 * The figure walking on a world: held keys drive `core/controller.ts` (speed, heading, lean) in
 * the body's tangent frame and `core/sphere.ts` carries it round the sphere; `core/gait.ts`
 * poses it as in elemental. Only the parent group is moved and turned: feet at the surface,
 * up along the surface normal, then the controller's heading about that up.
 */
export function SphereWalker({
  controller,
  surface,
  input,
}: {
  controller: ControllerState;
  surface: SurfaceState;
  input: InputState;
}) {
  const root = useRef<Group>(null);
  const intent = useMemo(() => createIntent(), []);
  const gait = useMemo(() => createGait(), []);
  const motion = useMemo(() => createMotion(), []);
  const frame = useMemo(() => new Quaternion(), []);
  const heading = useMemo(() => new Quaternion(), []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, MAX_DT);
    const p = CONFIG.character;
    moveIntent(input, intent);
    stepSurfaceWalker(surface, controller, intent, dt, p);
    stepGait(gait, speedOf(controller), dt, p);
    updateMotion(motion, gait, p, controller.lean);
    const g = root.current;
    if (!g) return;
    const r = surface.radius;
    g.position.set(surface.up.x * r, surface.up.y * r, surface.up.z * r);
    frameQuaternion(surface, frame);
    heading.setFromAxisAngle(Y_AXIS, controller.heading);
    g.quaternion.multiplyQuaternions(frame, heading);
  }, WALKER_FRAME_PRIORITY);

  return (
    <group ref={root}>
      <Figure motion={motion} />
    </group>
  );
}
