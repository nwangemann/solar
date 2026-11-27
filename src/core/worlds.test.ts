import { describe, expect, it } from 'vitest';
import { BODIES } from './bodies/index.ts';
import { SPACE_COLOR } from './palette.ts';
import {
  MOON,
  PLATFORM_HEIGHT,
  PLATFORM_WALK_RADIUS,
  WORLDS,
  WORLD_IDS,
  WORLD_RADIUS,
  daylight,
  direction,
  gravityOf,
  nameInSentence,
  parseHex,
  place,
  ringRadii,
  skyAt,
  walkRadius,
  worldFromHash,
  worldLink,
  type SkyState,
  type WorldLook,
} from './worlds.ts';

const deg = (rad: number) => (rad * 180) / Math.PI;
const dot = (a: { x: number; y: number; z: number }, b: typeof a) =>
  a.x * b.x + a.y * b.y + a.z * b.z;

describe('the Moon', () => {
  it('shows Earth about 1.9° across, its true size from the Moon', () => {
    const earth = MOON.sky.find((b) => b.id === 'earth');
    expect(earth).toBeDefined();
    expect(deg(2 * earth!.angularRadius)).toBeCloseTo(1.9, 1);
  });

  it('shows the Sun about half a degree across', () => {
    expect(deg(2 * MOON.sunAngularRadius)).toBeCloseTo(0.53, 2);
  });

  it('starts the figure with Earth 8° above its horizon', () => {
    const earth = MOON.sky[0]!.direction;
    const elevation = 90 - deg(Math.acos(dot(MOON.spawn.up, earth)));
    expect(elevation).toBeCloseTo(8, 9);
  });

  it('starts the figure in daylight', () => {
    expect(dot(MOON.spawn.up, MOON.sunDirection)).toBeGreaterThan(0.2);
  });

  it('uses unit directions', () => {
    for (const v of [MOON.spawn.up, MOON.sunDirection, ...MOON.sky.map((b) => b.direction)]) {
      expect(Math.hypot(v.x, v.y, v.z)).toBeCloseTo(1, 12);
    }
    expect(WORLD_RADIUS).toBeGreaterThan(0);
  });

  it('maps elevation and azimuth onto three’s axes', () => {
    expect(direction(90, 0).y).toBeCloseTo(1, 12);
    expect(direction(0, 90).z).toBeCloseTo(1, 12);
    expect(direction(0, 0).x).toBeCloseTo(1, 12);
  });
});

describe('names and gravity', () => {
  it('names bodies as a sentence needs', () => {
    expect(nameInSentence('moon')).toBe('the Moon');
    expect(nameInSentence('sun')).toBe('the Sun');
    expect(nameInSentence('mars')).toBe('Mars');
  });

  it('reads gravity from the data', () => {
    expect(gravityOf('moon')).toBe(1.6);
    expect(gravityOf('earth')).toBe(9.8);
  });
});

const looks: WorldLook[] = WORLD_IDS.map((id) => WORLDS[id]);

describe('every world', () => {
  it('covers every body except the Sun, each under its own id', () => {
    expect(WORLD_IDS.toSorted()).toEqual(
      BODIES.filter((b) => b.kind !== 'star')
        .map((b) => b.id)
        .toSorted(),
    );
    for (const id of WORLD_IDS) expect(WORLDS[id].id).toBe(id);
  });

  it.each(looks)('$id starts in daylight, away from the poles', (look) => {
    expect(dot(look.spawn.up, look.sunDirection)).toBeGreaterThan(0.5);
    expect(Math.abs(look.spawn.up.y)).toBeLessThan(Math.sin((50 * Math.PI) / 180));
    expect(daylight(dot(look.spawn.up, look.sunDirection))).toBe(1);
  });

  it.each(looks)('$id uses unit directions', (look) => {
    for (const v of [look.spawn.up, look.sunDirection, ...look.sky.map((b) => b.direction)]) {
      expect(Math.hypot(v.x, v.y, v.z)).toBeCloseTo(1, 12);
    }
  });

  it.each(looks)('$id has valid colours and a map named after it (or none)', (look) => {
    const colours = [
      look.color,
      look.light.ambientColor,
      look.atmosphere?.rim,
      look.atmosphere?.sky,
    ];
    for (const c of colours) if (c) expect(() => parseHex(c)).not.toThrow();
    if (look.texture) expect(look.texture).toBe(`textures/${look.id}.webp`);
  });

  it('puts the gas and ice giants, and only them, on a platform', () => {
    const giants = looks.filter((l) => l.ground === 'platform').map((l) => l.id);
    expect(giants).toEqual(['jupiter', 'saturn', 'uranus', 'neptune']);
    // The data agrees: no solid surface to measure a pressure at.
    for (const id of giants) {
      expect(BODIES.find((b) => b.id === id)?.surfacePressureBar).toBeNull();
    }
    expect(walkRadius(WORLDS.jupiter)).toBe(WORLD_RADIUS + PLATFORM_HEIGHT);
    expect(walkRadius(WORLDS.mars)).toBe(WORLD_RADIUS);
    expect(PLATFORM_WALK_RADIUS).toBeLessThan(WORLD_RADIUS / 2);
  });

  it('shows the Sun smaller the farther out the world', () => {
    const planets = [
      'mercury',
      'venus',
      'earth',
      'mars',
      'jupiter',
      'saturn',
      'uranus',
      'neptune',
      'pluto',
    ] as const;
    const sizes = planets.map((id) => WORLDS[id].sunAngularRadius);
    for (let i = 1; i < sizes.length; i++) expect(sizes[i]).toBeLessThan(sizes[i - 1]!);
    // About 1/30 of a degree from Neptune.
    expect(deg(2 * WORLDS.neptune.sunAngularRadius)).toBeCloseTo(0.018, 3);
    expect(WORLDS.moon.sunAngularRadius).toBe(WORLDS.earth.sunAngularRadius);
  });

  it('shows the Moon about half a degree across from Earth', () => {
    const moon = WORLDS.earth.sky.find((b) => b.id === 'moon');
    expect(deg(2 * moon!.angularRadius)).toBeCloseTo(0.52, 2);
  });
});

