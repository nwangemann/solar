import { useLoader } from '@react-three/fiber';
import { Component, Suspense, type ReactNode } from 'react';
import { SRGBColorSpace, TextureLoader, type Texture } from 'three';

/** Loads a colour map ready for a sphere: sRGB, with some anisotropic filtering for low views. */
class SurfaceMapLoader extends TextureLoader {
  override load(...args: Parameters<TextureLoader['load']>): Texture<HTMLImageElement> {
    const texture = super.load(...args);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }
}

interface Props {
  radius: number;
  /** Shown while the map loads, and alone when there is none. */
  color: string;
  /** Equirectangular map under `public/`, or null. Its centre (longitude 0) faces +x. */
  texture: string | null;
  segments: [number, number];
  roughness?: number;
}

/** A lit sphere with a surface map, plain-coloured until the map has loaded. */
export function TexturedSphere({ radius, color, texture, segments, roughness = 1 }: Props) {
  const plain = (
    <mesh>
      <sphereGeometry args={[radius, ...segments]} />
      <meshStandardMaterial color={color} roughness={roughness} />
    </mesh>
  );
  if (!texture) return plain;
  return (
    <KeepPlainOnError plain={plain}>
      <Suspense fallback={plain}>
        <Mapped url={texture} radius={radius} segments={segments} roughness={roughness} />
      </Suspense>
    </KeepPlainOnError>
  );
}

/** A map that fails to load (offline, missing file) leaves the sphere plain instead of breaking the scene. */
class KeepPlainOnError extends Component<
  { plain: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? this.props.plain : this.props.children;
  }
}

function Mapped({
  url,
  radius,
  segments,
  roughness,
}: {
  url: string;
  radius: number;
  segments: [number, number];
  roughness: number;
}) {
  const map = useLoader(SurfaceMapLoader, import.meta.env.BASE_URL + url);
  return (
    <mesh>
      <sphereGeometry args={[radius, ...segments]} />
      <meshStandardMaterial map={map} roughness={roughness} />
    </mesh>
  );
}
