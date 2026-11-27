import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, type RefObject } from 'react';
import type { ControllerState } from '../core/controller.ts';
import type { SurfaceState } from '../core/sphere.ts';
import { checkDue, createSettle, settle, whereabouts } from '../core/whereabouts.ts';

/** How often the words are rebuilt, and how long a new line must hold before it is read, s. */
const CHECK_S = 0.25;
const HOLD_S = 1;

/** Sets the line's text; a function, so the ref passed in is not mutated in place. */
function write(el: HTMLElement | null, text: string) {
  if (el) el.textContent = text;
}

/**
 * Writes where the figure is ("On Mars, near the equator, facing north", `core/whereabouts.ts`)
 * into the screen-reader status line, straight into the DOM (no React state): at once on
 * arrival, then each time it changes and holds for a second. Empties the line when the world
 * goes (the system view says where you are itself). Renders nothing.
 */
export function WhereaboutsProbe({
  surface,
  controller,
  where,
  line,
}: {
  surface: SurfaceState;
  controller: ControllerState;
  /** The world's name as it reads in a sentence: "Mars", "the Moon". */
  where: string;
  line: RefObject<HTMLElement | null>;
}) {
  const s = useMemo(() => createSettle(), []);
  useEffect(() => () => write(line.current, ''), [line]);
  useFrame(({ clock }) => {
    const now = clock.elapsedTime;
    if (!checkDue(s, now, CHECK_S)) return;
    const text = settle(s, whereabouts(where, surface, controller.heading), now, HOLD_S);
    if (text !== null) write(line.current, text);
  });
  return null;
}
