import { Canvas } from '@react-three/fiber';
import { Suspense, lazy, useEffect, useMemo, useSyncExternalStore } from 'react';
import { CONFIG } from '../core/config.ts';
import { createController } from '../core/controller.ts';
import { createJump } from '../core/jump.ts';
import type { InputState } from '../core/input.ts';
import { createSurface } from '../core/sphere.ts';
import {
  PLATFORM_WALK_RADIUS,
  WORLDS,
  nameInSentence,
  walkRadius,
  type WorldLook,
} from '../core/worlds.ts';
import { currentView, setView, subscribeView, systemDate, toggleView } from '../state/view.ts';
import { currentWorld, subscribeWorld } from '../state/world.ts';
import { Sky } from './Sky.tsx';
import { SphereWalker } from './SphereWalker.tsx';
import { SurfaceCamera } from './SurfaceCamera.tsx';
import { WorldSurface } from './WorldSurface.tsx';
import { isTextEntry, useKeyboardInput } from './useKeyboardInput.ts';

// The system view and astronomy-engine load on first use (ADR 8).
const SystemView = lazy(() => import('./SystemView.tsx'));

/** Distance of the Sun light from the centre; only its direction matters. */
const SUN_LIGHT_DISTANCE = 20;

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * The 3D scene: the figure on the world the address names (`#/mars`, the Moon by default), lit
 * from the Sun's direction, under its sky; or, after M, the system view with every body where
 * it is today. Only the current world's maps are requested; a new world or view rebuilds the
 * subtree, the canvas stays.
 */
export function Scene() {
  const id = useSyncExternalStore(subscribeWorld, currentWorld);
  const view = useSyncExternalStore(subscribeView, currentView);
  const look: WorldLook = WORLDS[id];
  const input = useKeyboardInput();
  useViewKeys();
  const where = capitalise(`on ${nameInSentence(id)}`);
  return (
    <>
      <Canvas
        className="scene"
        dpr={[1, 2]}
        camera={{ fov: CONFIG.camera.fov, near: 0.05, far: 1000 }}
        id="scene"
        tabIndex={0}
        role="application"
        aria-roledescription={view === 'system' ? 'solar system' : 'world'}
        aria-label={
          view === 'system'
            ? `The solar system today, not to scale; you are on ${nameInSentence(id)}. Drag or use the arrow keys to turn, the wheel or + and − to zoom, M or Escape to go back.`
            : `${where}. Walk with W A S D or the arrow keys, hold Shift to walk slowly, press Space to jump, M for the solar system.`
        }
      >
        {view === 'system' ? (
          <Suspense fallback={null}>
            <SystemView input={input} here={id} />
          </Suspense>
        ) : (
          <World key={id} look={look} input={input} />
        )}
      </Canvas>
      <ViewHud view={view} where={nameInSentence(id)} />
    </>
  );
}

/** M switches between the world and the system view; Escape leaves the system view. */
function useViewKeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTextEntry(e.target) || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.code === 'KeyM') toggleView();
      else if (e.code === 'Escape') setView('world');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/** The view switch, and in the system view what it shows and that it is not to scale. */
function ViewHud({ view, where }: { view: 'world' | 'system'; where: string }) {
  return (
    <div className="view-hud">
      <button type="button" onClick={toggleView} aria-keyshortcuts="M">
        {view === 'system' ? `Back to ${where}` : 'Solar system'}
        <kbd>M</kbd>
      </button>
      {view === 'system' && (
        <p>
          Positions for {DATE.format(systemDate())}. Not to scale: distances compressed, worlds
          enlarged.
        </p>
      )}
    </div>
  );
}

/** One world: its lights, ground, the figure, the camera and the sky. */
function World({ look, input }: { look: WorldLook; input: InputState }) {
  const controller = useMemo(() => createController(0, 0), []);
  const jump = useMemo(() => createJump(), []);
  const surface = useMemo(
    () => createSurface(walkRadius(look), look.spawn.up, look.spawn.towardZ),
    [look],
  );
  const cap = useMemo(
    () =>
      look.ground === 'platform'
        ? { centre: look.spawn.up, maxAngle: PLATFORM_WALK_RADIUS / walkRadius(look) }
        : undefined,
    [look],
  );
  const sun = look.sunDirection;
  return (
    <>
      <ambientLight intensity={look.light.ambient} color={look.light.ambientColor} />
      <directionalLight
        position={[
          sun.x * SUN_LIGHT_DISTANCE,
          sun.y * SUN_LIGHT_DISTANCE,
          sun.z * SUN_LIGHT_DISTANCE,
        ]}
        intensity={look.light.sun}
      />
      <WorldSurface look={look} />
      <SphereWalker
        controller={controller}
        surface={surface}
        jump={jump}
        input={input}
        look={look}
        cap={cap}
      />
      <SurfaceCamera surface={surface} jump={jump} />
      <Sky look={look} surface={surface} />
    </>
  );
}
