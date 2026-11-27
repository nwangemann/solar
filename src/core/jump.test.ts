import { describe, expect, it } from 'vitest';
import { bodyById } from './bodies/index.ts';
import { CONFIG } from './config.ts';
import {
  airLift,
  airTime,
  createJump,
  jumpHeightM,
  jumpNotice,
  requestJump,
  stepJump,
  type JumpParams,
} from './jump.ts';

const P: JumpParams = CONFIG.jump;
const g = (id: Parameters<typeof bodyById>[0]) => bodyById(id)!.gravityMS2;

/** Jumps once at `fps` and records the peak height (units) and the flight time (s). */
function fly(gravity: number, fps = 60) {
  const s = createJump();
  requestJump(s, P);
  let peak = 0;
  let t = 0;
  stepJump(s, gravity, 1 / fps, P);
  expect(s.tookOff).toBe(true);
  while (s.airborne) {
    stepJump(s, gravity, 1 / fps, P);
    t += 1 / fps;
    peak = Math.max(peak, s.height);
    if (t > 60) throw new Error('never landed');
  }
  return { peak, time: t, state: s };
}

const squash = (id: Parameters<typeof bodyById>[0]) => fly(g(id)).state.squash;

describe('jump physics', () => {
  it('matches the analytic height and flight time, at any frame rate', () => {
    for (const fps of [30, 60, 144]) {
      const { peak, time } = fly(9.8, fps);
      expect(peak * P.metresPerUnit).toBeCloseTo(jumpHeightM(9.8, P), 2);
      expect(Math.abs(time - airTime(9.8, P))).toBeLessThanOrEqual(1 / fps + 1e-9);
    }
  });

  it('is a small hop on Earth, well under the figure’s height', () => {
    const heightUnits = jumpHeightM(g('earth'), P) / P.metresPerUnit;
    expect(heightUnits).toBeGreaterThan(0.15);
    expect(heightUnits).toBeLessThan(CONFIG.character.height * 0.5);
    expect(airTime(g('earth'), P)).toBeLessThan(0.8);
  });

  it('goes about 6× higher and longer on the Moon, from the data', () => {
    const ratio = jumpHeightM(g('moon'), P) / jumpHeightM(g('earth'), P);
    expect(ratio).toBeCloseTo(g('earth') / g('moon'), 9);
    expect(ratio).toBeGreaterThan(5.5);
    expect(ratio).toBeLessThan(6.5);
    expect(airTime(g('moon'), P) / airTime(g('earth'), P)).toBeCloseTo(ratio, 9);
  });

  it('lands harder (more squash) where gravity is stronger, within a cap', () => {
    expect(squash('jupiter')).toBeGreaterThan(squash('earth'));
    expect(squash('earth')).toBeGreaterThan(squash('moon'));
    expect(squash('sun')).toBeLessThanOrEqual(P.maxSquash);
  });

  it('recovers from the squash on the ground', () => {
    const { state } = fly(9.8);
    for (let i = 0; i < 120; i++) stepJump(state, 9.8, 1 / 60, P);
    expect(state.squash).toBeLessThan(0.001);
  });
});

describe('jump input', () => {
  it('ignores a press made long before landing', () => {
    const s = createJump();
    requestJump(s, P);
    stepJump(s, 9.8, 1 / 60, P);
    // Press near the peak: the buffer runs out before touchdown, so no second jump.
    while (s.velocity > 0) stepJump(s, 9.8, 1 / 60, P);
    requestJump(s, P);
    let takeOffs = 0;
    for (let i = 0; i < 120; i++) {
      stepJump(s, 9.8, 1 / 60, P);
      if (s.tookOff) takeOffs++;
    }
    expect(takeOffs).toBe(0);
    expect(s.airborne).toBe(false);
  });

  it('jumps again on touchdown after a press just before landing', () => {
    const s = createJump();
    requestJump(s, P);
    stepJump(s, 9.8, 1 / 60, P);
    while (!(s.velocity < 0 && s.height < 0.05)) stepJump(s, 9.8, 1 / 60, P);
    requestJump(s, P);
    do stepJump(s, 9.8, 1 / 60, P);
    while (!s.landed);
    expect(s.tookOff).toBe(true);
    expect(s.airborne).toBe(true);
  });

  it('lifts the arms only in the air', () => {
    const s = createJump();
    expect(airLift(s)).toBe(0);
    requestJump(s, P);
    stepJump(s, 1.6, 1 / 60, P);
    expect(airLift(s)).toBe(1);
  });

  it('ignores a stopped clock and missing gravity', () => {
    const s = createJump();
    requestJump(s, P);
    stepJump(s, 9.8, 0, P);
    stepJump(s, 0, 1 / 60, P);
    expect(s.airborne).toBe(false);
  });
});

describe('jumpNotice', () => {
  const earth = { name: 'Earth', gravity: g('earth') };
  const moon = { name: 'the Moon', gravity: g('moon') };

  it('compares the Moon with Earth, with units and source', () => {
    expect(jumpNotice(moon, earth)).toBe(
      "On the Moon you jump 6.1× as high as on Earth and stay up 6.1× as long. Gravity here is 1.6 m/s², 0.16× Earth's (NASA).",
    );
  });

  it('says so when the worlds are about the same', () => {
    expect(jumpNotice({ name: 'Venus', gravity: 8.9 }, { name: 'Venus', gravity: 8.9 })).toBe(
      'On Venus you jump about as high as on Venus. Gravity here is 8.9 m/s² (NASA).',
    );
  });

  it('handles a heavier world and a name ending in s', () => {
    expect(jumpNotice({ name: 'Mars', gravity: 3.7 }, { name: 'Venus', gravity: 8.9 })).toContain(
      "0.42× Venus' (NASA)",
    );
    expect(jumpNotice({ name: 'Jupiter', gravity: 23.1 }, earth)).toContain('0.42× as high');
  });
});