describe('Saturn’s rings', () => {
  it('only Saturn draws rings', () => {
    expect(looks.filter((l) => l.rings).map((l) => l.id)).toEqual(['saturn']);
    expect(ringRadii(WORLDS.mars)).toBeNull();
  });

  it('scales the main rings with the planet: 1.24 to 2.27 Saturn radii', () => {
    const r = ringRadii(WORLDS.saturn)!;
    expect(r.inner / WORLD_RADIUS).toBeCloseTo(1.239, 3);
    expect(r.outer / WORLD_RADIUS).toBeCloseTo(2.269, 3);
  });

  it('rises above the horizon toward the equator from the spawn', () => {
    // A point on the rings' outer edge under the spawn's meridian, seen from the spawn.
    const up = WORLDS.saturn.spawn.up;
    const r = ringRadii(WORLDS.saturn)!;
    const lon = Math.atan2(up.z, up.x);
    const ring = { x: r.outer * Math.cos(lon), y: 0, z: r.outer * Math.sin(lon) };
    const eye = { x: up.x * WORLD_RADIUS, y: up.y * WORLD_RADIUS, z: up.z * WORLD_RADIUS };
    const d = { x: ring.x - eye.x, y: ring.y - eye.y, z: ring.z - eye.z };
    const elevation = deg(Math.asin(dot(d, up) / Math.hypot(d.x, d.y, d.z)));
    expect(elevation).toBeGreaterThan(20);
    expect(elevation).toBeLessThan(45);
  });
});

describe('the sky through the day', () => {
  const space = parseHex(SPACE_COLOR);
  const out: SkyState = { r: 0, g: 0, b: 0, stars: 0, sunDisc: 0 };

  it('fades through twilight', () => {
    expect(daylight(-0.5)).toBe(0);
    expect(daylight(0)).toBeGreaterThan(0);
    expect(daylight(0)).toBeLessThan(1);
    expect(daylight(0.5)).toBe(1);
  });

  it('stays space-black with stars on an airless world', () => {
    skyAt(WORLDS.moon.atmosphere, 1, space, space, out);
    expect(out).toMatchObject({ ...space, stars: 1, sunDisc: 1 });
  });

  it('turns blue by day on Earth and hides the stars, then gives them back at night', () => {
    const day = parseHex(WORLDS.earth.atmosphere.sky);
    skyAt(WORLDS.earth.atmosphere, 1, space, day, out);
    expect(out).toMatchObject({ ...day, stars: 0, sunDisc: 1 });
    skyAt(WORLDS.earth.atmosphere, 0, space, day, out);
    expect(out).toMatchObject({ ...space, stars: 1 });
  });

  it('hides the Sun and stars under Venus’s clouds', () => {
    const day = parseHex(WORLDS.venus.atmosphere.sky);
    skyAt(WORLDS.venus.atmosphere, 0, space, day, out);
    expect(out).toMatchObject({ stars: 0, sunDisc: 0 });
  });

  it('keeps Pluto’s sky black: its haze is too thin to light it', () => {
    skyAt(WORLDS.pluto.atmosphere, 1, space, space, out);
    expect(out).toMatchObject({ ...space, stars: 1 });
  });
});

describe('places and links', () => {
  it('puts east longitude toward −z', () => {
    expect(place(0, 90).z).toBeCloseTo(-1, 12);
    expect(place(90, 0).y).toBeCloseTo(1, 12);
  });

  it('reads a world from the hash', () => {
    expect(worldFromHash('#/mars')).toBe('mars');
    expect(worldFromHash('#/Saturn')).toBe('saturn');
    expect(worldFromHash('#mars')).toBe('mars');
    expect(worldFromHash('#/sun')).toBeNull();
    expect(worldFromHash('')).toBeNull();
    expect(worldFromHash('#/constructor')).toBeNull();
  });

  it('reads NAIF ids and names, as JPL Horizons numbers bodies', () => {
    expect(worldFromHash('#/499')).toBe('mars');
    expect(worldFromHash('#/301')).toBe('moon');
    expect(worldFromHash('#/399')).toBe('earth');
    expect(worldFromHash('#/999')).toBe('pluto');
    expect(worldFromHash('#/MARS')).toBe('mars');
    expect(worldFromHash('#/10')).toBeNull();
    expect(worldFromHash('#/%E0%A4%A')).toBeNull();
  });

  it('writes the canonical link', () => {
    for (const id of WORLD_IDS) expect(worldFromHash(worldLink(id))).toBe(id);
    expect(worldLink('mars')).toBe('#/mars');
  });
});
