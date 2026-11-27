import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  CapsuleGeometry,
  MeshStandardMaterial,
  SphereGeometry,
  type Group,
  type Mesh,
} from 'three';
import { CONFIG } from '../core/config.ts';
import { figureLayout, type FigureMotion } from '../core/figure.ts';

/** Runs after the character's motion step (−1) and before the default (0), so a frame's pose is drawn that frame. */
export const FIGURE_FRAME_PRIORITY = -0.5;

/**
 * elemental's figure, drawn from `core/figure.ts`: body, eyes and arms bob and squash with the
 * gait's pose, the feet step, and the whole figure leans into turns. It stands at its parent's
 * origin facing +z; whatever places it (the flat test ground now, a world's surface later)
 * moves and turns the parent group.
 */
export function Figure({ motion }: { motion: FigureMotion }) {
  const c = CONFIG.character;
  const f = useMemo(() => figureLayout(c.radius, c.height), [c.radius, c.height]);
  const tilt = useRef<Group>(null);
  const body = useRef<Group>(null);
  const leftArm = useRef<Group>(null);
  const rightArm = useRef<Group>(null);
  const leftFoot = useRef<Mesh>(null);
  const rightFoot = useRef<Mesh>(null);

  const skin = useMemo(() => new MeshStandardMaterial(f.skin), [f]);
  const ink = useMemo(() => new MeshStandardMaterial(f.ink), [f]);
  const footGeometry = useMemo(
    () => new SphereGeometry(f.foot.radius, f.foot.widthSegments, f.foot.heightSegments),
    [f],
  );
  const armGeometry = useMemo(
    () =>
      new CapsuleGeometry(
        f.arm.radius,
        f.arm.length - f.arm.radius * 2,
        f.arm.capSegments,
        f.arm.radialSegments,
      ),
    [f],
  );

  useEffect(
    () => () => {
      for (const d of [skin, ink, armGeometry, footGeometry]) d.dispose();
    },
    [skin, ink, armGeometry, footGeometry],
  );

  useFrame(() => {
    const { pose, lean, squash } = motion;
    // Landing squash on top of the gait's own, keeping volume.
    const squashY = pose.scaleY * (1 - squash);
    const squashXZ = 1 / Math.sqrt(squashY);
    // Positive lean (turning toward +heading, the figure's left) tips the top toward +x.
    if (tilt.current) tilt.current.rotation.z = -lean;
    const b = body.current;
    if (b) {
      b.position.y = f.bodyY + pose.bob;
      b.scale.set(squashXZ, squashY, squashXZ);
    }
    // Euler XYZ turns the hanging arm outward (z) before raising it (x); +z is outward on the
    // left arm, at +x, and inward on the right.
    leftArm.current?.rotation.set(pose.leftArm, 0, pose.leftArmOut);
    rightArm.current?.rotation.set(pose.rightArm, 0, -pose.rightArmOut);
    leftArm.current?.position.setY(f.arm.shoulderY + pose.shoulderLift);
    rightArm.current?.position.setY(f.arm.shoulderY + pose.shoulderLift);
    leftFoot.current?.position.set(f.foot.x, f.foot.y + pose.leftFootLift, pose.leftFootForward);
    rightFoot.current?.position.set(
      -f.foot.x,
      f.foot.y + pose.rightFootLift,
      pose.rightFootForward,
    );
  }, FIGURE_FRAME_PRIORITY);

  return (
    <group ref={tilt}>
      <group ref={body} position-y={f.bodyY}>
        <mesh material={skin}>
          <capsuleGeometry
            args={[f.body.radius, f.body.length, f.body.capSegments, f.body.radialSegments]}
          />
        </mesh>
        {[f.eye.x, -f.eye.x].map((x) => (
          <mesh key={x} material={ink} position={[x, f.eye.y, f.eye.z]} scale={[...f.eye.scale]}>
            <sphereGeometry args={[f.eye.radius, f.eye.widthSegments, f.eye.heightSegments]} />
          </mesh>
        ))}
        <group ref={leftArm} position={[f.arm.shoulderX, f.arm.shoulderY, 0]}>
          <mesh material={skin} position-y={-f.arm.length / 2} geometry={armGeometry} />
        </group>
        <group ref={rightArm} position={[-f.arm.shoulderX, f.arm.shoulderY, 0]}>
          <mesh material={skin} position-y={-f.arm.length / 2} geometry={armGeometry} />
        </group>
      </group>
      <mesh
        ref={leftFoot}
        material={skin}
        geometry={footGeometry}
        position={[f.foot.x, f.foot.y, 0]}
        scale={[...f.foot.scale]}
      />
      <mesh
        ref={rightFoot}
        material={skin}
        geometry={footGeometry}
        position={[-f.foot.x, f.foot.y, 0]}
        scale={[...f.foot.scale]}
      />
    </group>
  );
}
