import type { RgbTuple, SolarLightingState } from './solarLighting';

export interface BuildingArchitecturalTuning {
  /** Max allowed sRGB albedo component (strictly <= 0.85 to avoid blown-out whites). */
  maxAlbedoSrgb: number;
  /** Minimum shadow luminance floor (prevents crushed blacks in crevices/shadows). */
  minShadowFloor: number;
  /** Direct solar irradiance response multiplier respecting angle of incidence. */
  sunDirectScale: number;
  /** Indirect sky dome bounce tint strength on shaded/ambient surfaces. */
  skyBounceStrength: number;
  /** Upward warm ground/sidewalk bounce strength under eaves and lower facades. */
  groundBounceStrength: number;
  /** Ground-level contact darkening along building bases and zocalos. */
  baseContactAo: number;
  /** Occlusion darkening in re-entrant corners, under eaves, and beneath balconies. */
  eaveCornerAo: number;
  /** Fresnel & sky environment reflection multiplier on glazing. */
  windowReflectivity: number;
  /** Dynamic dusk/night warm interior emission multiplier for lit windows. */
  windowNightEmission: number;
  /** Simulated interior depth/blinds contrast inside recessed glass panes. */
  windowInteriorDepth: number;
  /** Distance-coupled contrast compression for aerial depth reading. */
  atmosContrastFade: number;
  /** Distance-coupled desaturation toward fog scattering color. */
  atmosDesaturation: number;
}

export const DEFAULT_BUILDING_TUNING: BuildingArchitecturalTuning = {
  maxAlbedoSrgb: 0.83,
  minShadowFloor: 0.11,
  sunDirectScale: 1.04,
  skyBounceStrength: 0.68,
  groundBounceStrength: 0.36,
  baseContactAo: 0.50,
  eaveCornerAo: 0.46,
  windowReflectivity: 1.0,
  windowNightEmission: 1.0,
  windowInteriorDepth: 0.60,
  atmosContrastFade: 0.44,
  atmosDesaturation: 0.52,
};

export interface BuildingTuningSliderSpec {
  key: keyof BuildingArchitecturalTuning;
  label: string;
  group: 'pbr' | 'ao' | 'windows' | 'atmosphere';
  min: number;
  max: number;
  step: number;
}

export const BUILDING_TUNING_SLIDERS: ReadonlyArray<BuildingTuningSliderSpec> = [
  { key: 'maxAlbedoSrgb', label: 'Techo albedo máx.', group: 'pbr', min: 0.65, max: 0.85, step: 0.01 },
  { key: 'minShadowFloor', label: 'Piso mínimo sombra', group: 'pbr', min: 0.04, max: 0.24, step: 0.01 },
  { key: 'sunDirectScale', label: 'Respuesta solar directa', group: 'pbr', min: 0.7, max: 1.35, step: 0.02 },
  { key: 'skyBounceStrength', label: 'Rebote de cielo (GI)', group: 'pbr', min: 0.0, max: 1.25, step: 0.02 },
  { key: 'groundBounceStrength', label: 'Rebote de suelo (GI)', group: 'pbr', min: 0.0, max: 1.0, step: 0.02 },
  { key: 'baseContactAo', label: 'Oclusión base/zócalo', group: 'ao', min: 0.0, max: 0.85, step: 0.02 },
  { key: 'eaveCornerAo', label: 'AO esquinas/aleros/balcón', group: 'ao', min: 0.0, max: 0.85, step: 0.02 },
  { key: 'windowReflectivity', label: 'Reflejo cielo cristales', group: 'windows', min: 0.2, max: 1.6, step: 0.05 },
  { key: 'windowNightEmission', label: 'Emisión interior noche', group: 'windows', min: 0.0, max: 1.8, step: 0.05 },
  { key: 'windowInteriorDepth', label: 'Profundidad interior', group: 'windows', min: 0.0, max: 1.0, step: 0.05 },
  { key: 'atmosContrastFade', label: 'Atenuación contraste lejanía', group: 'atmosphere', min: 0.0, max: 0.85, step: 0.02 },
  { key: 'atmosDesaturation', label: 'Desaturación atmosférica', group: 'atmosphere', min: 0.0, max: 0.90, step: 0.02 },
];

