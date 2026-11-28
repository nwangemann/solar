import { describe, expect, it } from 'vitest';
import {
  ORBIT_LIMITS,
  ORBIT_SNAP,
  createOrbit,
  fitDistance,
  fitOrbit,
  orbitEye,
  stepOrbit,
  turnOrbit,
  zoomOrbit,
} from './orbit.ts';

describe('orbit camera', () => {
  it('sits at its distance from the target, above it by the pitch', () => {
    const s = createOrbit(0, Math.PI / 6, 100);
    const eye = orbitEye(s, { x: 1, y: 2, z: 3 }, { x: 0, y: 0, z: 0 });
    expect(Math.hypot(eye.x - 1, eye.y - 2, eye.z - 3)).toBeCloseTo(100, 9);
    expect(eye.y - 2).toBeCloseTo(50, 9);
  });

  it('keeps pitch and distance within limits', () => {
    const s = createOrbit(0, 0.5, 100);
    turnOrbit(s, 0, 10);
    expect(s.goalPitch).toBe(ORBIT_LIMITS.maxPitch);
    turnOrbit(s, 0, -10);
    expect(s.goalPitch).toBe(ORBIT_LIMITS.minPitch);
    zoomOrbit(s, 1e-6);
    expect(s.goalDistance).toBe(ORBIT_LIMITS.minDistance);
    zoomOrbit(s, 1e6);
    expect(s.goalDistance).toBe(ORBIT_LIMITS.maxDistance);
  });

  it('reframes to a new distance within limits, eased like a zoom', () => {
    const s = createOrbit(0, 0.5, 100);
    fitOrbit(s, 150);
    expect(s.goalDistance).toBe(150);
    expect(s.distance).toBe(100);
    fitOrbit(s, 1e6);
    expect(s.goalDistance).toBe(ORBIT_LIMITS.maxDistance);
  });

  it('eases to the goal the same at 30 and 120 fps', () => {
    const a = createOrbit(0, 0.5, 100);
    const b = createOrbit(0, 0.5, 100);
    for (const s of [a, b]) {
      turnOrbit(s, 1, 0.3);
      zoomOrbit(s, 0.5);
    }
    for (let i = 0; i < 15; i++) stepOrbit(a, 1 / 30);
    for (let i = 0; i < 60; i++) stepOrbit(b, 1 / 120);
    expect(a.yaw).toBeCloseTo(b.yaw, 9);
    expect(a.distance).toBeCloseTo(b.distance, 9);
    for (let i = 0; i < 300; i++) stepOrbit(a, 1 / 60);
    expect(a.yaw).toBeCloseTo(1, 6);
    expect(a.distance).toBeCloseTo(50, 4);
  });

  it('goes straight to its goal without easing under reduced motion', () => {
    const s = createOrbit(0, 0.5, 100);
    turnOrbit(s, 1, 0.3);
    zoomOrbit(s, 0.5);
    stepOrbit(s, 1 / 60, ORBIT_SNAP);
    expect(s.yaw).toBe(1);
    expect(s.pitch).toBeCloseTo(0.8, 12);
    expect(s.distance).toBeCloseTo(50, 9);
  });

  it('fits a whole tilted orbit on screen, near side included', () => {
    const pitch = (35 * Math.PI) / 180;
    for (const aspect of [16 / 9, 1, 375 / 812]) {
      const d = fitDistance(100, pitch, 50, aspect);
      const tanV = Math.tan((50 * Math.PI) / 360);
      let worst = 0;
      for (let i = 0; i < 360; i++) {
        const a = (i * Math.PI) / 180;
        const x = 100 * Math.cos(a);
        const z = 100 * Math.sin(a);
        const depth = d - z * Math.cos(pitch);
        const sy = -z * Math.sin(pitch);
        worst = Math.max(
          worst,
          Math.abs(x) / (tanV * aspect * depth),
          Math.abs(sy) / (tanV * depth),
        );
      }
      // Fills the narrower side to within a degree's sampling, never past it.
      expect(worst).toBeLessThanOrEqual(1.001);
      expect(worst).toBeGreaterThan(0.98);
    }
  });

  it('stands further back for a portrait screen', () => {
    const pitch = (35 * Math.PI) / 180;
    expect(fitDistance(100, pitch, 50, 375 / 812)).toBeGreaterThan(
      fitDistance(100, pitch, 50, 16 / 9),
    );
  });
});
