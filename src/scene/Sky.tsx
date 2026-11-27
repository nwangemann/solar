import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { BufferAttribute, BufferGeometry, type Group } from 'three';
import { SKY_DISTANCE, createStarfield, skyRadius } from '../core/sky.ts';
import { SUN_FROM_MOON, type WorldLook } from '../core/worlds.ts';
import { TexturedSphere } from './TexturedSphere.tsx';

/** Runs after the camera (−0.25) has moved this frame, so the sky stays centred on it. */
export const SKY_FRAME_PRIORITY = 0;
const STAR_COUNT = 2500;

/**
 * Everything beyond the world: stars, the Sun's disc and other bodies (Earth from the Moon) at
 * their true apparent sizes, on a sphere that moves with the camera so none of it shows
 * parallax. Bodies are lit by the scene's Sun light, so Earth shows its phase.
 */
export function Sky({ look }: { look: WorldLook }) {
  const root = useRef<Group>(null);
  const stars = useMemo(() => {
    const field = createStarfield(STAR_COUNT, 1);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(field.positions, 3));
    g.setAttribute('color', new BufferAttribute(field.colors, 3));
    return g;
  }, []);

  useFrame(({ camera }) => {
    root.current?.position.copy(camera.position);
  }, SKY_FRAME_PRIORITY);

  const sun = look.sunDirection;
  const sunRadius = skyRadius(SUN_FROM_MOON.angularRadius);
  return (
    <group ref={root}>
      <points geometry={stars} scale={SKY_DISTANCE * 1.2} renderOrder={-1}>
        <pointsMaterial size={1.6} sizeAttenuation={false} vertexColors depthWrite={false} />
      </points>
      <mesh position={[sun.x * SKY_DISTANCE, sun.y * SKY_DISTANCE, sun.z * SKY_DISTANCE]}>
        <sphereGeometry args={[sunRadius, 24, 16]} />
        <meshBasicMaterial color={SUN_FROM_MOON.color} toneMapped={false} />
      </mesh>
      {look.sky.map((b) => (
        <group
          key={b.id}
          position={[
            b.direction.x * SKY_DISTANCE,
            b.direction.y * SKY_DISTANCE,
            b.direction.z * SKY_DISTANCE,
          ]}
        >
          <TexturedSphere
            radius={skyRadius(b.angularRadius)}
            color={b.color}
            texture={b.texture}
            segments={[48, 32]}
            roughness={0.8}
          />
        </group>
      ))}
    </group>
  );
}
