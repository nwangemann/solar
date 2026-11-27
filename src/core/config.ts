import type { ControllerParams } from './controller.ts';
import type { GaitParams } from './gait.ts';
import type { JumpParams } from './jump.ts';
import type { MarkerParams, SteeringParams } from './steering.ts';

/**
 * Tunable values. The character's are elemental's, copied unchanged (ADR 3): the figure must
 * look and move the same in both apps, and `figure.test.ts` pins its look.
 */
export const CONFIG = {
  character: {
    /** Body height (capsule, end to end) and radius, world units. */
    height: 0.62,
    radius: 0.2,
    /** Speed at which the walk cycle is fully blended in, units/s. */
    walkSpeed: 2.2,
    /** Distance per full walk cycle (two steps). */
    strideLength: 0.9,
    blendRate: 8,
    breathRate: 0.35,
    breathAmount: 0.025,
    bobHeight: 0.035,
    stepSquash: 0.04,
    footLift: 0.06,
    armSwing: 0.7,
    /**
     * Arm gestures (see `core/gait.ts`): holding something overhead (raise from hanging,
     * radians, π straight up; spread; blend rate 1/s), and arms up and out in a hop or fall.
     * The shoulders ride up `armReach` units with the arms fully raised.
     */
    holdRaise: 3.1,
    holdOut: 0.45,
    armReach: 0.09,
    holdRate: 6,
    airRaise: 2.45,
    airOut: 0.6,
    airRiseRate: 22,
    airSettleRate: 7,
    /** Controller (see `core/controller.ts`): top speed in units/s and the Shift fraction. */
    moveSpeed: 2.6,
    slowFactor: 0.4,
    /** Velocity response while keys are held and after release, 1/s. */
    accelRate: 7,
    decelRate: 9,
    /** Turn toward travel direction, 1/s. */
    turnRate: 12,
    /** Lean into turns: amount per (rad/s × units/s), cap in radians, response in 1/s. */
    leanAmount: 0.025,
    maxLean: 0.25,
    leanRate: 10,
    /** Soft edge of the walkable area (see `core/controller.ts`): band width, units, and push, units/s². */
    edgeBand: 0.6,
    edgePush: 6,
  } satisfies GaitParams & ControllerParams & { height: number; radius: number },
  jump: {
    /** Take-off speed, m/s, the same on every world: about 0.46 m high and 0.6 s on Earth. */
    takeoffSpeed: 3,
    /** Metres per world unit: the figure (0.62 units) stands about 1.2 m tall. */
    metresPerUnit: 2,
    /** Steering in the air, as a fraction of the ground's acceleration. */
    airControl: 0.35,
    /** A Space press this long before landing jumps again on touchdown, s. */
    bufferTime: 0.12,
    /** Landing squash on Earth and its cap (fractions of height), and the recovery rate, 1/s. */
    landSquash: 0.12,
    maxSquash: 0.25,
    squashRate: 9,
  } satisfies JumpParams,
  camera: {
    /** Vertical field of view on a world, degrees: wide enough to show the sky above the figure. */
    fov: 50,
    /**
     * Follow camera on a world: its angle above the figure's local horizon, degrees, and its
     * distance. `lookUp` tilts the view above the figure, degrees, so the horizon and the sky
     * (Earth from the Moon) are in view with the figure in the lower part of the screen.
     */
    pitch: 22,
    distance: 3.4,
    lookUp: 10,
    /** Height of the focus point above the figure's feet, and the follow rate, 1/s. */
    focusHeight: 0.4,
    followRate: 5,
  },
  /**
   * Tap-to-walk and the touch joystick (see `core/steering.ts`), elemental's values: stop and
   * slow-down distances along the surface, units; joystick travel to full speed, px, and its
   * dead zone as a fraction of it; the tap marker's pulse length, s, and held opacity.
   */
  steering: {
    arriveRadius: 0.06,
    slowRadius: 0.6,
    stickRadius: 48,
    stickDeadZone: 0.12,
    markerPulse: 0.45,
    markerOpacity: 0.45,
  } satisfies SteeringParams & MarkerParams,
} as const;
