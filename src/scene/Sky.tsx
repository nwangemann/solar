import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  type Group,
  type Mesh,
  type Points,
  type PointsMaterial,
} from 'three';
import { SPACE_COLOR } from '../core/palette.ts';
import { SKY_DISTANCE, createStarfield, skyRadius } from '../core/sky.ts';
import type { SurfaceState } from '../core/sphere.ts';
import {
  SUN_DISC_COLOR,
  daylight,
  parseHex,
  skyAt,
  type SkyState,
  type WorldLook,
} from '../core/worlds.ts';
import { TexturedSphere } from './TexturedSphere.tsx';

/** Runs after the camera (−0.25) has moved this frame, so the sky stays centred on it. */
export const SKY_FRAME_PRIORITY = 0;
const STAR_COUNT = 2500;

/**
 * Everything beyond the world: stars, the Sun's disc and other bodies (Earth from the Moon) at
 * their true apparent sizes, on a sphere that moves with the camera so none of it shows
 * parallax. Bodies are lit by the scene's Sun light, so Earth shows its phase. On a world with
 * air the background takes the sky's colour by day and fades to space through twilight, with
 * the stars coming out as it darkens (`core/worlds.ts` `skyAt`).
 */
export function Sky({ look, surface }: { look: WorldLook; surface: SurfaceState }) {
  const root = useRef<Group>(null);
  const starMaterial = useRef<PointsMaterial>(null);
  const sunDisc = useRef<Mesh>(null);
  const sunGlint = useRef<Points>(null);
  const stars = useMemo(() => {
    const field = createStarfield(STAR_COUNT, 1);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(field.positions, 3));
    g.setAttribute('color', new BufferAttribute(field.colors, 3));
    return g;
  }, []);
  useEffect(() => () => stars.dispose(), [stars]);
  const tones = useMemo(() => {
    const space = parseHex(SPACE_COLOR);
    const day = look.atmosphere?.sky ? parseHex(look.atmosphere.sky) : space;
    const out: SkyState = { r: 0, g: 0, b: 0, stars: 1, sunDisc: 1 };
    return { space, day, out, background: new Color(SPACE_COLOR) };
  }, [look]);
  const sun = look.sunDirection;
  const sunPoint = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([sun.x, sun.y, sun.z]), 3));
    return g;
  }, [sun]);
  useEffect(() => () => sunPoint.dispose(), [sunPoint]);

  useFrame(({ camera, scene }) => {
    root.current?.position.copy(camera.position);
    const up = surface.up;
    const t = tones;
    skyAt(
      look.atmosphere,
      daylight(up.x * sun.x + up.y * sun.y + up.z * sun.z),
      t.space,
      t.day,
      t.out,
    );
    t.background.setRGB(t.out.r, t.out.g, t.out.b, 'srgb');
    scene.background = t.background;
    if (starMaterial.current) starMaterial.current.opacity = t.out.stars;
    if (sunDisc.current) sunDisc.current.visible = t.out.sunDisc > 0;
    if (sunGlint.current) sunGlint.current.visible = t.out.sunDisc > 0;
  }, SKY_FRAME_PRIORITY);

  const sunRadius = skyRadius(look.sunAngularRadius);
  return (
    <group ref={root}>
      <points geometry={stars} scale={SKY_DISTANCE * 1.2} renderOrder={-1}>
        <pointsMaterial
          ref={starMaterial}
          size={1.6}
          sizeAttenuation={false}
          vertexColors
          transparent
          depthWrite={false}
        />
      </points>
      <mesh
        ref={sunDisc}
        position={[sun.x * SKY_DISTANCE, sun.y * SKY_DISTANCE, sun.z * SKY_DISTANCE]}
      >
        <sphereGeometry args={[sunRadius, 24, 16]} />
        <meshBasicMaterial color={SUN_DISC_COLOR} toneMapped={false} />
      </mesh>
      {/* From the outer worlds the disc is far below a pixel; the Sun still shines as a point. */}
      <points ref={sunGlint} geometry={sunPoint} scale={SKY_DISTANCE * 0.99}>
        <pointsMaterial
          color={SUN_DISC_COLOR}
          size={4}
          sizeAttenuation={false}
          toneMapped={false}
        />
      </points>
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
