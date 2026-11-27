import { SRGBColorSpace, TextureLoader, type Texture } from 'three';

/** Loads a colour map ready for a surface: sRGB, with some anisotropic filtering for low views. */
export class SurfaceMapLoader extends TextureLoader {
  override load(...args: Parameters<TextureLoader['load']>): Texture<HTMLImageElement> {
    const texture = super.load(...args);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }
}
