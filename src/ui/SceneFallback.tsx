import { useEffect, useSyncExternalStore } from 'react';
import { nameInSentence } from '../core/worlds.ts';
import { arrive, currentTrip, subscribeTrip } from '../state/travel.ts';
import { currentWorld, subscribeWorld } from '../state/world.ts';

/**
 * What shows when the 3D scene cannot be drawn (`SceneBoundary`). It says so, keeps the panel
 * on the linked world (or Earth), and does the system view's job for trips: a world chosen in
 * the explorer is landed on at once, so its panel opens. The status line says which world the
 * panel is about. A lazy chunk of its own.
 */
export default function SceneFallback() {
  const id = useSyncExternalStore(subscribeWorld, currentWorld);
  useEffect(() => {
    const land = () => {
      const trip = currentTrip();
      // After the pick has finished, so the trip's own listeners have seen it start.
      if (trip) queueMicrotask(() => arrive(trip.id));
    };
    land();
    return subscribeTrip(land);
  }, []);

  const where = nameInSentence(id);
  return (
    <>
      <p className="scene-fallback" role="alert">
        This browser couldn't start 3D graphics (WebGL), so the worlds can't be drawn. Every world's
        data is still here: use Find a world to choose one and read its panel.
      </p>
      <p id="whereabouts" className="visually-hidden" aria-live="polite">
        On {where}
      </p>
    </>
  );
}
