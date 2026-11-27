import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Quaternion, Vector3, type Group } from 'three';
import { CONFIG } from '../core/config.ts';
import { speedOf, type ControllerParams, type ControllerState } from '../core/controller.ts';
import { createMotion, updateMotion } from '../core/figure.ts';
import { createGait, stepArms, stepGait } from '../core/gait.ts';
import { createIntent, moveIntent, takeJump, type InputState } from '../core/input.ts';
import { airLift, jumpNotice, requestJump, stepJump, type JumpState } from '../core/jump.ts';
import { frameQuaternion, stepSurfaceWalker, type SurfaceState } from '../core/sphere.ts';
import { gravityOf, nameInSentence, type WorldLook } from '../core/worlds.ts';
import { showNotice } from '../state/notice.ts';
import { Figure } from './Figure.tsx';

/** Longest frame step fed to the controller and gait, so a background tab does not jump. */
const MAX_DT = 0.1;
/** Frame priority: below the figure's and the default 0, so the camera follows this frame's position. */
export const WALKER_FRAME_PRIORITY = -1;

const Y_AXIS = new Vector3(0, 1, 0);

/** The world each first-jump note compares with, until travel gives a "last world". */
const REFERENCE_WORLD = 'earth';

/**
 * The figure walking and jumping on a world: held keys drive `core/controller.ts` (speed,
 * heading, lean) in the body's tangent frame and `core/sphere.ts` carries it round the sphere;
 * Space jumps under the world's gravity (`core/jump.ts`), with less steering in the air;
 * `core/gait.ts` poses it as in elemental, arms up while airborne and a squash on landing.
 * Only the parent group is moved and turned. The first jump on a world posts a note comparing
 * it with Earth.
 */
export function SphereWalker({
  controller,
  surface,
  jump,
  input,
  look,
}: {
  controller: ControllerState;
  surface: SurfaceState;
  jump: JumpState;
  input: InputState;
  look: WorldLook;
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
    stepJump(jump, gravity, dt, CONFIG.jump);
    if (jump.tookOff && !jumpedOn.current.has(look.id)) {
      jumpedOn.current.add(look.id);
      showNotice(
        jumpNotice(
          { name: nameInSentence(look.id), gravity },
          { name: nameInSentence(REFERENCE_WORLD), gravity: gravityOf(REFERENCE_WORLD) },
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
