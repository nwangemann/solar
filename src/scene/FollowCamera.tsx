import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import { Vector3 } from 'three';
import { CONFIG } from '../core/config.ts';
import type { ControllerState } from '../core/controller.ts';
import { damp } from '../core/damp.ts';

/**
 * A plain follow camera for the flat test ground: it looks down at the figure from a fixed
 * angle and eases after it. The camera for walking on a world replaces it.
 */
export function FollowCamera({ controller }: { controller: ControllerState }) {
  const focus = useMemo(() => new Vector3(controller.x, 0, controller.z), [controller]);
  useFrame(({ camera }, delta) => {
    const c = CONFIG.camera;
    const dt = Math.min(delta, 0.1);
    focus.set(
      damp(focus.x, controller.x, c.followRate, dt),
      c.focusHeight,
      damp(focus.z, controller.z, c.followRate, dt),
    );
    const pitch = (c.pitch * Math.PI) / 180;
    camera.position.set(
      focus.x,
      focus.y + Math.sin(pitch) * c.distance,
      focus.z + Math.cos(pitch) * c.distance,
    );
    camera.lookAt(focus);
  });
  return null;
}
