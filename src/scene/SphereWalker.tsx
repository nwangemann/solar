import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Quaternion, Vector3, type Group } from 'three';
import { CONFIG } from '../core/config.ts';
import { speedOf, type ControllerParams, type ControllerState } from '../core/controller.ts';
import { createMotion, updateMotion } from '../core/figure.ts';
import { createGait, stepArms, stepGait } from '../core/gait.ts';
import { createIntent, moveIntent, takeJump, type InputState } from '../core/input.ts';
import { steer, type Stick, type WalkTarget } from '../core/steering.ts';
import { airLift, jumpNotice, requestJump, stepJump, type JumpState } from '../core/jump.ts';
import {
  clampToCap,
  frameQuaternion,
  stepSurfaceWalker,
  type SurfaceState,
  type Vec3,
} from '../core/sphere.ts';
import { gravityOf, nameInSentence, type WorldLook } from '../core/worlds.ts';
import { referenceWorld } from '../core/worldFacts.ts';
import { showNotice } from '../state/notice.ts';
import { previousWorld } from '../state/world.ts';
import { Figure } from './Figure.tsx';

/** Longest frame step fed to the controller and gait, so a background tab does not jump. */
const MAX_DT = 0.1;
/** Frame priority: below the figure's and the default 0, so the camera follows this frame's position. */
export const WALKER_FRAME_PRIORITY = -1;

const Y_AXIS = new Vector3(0, 1, 0);

/**
 * Arrivals whose first-jump note has been shown, by their surface state (made once per arrival
 * in Scene and kept while the system view is open), so leaving and reopening the world view
 * does not show it again.
 */
const jumpNoted = new WeakSet<SurfaceState>();

/**
 * The figure walking and jumping on a world: held keys drive `core/controller.ts` (speed,
 * heading, lean) in the body's tangent frame and `core/sphere.ts` carries it round the sphere;
 * Space jumps under the world's gravity (`core/jump.ts`), with less steering in the air;
 * `core/gait.ts` poses it as in elemental, arms up while airborne and a squash on landing.
 * The touch joystick and a tapped walk target steer it when no key is held.
 * Only the parent group is moved and turned; on a giant the figure stays on its platform. The
 * first jump after each arrival posts a note comparing it with the last world (at first, with
 * Earth; on Earth, with the Moon).
 */
export function SphereWalker({
  controller,
  surface,
  jump,
  input,
  stick,
  target,
  look,
  cap,
}: {
  controller: ControllerState;
  surface: SurfaceState;
  jump: JumpState;
  input: InputState;
  /** The touch joystick's deflection and the tapped walk target (`core/steering.ts`). */
  stick: Stick;
  target: WalkTarget;
  look: WorldLook;
  /** Keeps the figure within `maxAngle` radians of `centre` (a giant's platform), if given. */
  cap?: { centre: Vec3; maxAngle: number } | undefined;
}) {
  const root = useRef<Group>(null);
  const intent = useMemo(() => createIntent(), []);
  const gait = useMemo(() => createGait(), []);
  const motion = useMemo(() => createMotion(), []);
  const frame = useMemo(() => new Quaternion(), []);
  const heading = useMemo(() => new Quaternion(), []);
  const gravity = gravityOf(look.id);
  const airParams = useMemo<ControllerParams>(() => {
    const c = CONFIG.character;
    const k = CONFIG.jump.airControl;
    return { ...c, accelRate: c.accelRate * k, decelRate: c.decelRate * k };
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, MAX_DT);
    const p = CONFIG.character;
    moveIntent(input, intent);
    // Keys win over the joystick, which wins over a tapped walk target.
    steer(intent, stick, target, surface, CONFIG.steering);
    if (takeJump(input)) requestJump(jump, CONFIG.jump);
    stepSurfaceWalker(surface, controller, intent, dt, jump.airborne ? airParams : p);
    if (cap) clampToCap(surface, cap.centre, cap.maxAngle);
    stepJump(jump, gravity, dt, CONFIG.jump);
    if (jump.tookOff && !jumpNoted.has(surface)) {
      jumpNoted.add(surface);
      const ref = referenceWorld(look.id, previousWorld());
      showNotice(
        jumpNotice(
          { name: nameInSentence(look.id), gravity },
          { name: nameInSentence(ref), gravity: gravityOf(ref) },
        ),
      );
    }
    // Feet stop stepping in the air; the arms go up.
    stepGait(gait, jump.airborne ? 0 : speedOf(controller), dt, p);
    stepArms(gait, false, airLift(jump), dt, p);
    updateMotion(motion, gait, p, controller.lean, jump.squash);
    const g = root.current;
    if (!g) return;
    const r = surface.radius + jump.height;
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