function clampRange(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

function clamp01(v: number): number {
  return clampRange(v, 0, 1);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function sanitizeBuildingTuning(
  partial: Partial<BuildingArchitecturalTuning> | null | undefined
): BuildingArchitecturalTuning {
  const src = partial ?? {};
  return {
    maxAlbedoSrgb: clampRange(src.maxAlbedoSrgb ?? DEFAULT_BUILDING_TUNING.maxAlbedoSrgb, 0.65, 0.85),
    minShadowFloor: clampRange(src.minShadowFloor ?? DEFAULT_BUILDING_TUNING.minShadowFloor, 0.04, 0.24),
    sunDirectScale: clampRange(src.sunDirectScale ?? DEFAULT_BUILDING_TUNING.sunDirectScale, 0.7, 1.35),
    skyBounceStrength: clampRange(src.skyBounceStrength ?? DEFAULT_BUILDING_TUNING.skyBounceStrength, 0.0, 1.25),
    groundBounceStrength: clampRange(
      src.groundBounceStrength ?? DEFAULT_BUILDING_TUNING.groundBounceStrength,
      0.0,
      1.0
    ),
    baseContactAo: clampRange(src.baseContactAo ?? DEFAULT_BUILDING_TUNING.baseContactAo, 0.0, 0.85),
    eaveCornerAo: clampRange(src.eaveCornerAo ?? DEFAULT_BUILDING_TUNING.eaveCornerAo, 0.0, 0.85),
    windowReflectivity: clampRange(
      src.windowReflectivity ?? DEFAULT_BUILDING_TUNING.windowReflectivity,
      0.2,
      1.6
    ),
    windowNightEmission: clampRange(
      src.windowNightEmission ?? DEFAULT_BUILDING_TUNING.windowNightEmission,
      0.0,
      1.8
    ),
    windowInteriorDepth: clampRange(
      src.windowInteriorDepth ?? DEFAULT_BUILDING_TUNING.windowInteriorDepth,
      0.0,
      1.0
    ),
    atmosContrastFade: clampRange(src.atmosContrastFade ?? DEFAULT_BUILDING_TUNING.atmosContrastFade, 0.0, 0.85),
    atmosDesaturation: clampRange(src.atmosDesaturation ?? DEFAULT_BUILDING_TUNING.atmosDesaturation, 0.0, 0.9),
  };
}

/**
 * Clamps an sRGB `[0..1]` color so that:
 * - No channel exceeds `maxAlbedoSrgb` (hard capped <= 0.85 to eliminate clipped whites under sunlight),
 *   preserving hue by scaling proportionally.
 * - Dark colors stay above `minAlbedoSrgb` to avoid crushed blacks in crevices.
 */
export function clampPbrAlbedoRgb(
  r: number,
  g: number,
  b: number,
  maxAlbedoSrgb = DEFAULT_BUILDING_TUNING.maxAlbedoSrgb,
  minAlbedoSrgb = 0.06
): RgbTuple {
  const ceil = Math.min(0.85, Math.max(0.2, maxAlbedoSrgb));
  const floor = Math.max(0.02, Math.min(ceil * 0.5, minAlbedoSrgb));

  let nr = clamp01(r);
  let ng = clamp01(g);
  let nb = clamp01(b);

  const peak = Math.max(nr, ng, nb);
  if (peak > ceil && peak > 1e-5) {
    const scale = ceil / peak;
    nr *= scale;
    ng *= scale;
    nb *= scale;
  }

  const lowPeak = Math.max(nr, ng, nb);
  if (lowPeak < floor) {
    if (lowPeak > 1e-5) {
      const lift = floor / lowPeak;
      nr = Math.min(ceil, nr * lift);
      ng = Math.min(ceil, ng * lift);
      nb = Math.min(ceil, nb * lift);
    } else {
      nr = floor;
      ng = floor;
      nb = floor;
    }
  }

  return [nr, ng, nb];
}

export function calibrateHexAlbedo(
  hex: string,
  maxAlbedoSrgb = DEFAULT_BUILDING_TUNING.maxAlbedoSrgb,
  minAlbedoSrgb = 0.06
): RgbTuple {
  const clean = hex.startsWith('#') ? hex.slice(1) : hex;
  if (clean.length !== 6) {
    return clampPbrAlbedoRgb(0.72, 0.70, 0.66, maxAlbedoSrgb, minAlbedoSrgb);
  }
  const num = parseInt(clean, 16);
  if (!Number.isFinite(num)) {
    return clampPbrAlbedoRgb(0.72, 0.70, 0.66, maxAlbedoSrgb, minAlbedoSrgb);
  }
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  return clampPbrAlbedoRgb(r, g, b, maxAlbedoSrgb, minAlbedoSrgb);
}

export function rgbTupleToCssHex(rgb: RgbTuple): string {
  const toByte = (c: number) =>
    Math.max(0, Math.min(255, Math.round(clamp01(c) * 255)))
      .toString(16)
      .padStart(2, '0');
  return `#${toByte(rgb[0])}${toByte(rgb[1])}${toByte(rgb[2])}`;
}

/**
 * Computes corner ambient occlusion `[0.42 .. 1.0]` for vertex `B` on a building footprint
 * polygon ordered counter-clockwise in XZ (`area2 > 0`, matching `worldProps3d.ts`).
 *
 * - Concave / re-entrant inner corners (`crossY < 0`) receive strong contact occlusion (0.44..0.72).
 * - Right-angle / gentle outer corners receive subtle chamfer grounding (0.90..1.0).
 */
export function computeCornerOcclusionFactor(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number
): number {
  const ux = bx - ax;
  const uz = bz - az;
  const vx = cx - bx;
  const vz = cz - bz;
  const uLen = Math.hypot(ux, uz);
  const vLen = Math.hypot(vx, vz);
  if (uLen < 1e-4 || vLen < 1e-4) return 0.94;

  const crossY = (ux * vz - uz * vx) / (uLen * vLen); // + = outward convex turn (CCW), - = inward concave pocket
  const dot = (ux * vx + uz * vz) / (uLen * vLen); // +1 = straight, 0 = 90 deg, -1 = 180 hairpin

  if (crossY < -0.05) {
    // Re-entrant inner corner traps indirect sky light strongly
    const turnSeverity = clamp01((-crossY * 0.55) + clamp01(-dot) * 0.45);
    return clampRange(0.70 - turnSeverity * 0.26, 0.44, 0.72);
  }

  // Convex outer corners stay mostly open to the sky with subtle crevice anchor at 90deg turns
  const cornerTurn = clamp01(1 - Math.max(0, dot));
  return clampRange(1.0 - cornerTurn * 0.08, 0.90, 1.0);
}

export interface BuildingGlobalIlluminationState {
  solarHours: number;
  nightAmount: number;
  twilightAmount: number;
  rainAmount: number;
  fogDensity: number;
  skyBounceRgb: RgbTuple;
  groundBounceRgb: RgbTuple;
  shadowTintRgb: RgbTuple;
  atmosHazeRgb: RgbTuple;
  fogRgb: RgbTuple;
  sunDir: { x: number; y: number; z: number };
  windowNightCurve: number;
  unlitTintRgb: RgbTuple;
}

/**
 * Derives physically coherent indirect bounce (sky dome, ground/pavement bounce),
 * chromatic shadow tinting, atmospheric haze target, and dynamic window interior curve
 * directly from `SolarLightingState` so buildings stay locked to global lighting.
 */
export function computeBuildingGlobalIllumination(
  solar: SolarLightingState
): BuildingGlobalIlluminationState {
  const night = clamp01(solar.nightAmount);
  const twilight = clamp01(solar.twilight01);
  const rain = clamp01(solar.rainAmount);

  // Sky bounce blends horizon & zenith sky color, slightly richer blue by day, amber-violet at dusk
  const skyBounceRgb: RgbTuple = [
    clamp01(lerp(solar.hemiSkyRgb[0], solar.skyTopRgb[0], 0.22) * (0.94 + twilight * 0.14)),
    clamp01(lerp(solar.hemiSkyRgb[1], solar.skyTopRgb[1], 0.22) * (0.95 - twilight * 0.04)),
    clamp01(lerp(solar.hemiSkyRgb[2], solar.skyTopRgb[2], 0.22) * (1.02 - twilight * 0.10)),
  ];

  // Ground bounce reflects warm Andean sunlit concrete/terracotta upward during day, shifting cool slate at night
  const dayWarmGround: RgbTuple = [0.64, 0.56, 0.45];
  const twilightGround: RgbTuple = [0.46, 0.34, 0.30];
  const nightGround: RgbTuple = [0.16, 0.20, 0.30];
  const groundBounceRgb: RgbTuple = [
    lerp(lerp(dayWarmGround[0], twilightGround[0], twilight * 0.85), nightGround[0], night) *
      (1 - rain * 0.22),
    lerp(lerp(dayWarmGround[1], twilightGround[1], twilight * 0.85), nightGround[1], night) *
      (1 - rain * 0.18),
    lerp(lerp(dayWarmGround[2], twilightGround[2], twilight * 0.85), nightGround[2], night) *
      (1 - rain * 0.10),
  ];

  // Chromatic shadow tint: cerulean-cool in sunny day (complements warm sun), violet-slate at dusk, cool indigo at night
  const shadowTintRgb: RgbTuple = [
    lerp(lerp(0.28, 0.34, twilight), 0.18, night) * (1 - rain * 0.12),
    lerp(lerp(0.39, 0.30, twilight), 0.24, night) * (1 - rain * 0.08),
    lerp(lerp(0.58, 0.48, twilight), 0.38, night),
  ];

  // Atmospheric haze target mixes fog and lower horizon scattering so distant contrast fades naturally
  const atmosHazeRgb: RgbTuple = [
    clamp01(lerp(solar.fogRgb[0], solar.skyHorizonRgb[0], 0.34)),
    clamp01(lerp(solar.fogRgb[1], solar.skyHorizonRgb[1], 0.34)),
    clamp01(lerp(solar.fogRgb[2], solar.skyHorizonRgb[2], 0.34)),
  ];

  // Dynamic interior window lighting curve: dormant in bright midday, gently waking at golden dusk, glowing warmly at night
  const duskRamp = smoothstep(0.18, 0.88, twilight);
  const nightRamp = smoothstep(0.10, 0.82, night);
  const stormDuskBoost = rain * 0.24 * (1 - night * 0.5);
  const windowNightCurve = clamp01(Math.max(nightRamp, duskRamp * 0.68) + stormDuskBoost);

  return {
    solarHours: solar.solarHours,
    nightAmount: night,
    twilightAmount: twilight,
    rainAmount: rain,
    fogDensity: solar.fogDensity,
    skyBounceRgb,
    groundBounceRgb,
    shadowTintRgb,
    atmosHazeRgb,
    fogRgb: [solar.fogRgb[0], solar.fogRgb[1], solar.fogRgb[2]],
    sunDir: solar.sunDir,
    windowNightCurve,
    unlitTintRgb: [solar.unlitTintRgb[0], solar.unlitTintRgb[1], solar.unlitTintRgb[2]],
  };
}
