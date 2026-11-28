import { useFrame } from '@react-three/fiber';
import type { RefObject } from 'react';
import { speedOf, type ControllerState } from '../core/controller.ts';
import type { JumpState } from '../core/jump.ts';

/** Set for the rest of the visit once the figure has moved, so the hint never comes back. */
const WALKED_KEY = 'solar:walked';
/** Speed (units/s) that counts as a first step: past standing still, well below a walk. */
const STEP_SPEED = 0.05;

function readWalked(): boolean {
  try {
    return sessionStorage.getItem(WALKED_KEY) === '1';
  } catch {
    return false;
  }
}

let walked = readWalked();

function markWalked() {
  walked = true;
  try {
    sessionStorage.setItem(WALKED_KEY, '1');
  } catch {
    // Storage can be off (private mode, blocked): the hint then hides for this page only.
  }
}

/**
 * The first-visit hint over a world: how to walk and jump, in keyboard or touch words (the
 * stylesheet shows the one that fits the device). It appears a moment after the world does and
 * fades on the first step or jump (`FirstStepProbe`), then stays away for the visit. Hidden from
 * screen readers, since the scene's own label already says how to walk.
 */
export function WalkHint({ hint }: { hint: RefObject<HTMLParagraphElement | null> }) {
  if (walked) return null;
  return (
    <p ref={hint} className="walk-hint" aria-hidden="true">
      <span className="walk-hint-keys">
        <kbd>←</kbd>
        <kbd>↑</kbd>
        <kbd>→</kbd>
        <kbd>↓</kbd> or <kbd>W</kbd>
        <kbd>A</kbd>
        <kbd>S</kbd>
        <kbd>D</kbd> to walk · <kbd>Space</kbd> to jump · <kbd>M</kbd> for the solar system
      </span>
      <span className="walk-hint-touch">Tap the ground to walk there, or drag to steer</span>
    </p>
  );
}

/**
 * Watches the figure each frame and fades the hint the first time it steps or jumps. Writes
 * straight to the element (no React state). Renders nothing.
 */
export function FirstStepProbe({
  controller,
  jump,
  hint,
}: {
  controller: ControllerState;
  jump: JumpState;
  hint: RefObject<HTMLParagraphElement | null>;
}) {
  useFrame(() => {
    if (walked) return;
    if (speedOf(controller) < STEP_SPEED && !jump.tookOff) return;
    markWalked();
    hint.current?.setAttribute('data-gone', '');
  });
  return null;
}
