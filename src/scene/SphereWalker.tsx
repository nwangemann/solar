import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Quaternion, Vector3, type Group } from 'three';
import { CONFIG } from '../core/config.ts';
import { speedOf, type ControllerParams, type ControllerState } from '../core/controller.ts';
import { createMotion, updateMotion } from '../core/figure.ts';
import { createGait, stepArms, stepGait } from '../core/gait.ts';
import { createIntent, moveIntent, takeJump, type InputState } from '../core/input.ts';
import { airLift, jumpNotice, requestJump, stepJump, type JumpState } from '../core/jump.ts';
import {
  clampToCap,
  frameQuaternion,
  stepSurfaceWalker,
  type SurfaceState,
  type Vec3,
} from '../core/sphere.ts';
import type { BodyId } from '../core/bodies/index.ts';
import { gravityOf, nameInSentence, type WorldLook } from '../core/worlds.ts';
import { showNotice } from '../state/notice.ts';
import { previousWorld } from '../state/world.ts';
import { Figure } from './Figure.tsx';

/** Longest frame step fed to the controller and gait, so a background tab does not jump. */
const MAX_DT = 0.1;
/** Frame priority: below the figure's and the default 0, so the camera follows this frame's position. */
export const WALKER_FRAME_PRIORITY = -1;

const Y_AXIS = new Vector3(0, 1, 0);

/** The world a first-jump note compares with: the last world, else Earth (on Earth, the Moon). */
function referenceWorld(id: BodyId): BodyId {
  const last = previousWorld();
  if (last && last !== id) return last;
  return id === 'earth' ? 'moon' : 'earth';
}

/**
 * The figure walking and jumping on a world: held keys drive `core/controller.ts` (speed,
 * heading, lean) in the body's tangent frame and `core/sphere.ts` carries it round the sphere;
 * Space jumps under the world's gravity (`core/jump.ts`), with less steering in the air;
 * `core/gait.ts` poses it as in elemental, arms up while airborne and a squash on landing.
 * Only the parent group is moved and turned; on a giant the figure stays on its platform. The
 * first jump on a world posts a note comparing it with the last world (at first, with Earth;
 * on Earth, with the Moon).
 */
export function SphereWalker({
  controller,
  surface,
  jump,
  input,
  look,
  cap,
}: {
  controller: ControllerState;
  surface: SurfaceState;
  jump: JumpState;
  input: InputState;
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
  /** Worlds where the first-jump note has been shown. */
  const jumpedOn = useRef(new Set<string>());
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
    if (takeJump(input)) requestJump(jump, CONFIG.jump);
    stepSurfaceWalker(surface, controller, intent, dt, jump.airborne ? airParams : p);
    if (cap) clampToCap(surface, cap.centre, cap.maxAngle);
    stepJump(jump, gravity, dt, CONFIG.jump);
    if (jump.tookOff && !jumpedOn.current.has(look.id)) {
      jumpedOn.current.add(look.id);
      const ref = referenceWorld(look.id);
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
