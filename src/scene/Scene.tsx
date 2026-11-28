import { Canvas } from '@react-three/fiber';
import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type RefObject,
} from 'react';
import { CONFIG } from '../core/config.ts';
import { createController } from '../core/controller.ts';
import { createJump, type JumpState } from '../core/jump.ts';
import type { InputState } from '../core/input.ts';
import { createSurface } from '../core/sphere.ts';
import { createStick, createWalkTarget, type Stick } from '../core/steering.ts';
import { neighbourWorld } from '../core/explore.ts';
import { TRAVEL, dropVelocity } from '../core/travel.ts';
import {
  PLATFORM_WALK_RADIUS,
  WORLDS,
  WORLD_IDS,
  gravityOf,
  nameInSentence,
  walkRadius,
  type WorldId,
  type WorldLook,
} from '../core/worlds.ts';
import { bodyById, type BodyId } from '../core/bodies/index.ts';
import {
  currentTrip,
  leaveSystem,
  pickWorld,
  subscribeTrip,
  takeDrop,
  travelTo,
} from '../state/travel.ts';
import { currentView, setView, subscribeView, systemDate } from '../state/view.ts';
import { currentWorld, subscribeWorld } from '../state/world.ts';
import { FirstMove } from './FirstMove.tsx';
import { Joystick } from './Joystick.tsx';
import { registerLabel } from './labels.ts';
import { PerfProbe, type PerfReport } from './PerfProbe.tsx';
import { QualityGovernor } from './QualityGovernor.tsx';
import { Sky } from './Sky.tsx';
import { SphereWalker } from './SphereWalker.tsx';
import { SurfaceCamera } from './SurfaceCamera.tsx';
import { TapToWalk } from './TapToWalk.tsx';
import { FirstStepProbe, WalkHint } from './WalkHint.tsx';
import { WhereaboutsProbe } from './WhereaboutsProbe.tsx';
import { WorldSurface } from './WorldSurface.tsx';
import { isTextEntry, useKeyboardInput } from './useKeyboardInput.ts';

// The system view and astronomy-engine load on first use (ADR 8).
const SystemView = lazy(() => import('./SystemView.tsx'));

/** Distance of the Sun light from the centre; only its direction matters. */
const SUN_LIGHT_DISTANCE = 20;

/** `?perf` shows draw calls and frame times over the scene (docs/performance.md). */
const SHOW_PERF = new URLSearchParams(window.location.search).has('perf');

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Bodies labelled in the system view, outward from the Sun (the Moon after Earth). */
const LABELLED = ['sun', ...WORLD_IDS] as const;

/**
 * The 3D scene: the figure on the world the address names (`#/mars`, Earth by default), lit
 * from the Sun's direction, under its sky; or, after M, the system view with every body where
 * it is today, where picking a world flies the figure there (ADR 9). Only the current world's
 * maps are requested; a new world or view rebuilds the subtree, the canvas stays. The figure's
 * place on a world is kept while the system view is open, so going back finds it where it was.
 */
export function Scene() {
  const id = useSyncExternalStore(subscribeWorld, currentWorld);
  const view = useSyncExternalStore(subscribeView, currentView);
  const look: WorldLook = WORLDS[id];
  // Made per world here, above the views, so the system view does not reset the figure.
  const walk = useMemo(() => createWalk(look), [look]);
  const input = useKeyboardInput();
  const stick = useMemo(() => createStick(), []);
  useViewKeys();
  const where = capitalise(`on ${nameInSentence(id)}`);
  const onPerf = usePerfOverlay();
  // The screen-reader status line: where on the world the figure is (WhereaboutsProbe).
  const whereLine = useRef<HTMLParagraphElement>(null);
  // The first-visit hint, faded by the walker's first step (WalkHint.tsx).
  const hint = useRef<HTMLParagraphElement>(null);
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
            ? `The solar system today, not to scale; you are on ${nameInSentence(id)}. Click a world, or Tab to its name and press Enter, to travel there. Drag or use the arrow keys to turn, the wheel or + and − to zoom, M or Escape to go back.`
            : `${where}. Walk with W A S D or the arrow keys, or click the ground; hold Shift to walk slowly, press Space to jump, ] or [ for the next or previous world from the Sun, M for the solar system, ? for every key.`
        }
      >
        {view === 'system' ? (
          <Suspense fallback={null}>
            <SystemView input={input} here={id} />
          </Suspense>
        ) : (
          <World
            key={id}
            look={look}
            input={input}
            stick={stick}
            walk={walk}
            whereLine={whereLine}
            hint={hint}
          />
        )}
        <QualityGovernor />
        {SHOW_PERF && <PerfProbe onReport={onPerf.report} />}
      </Canvas>
      {SHOW_PERF && <output ref={onPerf.output} className="perf" aria-live="off" />}
      <p ref={whereLine} id="whereabouts" className="visually-hidden" aria-live="polite" />
      {view === 'system' && <SystemLabels here={id} />}
      {view === 'world' && <Joystick stick={stick} />}
      {view === 'world' && <WalkHint hint={hint} />}
      <ViewHud view={view} where={nameInSentence(id)} />
    </>
  );
}

