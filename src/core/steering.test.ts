import { describe, expect, it } from 'vitest';
import { CONFIG } from './config.ts';
import { createController } from './controller.ts';
import { createIntent, type MoveIntent } from './input.ts';
import { createSurface, stepSurfaceWalker, type Vec3 } from './sphere.ts';
import {
  PULSE_GROWTH,
  TAP_MAX_PX,
  clampKnob,
  clampTargetToCap,
  createFloatingStick,
  createStick,
  createTapMarker,
  createWalkTarget,
  floatMove,
  floatPress,
  floatRelease,
  isTap,
  placeTapMarker,
  raySphere,
  setWalkTarget,
  steer,
  stepTapMarker,
  stickFromOffset,
  tapMarkerLook,
  targetDistance,
} from './steering.ts';

const P = CONFIG.steering;
const R = 6;
const unit = (x: number, y: number, z: number): Vec3 => {
  const l = Math.hypot(x, y, z);
  return { x: x / l, y: y / l, z: z / l };
};

describe('steer', () => {
  it('keys win and drop the walk target', () => {
    const s = createSurface(R);
    const t = createWalkTarget();
    setWalkTarget(t, unit(1, 1, 0));
    const intent: MoveIntent = { x: 0, z: -1, slow: false };
    steer(intent, { x: 1, z: 0 }, t, s, P);
    expect(intent).toMatchObject({ x: 0, z: -1 });
    expect(t.active).toBe(false);
  });

  it('a deflected joystick drives and drops the walk target', () => {
    const s = createSurface(R);
    const t = createWalkTarget();
    setWalkTarget(t, unit(1, 1, 0));
    const intent = steer(createIntent(), { x: 0.3, z: -0.5 }, t, s, P);
    expect(intent).toMatchObject({ x: 0.3, z: -0.5 });
    expect(t.active).toBe(false);
  });

  it('heads for the target in the tangent frame, at full speed when far', () => {
    // At the top, frame x is world +x and frame z world +z.
    const s = createSurface(R);
    const t = createWalkTarget();
    setWalkTarget(t, unit(1, 1, 0));
    const intent = steer(createIntent(), createStick(), t, s, P);
    expect(intent.x).toBeCloseTo(1, 12);
    expect(intent.z).toBeCloseTo(0, 12);
    setWalkTarget(t, unit(0, 1, -1));
    steer(createIntent(), createStick(), t, s, P);
    const ahead = steer(createIntent(), createStick(), t, s, P);
    expect(ahead.z).toBeCloseTo(-1, 12);
  });

  it('walks a figure onto a target a quarter of the way round and stops there', () => {
    const s = createSurface(R);
    const c = createController(0, 0);
    const t = createWalkTarget();
    setWalkTarget(t, unit(1, 0.2, -0.6));
    const stick = createStick();
    const intent = createIntent();
    let steps = 0;
    while (t.active && steps < 2000) {
      intent.x = 0;
      intent.z = 0;
      steer(intent, stick, t, s, P);
      stepSurfaceWalker(s, c, intent, 1 / 60, CONFIG.character);
      steps++;
    }
    expect(t.active).toBe(false);
    expect(targetDistance(s, t)).toBeLessThanOrEqual(P.arriveRadius);
    // Close to the straight-line time: well under twice the time at full speed.
    const fullSpeed = (Math.acos(unit(1, 0.2, -0.6).y) * R) / CONFIG.character.moveSpeed;
    expect(steps / 60).toBeLessThan(fullSpeed * 2);
  });

  it('slows inside slowRadius', () => {
    const s = createSurface(R);
    const t = createWalkTarget();
    const a = (P.slowRadius / 2 / R) as number;
    setWalkTarget(t, { x: Math.sin(a), y: Math.cos(a), z: 0 });
    const intent = steer(createIntent(), createStick(), t, s, P);
    expect(intent.x).toBeCloseTo(0.5, 6);
  });

  it('walks ahead toward a target straight through the world', () => {
    const s = createSurface(R);
    const t = createWalkTarget();
    setWalkTarget(t, { x: 0, y: -1, z: 0 });
    const intent = steer(createIntent(), createStick(), t, s, P);
    expect(intent).toMatchObject({ x: 0, z: -1 });
  });
});

