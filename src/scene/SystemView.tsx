import { useFrame, useLoader, useThree, type ThreeEvent } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  BufferAttribute,
  BufferGeometry,
  Line,
  LineBasicMaterial,
  Quaternion,
  Vector3,
  type Group,
  type Mesh,
} from 'three';
import { CONFIG } from '../core/config.ts';
import { moveIntent, createIntent, type InputState } from '../core/input.ts';
import { createMotion, updateMotion } from '../core/figure.ts';
import { createGait, stepArms } from '../core/gait.ts';
import {
  ORBIT_LIMITS,
  ORBIT_SNAP,
  createOrbit,
  orbitEye,
  stepOrbit,
  turnOrbit,
  fitOrbit,
  zoomOrbit,
} from '../core/orbit.ts';
import { SPACE_COLOR } from '../core/palette.ts';
import { SKY_DISTANCE, createStarfield } from '../core/sky.ts';
import type { Vec3 } from '../core/sphere.ts';
import { compressDistance } from '../core/scale.ts';
import { orbitPath, systemLayout, type SystemBody, type SystemId } from '../core/system.ts';
import { arcPoint, arcPoints, arcTangent, createArc, easeInOut } from '../core/travel.ts';
import { WORLDS, WORLD_RADIUS, isWorldId, type WorldId } from '../core/worlds.ts';
import { arrive, currentTrip, pickWorld, subscribeTrip } from '../state/travel.ts';
import { prefersReducedMotion } from '../state/motion.ts';
import { systemDate } from '../state/view.ts';
import { Figure } from './Figure.tsx';
import { labelElements } from './labels.ts';
import { KeepPlainOnError, TexturedSphere } from './TexturedSphere.tsx';
import { Rings } from './WorldSurface.tsx';
import { SurfaceMapLoader } from './surfaceMapLoader.ts';

/** Runs where the surface camera would; nothing else moves the camera in this view. */
const ORBIT_FRAME_PRIORITY = -0.25;
const ORBIT_SAMPLES = 256;
const SUN_COLOR = '#ffd27a';
const ORBIT_COLOR = '#5b6b80';
const MARKER_COLOR = '#ffd166';
const Y_UP = new Vector3(0, 1, 0);
/** Turn rate for held arrow keys, rad/s; drag rate, rad per pixel; zoom per wheel notch. */
const KEY_TURN = 1.2;
const DRAG_TURN = 0.005;
const WHEEL_ZOOM = 1.0015;
/** The first view frames Saturn's orbit (AU) with a margin; the wheel reaches Neptune and Pluto. */
const FRAME_AU = 10;
const START_PITCH = (35 * Math.PI) / 180;
/** A press that moved less than this many pixels is a click, not a drag. */
const CLICK_SLOP = 6;
/** The travelling figure's size against the enlarged worlds, and its trail's samples. */
const TRAVELLER_SCALE = 2.2;
const TRAIL_SAMPLES = 96;
const TRAIL_COLOR = '#ffd166';
/** Gap between a body and its label, px. */
const LABEL_GAP = 4;

/** A world's small map for the system view, beside its surface map. */
const smallMap = (id: SystemId) => `textures/${id}-small.webp`;

/**
 * The system view (ADR 8): the Sun, the planets, the Moon and Pluto where they are today,
 * computed in the browser with astronomy-engine, on a compressed scale (`core/scale.ts`), each
 * turned to its real rotation axis, with its orbit drawn and a ring round the figure's world.
 * Drag, the arrow keys and the wheel (or + and −) orbit the camera round the Sun. Clicking a
 * body, or its name label, picks it: the figure flies an arc there (ADR 9).
 */
export default function SystemView({ input, here }: { input: InputState; here: WorldId }) {
  const date = useMemo(() => systemDate(), []);
  const layout = useMemo(() => systemLayout(date), [date]);
  const earth = layout.find((b) => b.id === 'earth')!;
  // A pick unmounts the hovered body before its pointer-out runs: give the cursor back.
  const canvas = useThree((st) => st.gl.domElement);
  useEffect(() => () => void (canvas.style.cursor = ''), [canvas]);
  return (
    <>
      <color attach="background" args={[SPACE_COLOR]} />
      <ambientLight intensity={0.12} />
      <pointLight position={[0, 0, 0]} intensity={3} decay={0} />
      <Stars />
      {layout.map((b) =>
        b.id === 'sun' ? <Sun key={b.id} body={b} /> : <Planet key={b.id} body={b} />,
      )}
      {layout.map(
        (b) =>
          b.id !== 'sun' && (
            <Orbit
              key={b.id}
              id={b.id}
              date={date}
              centre={b.id === 'moon' ? earth.position : null}
            />
          ),
      )}
      <HereMarker body={layout.find((b) => b.id === here)!} />
      <Traveller layout={layout} />
      <Labels layout={layout} here={here} />
      <OrbitCamera input={input} />
    </>
  );
}

