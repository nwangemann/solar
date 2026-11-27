import { useFrame } from '@react-three/fiber';

/** The User Timing mark set on the first frame the figure can walk; `npm run perf` reads it. */
export const FIRST_MOVE_MARK = 'solar:first-move';

let marked = false;

/**
 * Marks the first frame drawn on a world, from which keys, taps and the joystick move the
 * figure: a `performance` mark and `data-ready` on the canvas. Maps load behind plain spheres,
 * so they never hold this back. Once per page; renders nothing.
 */
export function FirstMove() {
  useFrame(({ gl }) => {
    if (marked) return;
    marked = true;
    performance.mark(FIRST_MOVE_MARK);
    gl.domElement.dataset.ready = '';
  });
  return null;
}