describe('raySphere', () => {
  it('hits the near side from outside', () => {
    const out = { x: 0, y: 0, z: 0 };
    expect(raySphere({ x: 0, y: 10, z: 0 }, { x: 0, y: -1, z: 0 }, R, out)).toBe(true);
    expect(out.y).toBeCloseTo(R, 12);
  });

  it('misses the sky and spheres behind', () => {
    const out = { x: 0, y: 0, z: 0 };
    expect(raySphere({ x: 0, y: 10, z: 0 }, { x: 1, y: 0, z: 0 }, R, out)).toBe(false);
    expect(raySphere({ x: 0, y: 10, z: 0 }, { x: 0, y: 1, z: 0 }, R, out)).toBe(false);
  });
});

describe('clampTargetToCap', () => {
  it('moves a target past the edge onto the edge, toward the centre', () => {
    const t = createWalkTarget();
    setWalkTarget(t, unit(1, 1, 0));
    const centre = { x: 0, y: 1, z: 0 };
    clampTargetToCap(t, centre, 0.2);
    expect(Math.acos(t.y)).toBeCloseTo(0.2, 9);
    expect(t.z).toBeCloseTo(0, 12);
    expect(t.x).toBeGreaterThan(0);
  });

  it('leaves a target inside alone', () => {
    const t = createWalkTarget();
    setWalkTarget(t, unit(0.1, 1, 0));
    const before = { ...t };
    clampTargetToCap(t, { x: 0, y: 1, z: 0 }, 0.5);
    expect(t).toEqual(before);
  });
});

describe('joystick (as in elemental)', () => {
  it('has a dead zone and caps at full deflection', () => {
    const out = createStick();
    expect(stickFromOffset(3, 0, P, out)).toEqual({ x: 0, z: 0 });
    stickFromOffset(0, -P.stickRadius * 3, P, out);
    expect(out.x).toBeCloseTo(0, 12);
    expect(out.z).toBeCloseTo(-1, 12);
    expect(clampKnob(0, 100, 48, out)).toEqual({ x: 0, z: 48 });
  });

  it('a floating stick engages only past the tap threshold', () => {
    const f = createFloatingStick();
    const out = createStick();
    floatPress(f, 1, 100, 100, 1, out);
    expect(floatMove(f, 1, 100 + TAP_MAX_PX - 1, 100, P, out)).toBe(false);
    expect(floatMove(f, 1, 100, 100 - P.stickRadius, P, out)).toBe(true);
    expect(out.z).toBeCloseTo(-1, 12);
    expect(floatRelease(f, 1, out)).toBe(true);
    expect(out).toEqual({ x: 0, z: 0 });
  });

  it('a second finger cancels it', () => {
    const f = createFloatingStick();
    const out = createStick();
    floatPress(f, 1, 0, 0, 1, out);
    floatMove(f, 1, 40, 0, P, out);
    expect(floatPress(f, 2, 50, 50, 2, out)).toBe(true);
    expect(out).toEqual({ x: 0, z: 0 });
  });

  it('a tap is short and still', () => {
    expect(isTap(200, 4)).toBe(true);
    expect(isTap(800, 0)).toBe(false);
    expect(isTap(100, 30)).toBe(false);
  });
});

describe('tap marker', () => {
  it('lives while its target is active and pulses down to its held look', () => {
    const t = createWalkTarget();
    const m = createTapMarker();
    setWalkTarget(t, unit(1, 1, 0));
    placeTapMarker(m, t);
    expect(stepTapMarker(m, t, 0.1)).toBe(true);
    const look = { scale: 0, opacity: 0 };
    expect(tapMarkerLook(0, P, false, look).scale).toBeCloseTo(1 + PULSE_GROWTH, 12);
    expect(tapMarkerLook(P.markerPulse, P, false, look)).toEqual({
      scale: 1,
      opacity: P.markerOpacity,
    });
    expect(tapMarkerLook(0, P, true, look).scale).toBe(1);
    setWalkTarget(t, unit(0, 1, 1));
    expect(stepTapMarker(m, t, 0.1)).toBe(false);
  });
});