function cursor(e: ThreeEvent<PointerEvent>, value: string) {
  const el = e.nativeEvent.target;
  if (el instanceof HTMLElement) el.style.cursor = value;
}

/** Click or tap a body to pick it (a drag turns the view instead); the pointer shows it can be. */
function pickHandlers(id: SystemId) {
  return {
    onClick: (e: ThreeEvent<MouseEvent>) => {
      if (e.delta > CLICK_SLOP) return;
      e.stopPropagation();
      pickWorld(id);
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      cursor(e, 'pointer');
    },
    onPointerOut: (e: ThreeEvent<PointerEvent>) => cursor(e, ''),
  };
}

function usePole(north: Vec3) {
  return useMemo(
    () => new Quaternion().setFromUnitVectors(Y_UP, new Vector3(north.x, north.y, north.z)),
    [north],
  );
}

/** A world drawn at its enlarged size, pole up its real axis; Saturn keeps its rings. */
function Planet({ body }: { body: SystemBody }) {
  const pole = usePole(body.north);
  const look = isWorldId(body.id) ? WORLDS[body.id] : null;
  const p = body.position;
  return (
    <group
      position={[p.x, p.y, p.z]}
      quaternion={pole}
      scale={body.radius / WORLD_RADIUS}
      {...pickHandlers(body.id)}
    >
      <TexturedSphere
        radius={WORLD_RADIUS}
        color={look?.color ?? '#888888'}
        texture={smallMap(body.id)}
        segments={[32, 24]}
      />
      {look?.rings && <Rings look={look} />}
    </group>
  );
}

/** The Sun glows by itself (unlit), with its map once one is bundled. */
function Sun({ body }: { body: SystemBody }) {
  const pole = usePole(body.north);
  const plain = (
    <mesh>
      <sphereGeometry args={[body.radius, 48, 32]} />
      <meshBasicMaterial color={SUN_COLOR} toneMapped={false} />
    </mesh>
  );
  return (
    <group quaternion={pole} {...pickHandlers(body.id)}>
      <KeepPlainOnError plain={plain}>
        <Suspense fallback={plain}>
          <MappedSun radius={body.radius} />
        </Suspense>
      </KeepPlainOnError>
    </group>
  );
}

function MappedSun({ radius }: { radius: number }) {
  const map = useLoader(SurfaceMapLoader, import.meta.env.BASE_URL + smallMap('sun'));
  return (
    <mesh>
      <sphereGeometry args={[radius, 48, 32]} />
      <meshBasicMaterial map={map} toneMapped={false} />
    </mesh>
  );
}

/** A body's orbit as a closed line, in the same compressed scale; the Moon's rides on Earth. */
function Orbit({
  id,
  date,
  centre,
}: {
  id: Exclude<SystemId, 'sun'>;
  date: Date;
  centre: Vec3 | null;
}) {
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(orbitPath(id, date, ORBIT_SAMPLES), 3));
    return g;
  }, [id, date]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <lineLoop geometry={geometry} position={centre ? [centre.x, centre.y, centre.z] : [0, 0, 0]}>
      <lineBasicMaterial color={ORBIT_COLOR} transparent opacity={id === 'moon' ? 0.5 : 0.8} />
    </lineLoop>
  );
}

/** A ring that always faces the camera, round the world the figure is on, gently pulsing. */
function HereMarker({ body }: { body: SystemBody }) {
  const ref = useRef<Mesh>(null);
  const r = body.radius * 1.6 + 0.35;
  useFrame(({ camera, clock }) => {
    const m = ref.current;
    if (!m) return;
    m.quaternion.copy(camera.quaternion);
    m.scale.setScalar(1 + 0.08 * Math.sin(clock.elapsedTime * 3));
  });
  const p = body.position;
  return (
    <mesh ref={ref} position={[p.x, p.y, p.z]}>
      <torusGeometry args={[r, 0.08, 8, 64]} />
      <meshBasicMaterial color={MARKER_COLOR} toneMapped={false} />
    </mesh>
  );
}

/**
 * The figure on its way: it leaves the top of the world it was on, flies a raised arc (eased,
 * `core/travel.ts`) with its arms up and a trail drawn behind it, and on arrival the trip ends
 * and the new world takes over. Nothing shows between trips.
 */
interface FlightClock {
  elapsed: number;
  arrived: boolean;
}