/**
 * The `?perf` overlay: draw calls, triangles, mean and p95 frame interval and the pixel ratio,
 * written straight into an `<output>` twice a second (no React state), and onto its `data-*`
 * attributes for scripts.
 */
function usePerfOverlay() {
  const output = useRef<HTMLOutputElement>(null);
  const report = useCallback((r: Readonly<PerfReport>) => {
    const el = output.current;
    if (!el) return;
    const mean = r.meanMs.toFixed(1);
    const p95 = r.p95Ms.toFixed(1);
    el.textContent = `${r.calls} draw calls · ${r.triangles} tris · ${mean} ms mean · ${p95} ms p95 · ${r.dpr}× px`;
    el.dataset.calls = String(r.calls);
    el.dataset.mean = mean;
    el.dataset.p95 = p95;
    el.dataset.dpr = String(r.dpr);
  }, []);
  return { output, report };
}

/**
 * M switches between the world and the system view; Escape leaves the system view; `]` and `[`
 * travel to the next or previous world by distance from the Sun (`WORLDS_OUTWARD`), as if it
 * had been picked in the system view.
 */
function useViewKeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTextEntry(e.target) || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.code === 'KeyM') toggleView();
      else if (e.code === 'Escape') leaveSystem();
      else if (e.key === ']' || e.key === '[') {
        e.preventDefault();
        travelTo(neighbourWorld(currentWorld(), e.key === ']' ? 1 : -1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

function toggleView() {
  if (currentView() === 'system') leaveSystem();
  else setView('system');
}

/**
 * Each body's name as a button over the system view: click, tap, or Tab and Enter, to travel
 * there. The system view's frame loop moves them onto their bodies (`labels.ts`).
 */
function SystemLabels({ here }: { here: WorldId }) {
  const trip = useSyncExternalStore(subscribeTrip, currentTrip);
  return (
    // A landmark of its own, so everything on the page sits in one (axe `region`).
    <nav className="system-labels" aria-label="Worlds">
      <ul>
        {LABELLED.map((id) => {
          const name = bodyById(id)?.name ?? id;
          const label =
            id === 'sun'
              ? 'The Sun: why there is no landing'
              : id === here
                ? `${name}: you are here; go back`
                : `Travel to ${nameInSentence(id)}`;
          return (
            <li key={id} ref={(el) => registerLabel(id, el)} data-hidden="">
              <button
                type="button"
                aria-label={label}
                aria-disabled={trip ? true : undefined}
                data-here={id === here ? '' : undefined}
                data-to={trip?.to === id ? '' : undefined}
                onClick={() => pickWorld(id)}
              >
                {name}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/** The view switch, and in the system view what it shows and that it is not to scale. */
function ViewHud({ view, where }: { view: 'world' | 'system'; where: string }) {
  return (
    <section className="view-hud" aria-label="View">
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
    </section>
  );
}

type Walk = ReturnType<typeof createWalk>;

/** The figure's state on a world: where it stands and faces, its speed, its jump and where a tap sent it. */
function createWalk(look: WorldLook) {
  return {
    controller: createController(0, 0),
    jump: createJump(),
    target: createWalkTarget(),
    surface: createSurface(walkRadius(look), look.spawn.up, look.spawn.towardZ),
  };
}

/** Starts the figure in the air above the ground, falling under the world's gravity. */
function startDrop(jump: JumpState, id: BodyId) {
  jump.airborne = true;
  jump.height = TRAVEL.dropHeight;
  jump.velocity = dropVelocity(gravityOf(id), CONFIG.jump.metresPerUnit);
}

/** One world: its lights, ground, the figure, the camera and the sky, and where the figure is in words. */
function World({
  look,
  input,
  stick,
  walk,
  whereLine,
  hint,
}: {
  look: WorldLook;
  input: InputState;
  stick: Stick;
  walk: Walk;
  whereLine: RefObject<HTMLParagraphElement | null>;
  hint: RefObject<HTMLParagraphElement | null>;
}) {
  const { controller, jump, surface, target } = walk;
  // At the end of a trip the figure drops in from above, before the first frame is drawn.
  useLayoutEffect(() => {
    if (takeDrop(look.id)) startDrop(jump, look.id);
  }, [look, jump]);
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
      <FirstMove />
      <SphereWalker
        controller={controller}
        surface={surface}
        jump={jump}
        input={input}
        stick={stick}
        target={target}
        look={look}
        cap={cap}
      />
      <WhereaboutsProbe
        surface={surface}
        controller={controller}
        where={nameInSentence(look.id)}
        line={whereLine}
      />
      <FirstStepProbe controller={controller} jump={jump} hint={hint} />
      <TapToWalk target={target} radius={surface.radius} cap={cap} />
      <SurfaceCamera surface={surface} jump={jump} />
      <Sky look={look} surface={surface} />
    </>
  );
}
