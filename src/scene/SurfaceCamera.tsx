import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import { Quaternion, Vector3 } from 'three';
import { CONFIG } from '../core/config.ts';
import { damp } from '../core/damp.ts';
import type { JumpState } from '../core/jump.ts';
import { frameQuaternion, surfacePosition, type SurfaceState } from '../core/sphere.ts';

const X_AXIS = new Vector3(1, 0, 0);
/** After the walker (−1) and figure (−0.5), before the sky (0), which centres on the camera. */
export const CAMERA_FRAME_PRIORITY = -0.25;

/**
 * Follow camera on a world, with the surface as "down": it keeps the walker's tangent frame
 * (eased), sits behind and above the figure in it at the configured pitch and distance, and
 * looks `lookUp` degrees above the figure, so the horizon and the sky are in view. Because the camera holds the frame the
 * controller runs in, "forward" on the keys is always away from the viewer, as on flat ground.
 */
export function SurfaceCamera({ surface, jump }: { surface: SurfaceState; jump: JumpState }) {
  const c = CONFIG.camera;
  const state = useMemo(() => {
    const frame = new Quaternion();
    frameQuaternion(surface, frame);
    const focus = new Vector3();
    surfacePosition(surface, focus, c.focusHeight);
    const pitch = (c.pitch * Math.PI) / 180;
    return {
      frame,
      focus,
      target: new Quaternion(),
      targetFocus: new Vector3(),
      offset: new Vector3(0, Math.sin(pitch) * c.distance, Math.cos(pitch) * c.distance),
      look: new Quaternion().setFromAxisAngle(X_AXIS, -pitch + (c.lookUp * Math.PI) / 180),
      scratch: new Vector3(),
    };
  }, [surface, c]);

  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.1);
    const s = state;
    frameQuaternion(surface, s.target);
    s.frame.slerp(s.target, 1 - Math.exp(-c.followRate * dt));
    // Follow half a jump's height: the figure visibly rises, and stays in view on the Moon.
    surfacePosition(surface, s.targetFocus, c.focusHeight + jump.height * 0.5);
    s.focus.set(
      damp(s.focus.x, s.targetFocus.x, c.followRate, dt),
      damp(s.focus.y, s.targetFocus.y, c.followRate, dt),
      damp(s.focus.z, s.targetFocus.z, c.followRate, dt),
    );
    s.scratch.copy(s.offset).applyQuaternion(s.frame);
    camera.position.copy(s.focus).add(s.scratch);
    camera.quaternion.multiplyQuaternions(s.frame, s.look);
  }, CAMERA_FRAME_PRIORITY);
  return null;
}