function advanceClock(c: FlightClock, dt: number): number {
  c.elapsed += dt;
  return c.elapsed;
}

/** True the first time only. */
function markArrived(c: FlightClock): boolean {
  if (c.arrived) return false;
  c.arrived = true;
  return true;
}

function Traveller({ layout }: { layout: SystemBody[] }) {
  const trip = useSyncExternalStore(subscribeTrip, currentTrip);
  const root = useRef<Group>(null);
  const flight = useMemo(() => {
    if (!trip) return null;
    const top = (id: SystemId) => {
      const b = layout.find((x) => x.id === id)!;
      return { x: b.position.x, y: b.position.y + b.radius, z: b.position.z };
    };
    const arc = createArc(top(trip.from), top(trip.to));
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(arcPoints(arc, TRAIL_SAMPLES), 3));
    g.setDrawRange(0, 0);
    const line = new Line(g, new LineBasicMaterial({ color: TRAIL_COLOR, toneMapped: false }));
    return {
      id: trip.id,
      arc,
      trail: g,
      line,
      clock: { elapsed: 0, arrived: false } as FlightClock,
      at: { x: 0, y: 0, z: 0 },
      dir: { x: 0, y: 0, z: 0 },
      look: new Vector3(),
    };
  }, [trip, layout]);
  useEffect(
    () => () => {
      flight?.trail.dispose();
      (flight?.line.material as LineBasicMaterial | undefined)?.dispose();
    },
    [flight],
  );
  const gait = useMemo(() => createGait(), []);
  const motion = useMemo(() => createMotion(), []);

  useFrame((_, delta) => {
    const g = root.current;
    if (!flight || !g) return;
    const dt = Math.min(delta, 0.1);
    const c = flight.clock;
    const elapsed = advanceClock(c, dt);
    const u = easeInOut(elapsed / flight.arc.seconds);
    arcPoint(flight.arc, u, flight.at);
    arcTangent(flight.arc, u, flight.dir);
    g.position.set(flight.at.x, flight.at.y, flight.at.z);
    g.lookAt(
      flight.look.set(
        flight.at.x + flight.dir.x,
        flight.at.y + flight.dir.y,
        flight.at.z + flight.dir.z,
      ),
    );
    flight.trail.setDrawRange(0, Math.ceil(u * TRAIL_SAMPLES) + 1);
    const p = CONFIG.character;
    stepArms(gait, false, 1, dt, p);
    updateMotion(motion, gait, p, 0, 0);
    if (elapsed >= flight.arc.seconds && markArrived(c)) arrive(flight.id);
  });

  if (!flight) return null;
  return (
    <>
      <primitive object={flight.line} />
      <group ref={root} scale={TRAVELLER_SCALE}>
        <Figure motion={motion} />
      </group>
    </>
  );
}

/**
 * Moves each name label (DOM buttons, `labels.ts`) to just below its body on screen, every
 * frame. A label that would overlap one placed before it (the Moon's beside Earth's, the inner
 * planets when zoomed out; the figure's own world goes first) hides until the view zooms in or it has keyboard focus.
 */
function Labels({ layout, here }: { layout: SystemBody[]; here: WorldId }) {
  // The figure's own world is placed first, so its label always shows.
  const order = useMemo(
    () => layout.toSorted((a, b) => Number(b.id === here) - Number(a.id === here)),
    [layout, here],
  );
  const state = useMemo(
    () => ({
      p: new Vector3(),
      placed: [] as { x: number; y: number; w: number; h: number }[],
      sizes: new Map<string, { w: number; h: number }>(),
      /** The canvas size the label sizes were measured at; page zoom changes both. */
      measuredAt: { width: 0, height: 0 },
    }),
    [],
  );
  useFrame(({ camera, size }) => {
    const s = state;
    s.placed.splice(0);
    if (s.measuredAt.width !== size.width || s.measuredAt.height !== size.height) {
      s.sizes.clear();
      Object.assign(s.measuredAt, { width: size.width, height: size.height });
    }
    const fov = (CONFIG.camera.fov * Math.PI) / 180;
    const pxPerUnit = size.height / 2 / Math.tan(fov / 2);
    for (const b of order) {
      const el = labelElements.get(b.id);
      if (!el) continue;
      let box = s.sizes.get(b.id);
      if (!box) {
        box = { w: el.offsetWidth, h: el.offsetHeight };
        s.sizes.set(b.id, box);
      }
      const d = s.p.set(b.position.x, b.position.y, b.position.z).distanceTo(camera.position);
      s.p.project(camera);
      const behind = s.p.z > 1;
      const x = size.left + ((s.p.x + 1) / 2) * size.width;
      const y = size.top + ((1 - s.p.y) / 2) * size.height + (b.radius / d) * pxPerUnit + LABEL_GAP;
      const crowded =
        behind ||
        s.placed.some(
          (q) => Math.abs(q.x - x) < (q.w + box.w) / 2 && Math.abs(q.y - y) < (q.h + box.h) / 2,
        );
      if (!crowded) s.placed.push({ x, y, w: box.w, h: box.h });
      el.style.transform = `translate(${(x - box.w / 2).toFixed(1)}px, ${y.toFixed(1)}px)`;
      if (crowded !== el.hasAttribute('data-hidden')) el.toggleAttribute('data-hidden', crowded);
    }
  });
  return null;
}

