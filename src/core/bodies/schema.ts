import { z } from 'zod';
import { BODY_IDS, KINDS } from './catalogue.ts';

export { BODY_IDS, KINDS, type BodyId } from './catalogue.ts';

const bodyId = z.enum(BODY_IDS as [string, ...string[]]);
const positive = z.number().finite().positive();

/** An orbit around the body's parent (the Sun, or Earth for the Moon). */
export const orbitSchema = z
  .object({
    /** Mean distance from the parent, 10⁶ km. */
    distanceE6Km: positive,
    /** 10⁶ km. */
    perihelionE6Km: positive,
    /** 10⁶ km. */
    aphelionE6Km: positive,
    /** Sidereal orbital period, days. */
    periodDays: positive,
    /** Mean orbital speed, km/s. */
    velocityKmS: positive,
    /** To the ecliptic, degrees. */
    inclinationDeg: z.number().finite().min(0).max(180),
    eccentricity: z.number().finite().min(0).lt(1),
  })
  .strict();

export const bodySchema = z
  .object({
    id: bodyId,
    name: z.string().min(1),
    kind: z.enum(KINDS),
    parent: bodyId.nullable(),
    /** JPL/NAIF ID, as used by Horizons (also accepted in deep links). */
    naifId: z.number().int().positive(),
    /** 10²⁴ kg. */
    massE24Kg: positive,
    /** Equatorial diameter, km (at the 1-bar level for the giants). */
    diameterKm: positive,
    /** Mean density, kg/m³. */
    densityKgM3: positive,
    /** Surface gravity at the equator, m/s² (at 1 bar for the giants). */
    gravityMS2: positive,
    /** km/s. */
    escapeVelocityKmS: positive,
    /** Sidereal rotation period, hours; negative when the rotation is retrograde. */
    rotationPeriodH: z
      .number()
      .finite()
      .refine((v) => v !== 0),
    /** Mean solar day, hours (sunrise to sunrise); null for the Sun. */
    dayLengthH: positive.nullable(),
    /** null for the Sun. */
    orbit: orbitSchema.nullable(),
    /** Axial tilt to the body's orbit (the Sun's to the ecliptic), degrees. */
    obliquityDeg: z.number().finite().min(0).max(180),
    /** °C. For the Sun, the photosphere's effective temperature. */
    meanTemperatureC: z.number().finite(),
    /** bar. null where there is no solid surface to measure at (the giants). */
    surfacePressureBar: z.number().finite().min(0).nullable(),
    /** Known moons; null for the Sun. */
    moons: z.number().int().min(0).nullable(),
    rings: z.boolean(),
    /** null when unknown. */
    magneticField: z.boolean().nullable(),
    /** null when known since antiquity (or for Earth itself). */
    discovery: z
      .object({ year: z.number().int(), discoverers: z.array(z.string().min(1)).min(1) })
      .strict()
      .nullable(),
  })
  .strict();

export type Body = z.infer<typeof bodySchema>;
export type Orbit = z.infer<typeof orbitSchema>;

export const bodiesSchema = z.array(bodySchema).length(BODY_IDS.length);
