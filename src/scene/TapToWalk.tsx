import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { MeshBasicMaterial, Quaternion, Raycaster, RingGeometry, Vector2, Vector3 } from 'three';
import type { Mesh } from 'three';
import { CONFIG } from '../core/config.ts';
import { TAP_MARKER_COLOR } from '../core/palette.ts';
import type { Vec3 } from '../core/sphere.ts';
import {
  clampTargetToCap,
  createTapMarker,
  isTap,
  placeTapMarker,
  raySphere,
  setWalkTarget,
  stepTapMarker,
  tapMarkerLook,
  type MarkerLook,
  type WalkTarget,
} from '../core/steering.ts';
import { prefersReducedMotion } from '../state/travel.ts';

/** Above the ground, so the marker never z-fights the surface. */
const LIFT = 0.006;
/** The marker ring's inner and outer radius, world units (the figure is 0.4 wide). */
const INNER = 0.14;
const OUTER = 0.2;
const Z_AXIS = new Vector3(0, 0, 1);

/**
 * Click or tap the ground to walk there (ADR 12). A press on the canvas that stays short and
 * still is a tap; a drag (on phones, the floating joystick), a long press or a second finger is
 * not. The tap's ray meets the walking sphere (`raySphere`), the point becomes the walk target
 * (kept on a giant's platform), the walker steers to it along the great circle, and a ring
 * marks it until the figure arrives or the walk is taken over. Work happens per tap, not per
 * frame; the marker is one mesh, drawn only while live.
 */
export function TapToWalk({
  target,
  radius,
  cap,
}: {
  target: WalkTarget;
  /** The walking sphere's radius, world units. */
  radius: number;
  cap?: { centre: Vec3; maxAngle: number } | undefined;
}) {
  const canvas = useThree((s) => s.gl.domElement);
  const camera = useThree((s) => s.camera);
  const marker = useMemo(() => createTapMarker(), []);

  useEffect(() => {
    const raycaster = new Raycaster();
    const ndc = new Vector2();
    const hit = { x: 0, y: 0, z: 0 };
    const active = new Set<number>();
    // `drift` is the farthest the press has strayed, so a drag that comes back is not a tap.
    let press: { id: number; x: number; y: number; t: number; drift: number } | null = null;

    const onDown = (e: PointerEvent) => {
      active.add(e.pointerId);
      press =
        active.size === 1 && e.button === 0
          ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, drift: 0 }
          : null;
    };
    const onMove = (e: PointerEvent) => {
      if (press?.id === e.pointerId)
        press.drift = Math.max(press.drift, Math.hypot(e.clientX - press.x, e.clientY - press.y));
    };
    const onUp = (e: PointerEvent) => {
      active.delete(e.pointerId);
      const p = press;
      if (!p || p.id !== e.pointerId) return;
      press = null;
      const drift = Math.max(p.drift, Math.hypot(e.clientX - p.x, e.clientY - p.y));
      if (!isTap(e.timeStamp - p.t, drift)) return;
      const rect = canvas.getBoundingClientRect();
      ndc.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, camera);
      if (!raySphere(raycaster.ray.origin, raycaster.ray.direction, radius, hit)) return;
      setWalkTarget(target, hit);
      if (cap) clampTargetToCap(target, cap.centre, cap.maxAngle);
      placeTapMarker(marker, target);
    };
    const onCancel = (e: PointerEvent) => {
      active.delete(e.pointerId);
      if (press?.id === e.pointerId) press = null;
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onCancel);
    return () => {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel);
    };
  }, [canvas, camera, target, marker, radius, cap]);

  return <TapMarkerMesh marker={marker} target={target} radius={radius} />;
}

function TapMarkerMesh({
  marker,
  target,
  radius,
}: {
  marker: ReturnType<typeof createTapMarker>;
  target: WalkTarget;
  radius: number;
}) {
  const mesh = useRef<Mesh<RingGeometry, MeshBasicMaterial>>(null);
  const look = useMemo<MarkerLook>(() => ({ scale: 1, opacity: 1 }), []);
  const reduced = useMemo(() => prefersReducedMotion(), []);
  const normal = useMemo(() => new Vector3(), []);
  const turn = useMemo(() => new Quaternion(), []);
  const geometry = useMemo(() => new RingGeometry(INNER, OUTER, 32), []);
  const material = useMemo(
    () =>
      new MeshBasicMaterial({
        color: TAP_MARKER_COLOR,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame((_, dt) => {
    const m = mesh.current;
    if (!m) return;
    const live = stepTapMarker(marker, target, dt);
    m.visible = live;
    if (!live) return;
    tapMarkerLook(marker.age, CONFIG.steering, reduced, look);
    normal.set(marker.x, marker.y, marker.z);
    m.position.copy(normal).multiplyScalar(radius + LIFT);
    m.quaternion.copy(turn.setFromUnitVectors(Z_AXIS, normal));
    m.scale.setScalar(look.scale);
    m.material.opacity = look.opacity;
  });

  return <mesh ref={mesh} geometry={geometry} material={material} visible={false} />;
}
