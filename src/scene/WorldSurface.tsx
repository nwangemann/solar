import { useLoader } from '@react-three/fiber';
import { Suspense, useEffect, useMemo } from 'react';
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  Quaternion,
  RingGeometry,
  Vector3,
  type Texture,
} from 'three';
import {
  PLATFORM_WALK_RADIUS,
  WORLD_RADIUS,
  ringRadii,
  walkRadius,
  type Atmosphere,
  type WorldLook,
} from '../core/worlds.ts';
import { SurfaceMapLoader } from './surfaceMapLoader.ts';
import { KeepPlainOnError, TexturedSphere } from './TexturedSphere.tsx';

/** The atmosphere's shell sits this much above the ground, as a share of the radius. */
const RIM_SHELL = 1.03;

/**
 * A world from its `WorldLook` (ADR 7): the ground or cloud deck with its map, the glow of its
 * air round the limb, the platform a giant's visitor stands on, and Saturn's rings.
 */
export function WorldSurface({ look }: { look: WorldLook }) {
  return (
    <>
      <TexturedSphere
        radius={WORLD_RADIUS}
        color={look.color}
        texture={look.texture}
        segments={[96, 64]}
      />
      {look.atmosphere && <AtmosphereRim atmosphere={look.atmosphere} sun={look.sunDirection} />}
      {look.ground === 'platform' && <Platform look={look} />}
      {look.rings && <Rings look={look} />}
    </>
  );
}

const RIM_VERTEX = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vView;
  varying vec3 vWorldNormal;
  void main() {
    vec4 viewPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-viewPos.xyz);
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewPos;
  }
`;

const RIM_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uSun;
  uniform float uStrength;
  varying vec3 vNormal;
  varying vec3 vView;
  varying vec3 vWorldNormal;
  void main() {
    // 0 facing the camera, 1 at the shell's own outline. Seen from just above the ground, the
    // line of sight grazes the ground at about 0.75: the glow peaks there, on the horizon, and
    // fades out both down into the ground and up to the top of the shell, so it has no edge.
    float e = 1.0 - max(dot(vNormal, vView), 0.0);
    float graze = smoothstep(0.3, 0.75, e) * (1.0 - smoothstep(0.75, 1.0, e));
    float lit = smoothstep(-0.25, 0.35, dot(vWorldNormal, uSun));
    gl_FragColor = vec4(uColor * graze * lit * uStrength, 1.0);
    #include <colorspace_fragment>
  }
`;

/** A thin additive shell: the air glows along the horizon and round the limb by day. */
function AtmosphereRim({
  atmosphere,
  sun,
}: {
  atmosphere: Atmosphere;
  sun: { x: number; y: number; z: number };
}) {
  const uniforms = useMemo(
    () => ({
      uColor: { value: new Color(atmosphere.rim) },
      uSun: { value: new Vector3(sun.x, sun.y, sun.z) },
      uStrength: { value: atmosphere.rimStrength },
    }),
    [atmosphere, sun],
  );
  return (
    <mesh renderOrder={1}>
      <sphereGeometry args={[WORLD_RADIUS * RIM_SHELL, 96, 64]} />
      <shaderMaterial
        vertexShader={RIM_VERTEX}
        fragmentShader={RIM_FRAGMENT}
        uniforms={uniforms}
        blending={AdditiveBlending}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}

const Y_UP = new Vector3(0, 1, 0);
const PLATFORM_COLOR = '#8f969e';
const PLATFORM_EDGE_COLOR = '#d9dde2';

/**
 * A small round platform floating over a giant's cloud deck at the 1-bar level, centred on the
 * spawn point: a shallow, see-through cap of the walking sphere, so the clouds show below it,
 * with a bright edge the figure stops at.
 */
function Platform({ look }: { look: WorldLook }) {
  const r = walkRadius(look);
  // A little wider than the walkable area, so the figure's feet stay on it at the edge.
  const cap = (PLATFORM_WALK_RADIUS + 0.3) / r;
  const turn = useMemo(() => {
    const u = look.spawn.up;
    return new Quaternion().setFromUnitVectors(Y_UP, new Vector3(u.x, u.y, u.z));
  }, [look]);
  return (
    <group quaternion={turn}>
      <mesh>
        <sphereGeometry args={[r, 64, 6, 0, Math.PI * 2, 0, cap]} />
        <meshStandardMaterial
          color={PLATFORM_COLOR}
          metalness={0.4}
          roughness={0.5}
          side={DoubleSide}
          transparent
          opacity={0.45}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, Math.cos(cap) * r, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[Math.sin(cap) * r, 0.03, 8, 96]} />
        <meshStandardMaterial color={PLATFORM_EDGE_COLOR} metalness={0.3} roughness={0.4} />
      </mesh>
    </group>
  );
}

/** A flat ring whose texture coordinates run outward (u from the inner to the outer edge). */
function radialRing(inner: number, outer: number): RingGeometry {
  const g = new RingGeometry(inner, outer, 192, 1);
  const pos = g.attributes.position!;
  const uv = g.attributes.uv!;
  for (let i = 0; i < pos.count; i++) {
    const radius = Math.hypot(pos.getX(i), pos.getY(i));
    uv.setXY(i, (radius - inner) / (outer - inner), 0.5);
  }
  return g;
}

/** Saturn's main rings in its equatorial plane, true to scale with the planet. */
export function Rings({ look }: { look: WorldLook }) {
  const geometry = useMemo(() => {
    const radii = ringRadii(look);
    return radii && radialRing(radii.inner, radii.outer);
  }, [look]);
  useEffect(() => () => geometry?.dispose(), [geometry]);
  if (!geometry || !look.rings) return null;
  const plain = (
    <mesh geometry={geometry} rotation={[-Math.PI / 2, 0, 0]}>
      <meshStandardMaterial
        color={look.rings.color}
        transparent
        opacity={0.6}
        side={DoubleSide}
        depthWrite={false}
      />
    </mesh>
  );
  if (!look.rings.texture) return plain;
  return (
    <KeepPlainOnError plain={plain}>
      <Suspense fallback={plain}>
        <MappedRings url={look.rings.texture} geometry={geometry} />
      </Suspense>
    </KeepPlainOnError>
  );
}

function MappedRings({ url, geometry }: { url: string; geometry: RingGeometry }) {
  const map: Texture = useLoader(SurfaceMapLoader, import.meta.env.BASE_URL + url);
  return (
    <mesh geometry={geometry} rotation={[-Math.PI / 2, 0, 0]}>
      <meshStandardMaterial map={map} transparent side={DoubleSide} depthWrite={false} />
    </mesh>
  );
}