/** A starfield centred on the camera, as on a world. */
function Stars() {
  const root = useRef<Group>(null);
  const stars = useMemo(() => {
    const field = createStarfield(2500, 1);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(field.positions, 3));
    g.setAttribute('color', new BufferAttribute(field.colors, 3));
    return g;
  }, []);
  useEffect(() => () => stars.dispose(), [stars]);
  useFrame(({ camera }) => root.current?.position.copy(camera.position), 0);
  return (
    <group ref={root}>
      <points geometry={stars} scale={SKY_DISTANCE * 1.2} renderOrder={-1}>
        <pointsMaterial size={1.6} sizeAttenuation={false} vertexColors depthWrite={false} />
      </points>
    </group>
  );
}

/** Camera distance at which a circle of `radius` round the target fits the narrower field of view. */
function frameDistance(radius: number, fovDeg: number, aspect: number): number {
  const v = (fovDeg * Math.PI) / 180;
  const h = 2 * Math.atan(Math.tan(v / 2) * aspect);
  return radius / Math.tan(Math.min(v, h) / 2);
}

/** Drag or arrow keys turn round the Sun, the wheel or + and − zoom. */
function OrbitCamera({ input }: { input: InputState }) {
  const gl = useThree((s) => s.gl);
  const aspect = useThree((s) => s.size.width / s.size.height);
  const fov = CONFIG.camera.fov;
  // Framed once, when the view opens.
  const [state] = useState(() => ({
    orbit: createOrbit(
      0.6,
      START_PITCH,
      frameDistance(compressDistance(FRAME_AU) * 1.15, fov, aspect),
    ),
    intent: createIntent(),
    eye: { x: 0, y: 0, z: 0 },
    target: { x: 0, y: 0, z: 0 },
    /** Set once the visitor zooms; until then a resize or a turned phone frames the view again. */
    zoomed: { by: false },
  }));

  useEffect(() => {
    if (state.zoomed.by) return;
    fitOrbit(state.orbit, frameDistance(compressDistance(FRAME_AU) * 1.15, fov, aspect));
  }, [state, fov, aspect]);

  useEffect(() => {
    const el = gl.domElement;
    let drag: { id: number; x: number; y: number } | null = null;
    const down = (e: PointerEvent) => {
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!drag || drag.id !== e.pointerId) return;
      turnOrbit(state.orbit, -(e.clientX - drag.x) * DRAG_TURN, (e.clientY - drag.y) * DRAG_TURN);
      drag.x = e.clientX;
      drag.y = e.clientY;
    };
    const up = (e: PointerEvent) => {
      if (drag?.id === e.pointerId) drag = null;
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      state.zoomed.by = true;
      zoomOrbit(state.orbit, WHEEL_ZOOM ** e.deltaY);
    };
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '+' || e.key === '=') zoomOrbit(state.orbit, 0.8);
      else if (e.key === '-' || e.key === '_') zoomOrbit(state.orbit, 1.25);
      else return;
      state.zoomed.by = true;
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('keydown', key);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheel);
      window.removeEventListener('keydown', key);
    };
  }, [gl, state]);

  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.1);
    const s = state;
    moveIntent(input, s.intent);
    // Keys: left and right turn round the Sun, up and down tilt the view.
    turnOrbit(s.orbit, s.intent.x * KEY_TURN * dt, -s.intent.z * KEY_TURN * dt);
    // Wheel and key zooms glide, unless the visitor asked for less motion.
    stepOrbit(s.orbit, dt, prefersReducedMotion() ? ORBIT_SNAP : ORBIT_LIMITS);
    orbitEye(s.orbit, s.target, s.eye);
    camera.position.set(s.eye.x, s.eye.y, s.eye.z);
    camera.lookAt(s.target.x, s.target.y, s.target.z);
  }, ORBIT_FRAME_PRIORITY);
  return null;
}
