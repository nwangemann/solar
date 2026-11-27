import { useLoader } from '@react-three/fiber';
import { Suspense } from 'react';
import { SRGBColorSpace, TextureLoader, type Texture } from 'three';
import type { WorldLook } from '../core/worlds.ts';

const SEGMENTS: [number, number] = [96, 64];

/**
 * A world's surface: a sphere with its surface map, shown in its plain colour until the map has
 * loaded (or when none is bundled yet).
 */
export function WorldSurface({ look, radius }: { look: WorldLook; radius: number }) {
  const plain = (
    <mesh>
      <sphereGeometry args={[radius, ...SEGMENTS]} />
      <meshStandardMaterial color={look.color} roughness={1} />
    </mesh>
  );
  if (!look.texture) return plain;
  return (
    <Suspense fallback={plain}>
      <Textured url={look.texture} radius={radius} />
    </Suspense>
  );
}

/** Loads a colour map ready for a surface: sRGB, with some anisotropic filtering for low views. */
class SurfaceMapLoader extends TextureLoader {
  override load(...args: Parameters<TextureLoader['load']>): Texture<HTMLImageElement> {
    const texture = super.load(...args);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }
}

function Textured({ url, radius }: { url: string; radius: number }) {
  const map = useLoader(SurfaceMapLoader, import.meta.env.BASE_URL + url);
  return (
    <mesh>
      <sphereGeometry args={[radius, ...SEGMENTS]} />
      <meshStandardMaterial map={map} roughness={1} />
    </mesh>
  );
}
