import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDING_TUNING_SLIDERS,
  DEFAULT_BUILDING_TUNING,
  calibrateHexAlbedo,
  clampPbrAlbedoRgb,
  computeBuildingGlobalIllumination,
  computeCornerOcclusionFactor,
  sanitizeBuildingTuning,
} from './buildingLighting';
import { computeSolarLightingState } from './solarLighting';
import { createInitialWeather } from './weather';

test('clampPbrAlbedoRgb and calibrateHexAlbedo keep albedos <= 0.85 while avoiding crushed blacks and preserving hue', () => {
  const brightWhite = calibrateHexAlbedo('#f8f4ec');
  assert.ok(
    Math.max(...brightWhite) <= DEFAULT_BUILDING_TUNING.maxAlbedoSrgb + 1e-6,
    `Calibrated white (${brightWhite.join(',')}) must not exceed maxAlbedoSrgb`
  );
  assert.ok(Math.max(...brightWhite) <= 0.85, 'Peak sRGB albedo must strictly stay <= 0.85');
  assert.ok(brightWhite[0] > brightWhite[2], 'Warm off-white hue order (R > B) must be preserved');

  const pureWhite = clampPbrAlbedoRgb(1.0, 1.0, 1.0, 0.99);
  assert.ok(Math.max(...pureWhite) <= 0.85, 'Hard ceiling enforces <= 0.85 even if caller requests higher');

  const nearBlack = clampPbrAlbedoRgb(0.0, 0.01, 0.005);
  assert.ok(Math.max(...nearBlack) >= 0.059, 'Crushed dark colors are lifted to readable minimum floor');
});

test('computeCornerOcclusionFactor darkens concave re-entrant corners vs open convex corners', () => {
  // CCW L-shaped footprint in XZ:
  // (0,0) -> (10,0) -> (10,4) -> (4,4) -> (4,10) -> (0,10)
  // At (4,4): incoming u = (4-10, 4-4) = (-6, 0), outgoing v = (4-4, 10-4) = (0, 6)
  const concaveAo = computeCornerOcclusionFactor(10, 4, 4, 4, 4, 10);
  // At (10,0): incoming u = (10, 0), outgoing v = (0, 4) -> outward 90deg convex corner
  const convexAo = computeCornerOcclusionFactor(0, 0, 10, 0, 10, 4);
  // Straight colinear edge: (0,0) -> (5,0) -> (10,0)
  const flatAo = computeCornerOcclusionFactor(0, 0, 5, 0, 10, 0);

  assert.ok(concaveAo <= 0.72, `Concave re-entrant corner AO (${concaveAo}) must significantly darken`);
  assert.ok(convexAo >= 0.88, `Convex outer corner AO (${convexAo}) must remain open to sky bounce`);
  assert.ok(flatAo >= 0.99, `Flat straight wall edge AO (${flatAo}) should be unoccluded`);
  assert.ok(concaveAo < convexAo - 0.15, 'Concave pocket must be noticeably darker than convex corner');
});

test('computeBuildingGlobalIllumination couples shadow tint, sky bounce, ground bounce, and window lighting to solar cycle', () => {
  const clear = createInitialWeather();
  const noon = computeBuildingGlobalIllumination(computeSolarLightingState(12.0, clear));
  const dusk = computeBuildingGlobalIllumination(computeSolarLightingState(17.75, clear));
  const nightWeather = { ...clear, current: 'night' as const, next: 'night' as const, blend: 1 };
  const night = computeBuildingGlobalIllumination(computeSolarLightingState(22.5, nightWeather));

  // Daytime sky bounce is cooler/bluer than red channel
  assert.ok(noon.skyBounceRgb[2] > noon.skyBounceRgb[0], 'Daytime sky bounce must carry cerulean blue skylight');
  // Daytime ground bounce is warmer than sky bounce blue channel
  assert.ok(noon.groundBounceRgb[0] > noon.groundBounceRgb[2], 'Daytime ground bounce must carry warm stone/soil reflection');
  // Dusk shadow tint shifts warmer than midday shadow tint
  assert.ok(dusk.shadowTintRgb[0] >= noon.shadowTintRgb[0], 'Twilight shadow fill stays softly balanced vs cool day shadows');
  // Dynamic windows turn on cleanly across dusk -> night while staying quiet at midday
  assert.ok(noon.windowNightCurve < 0.08, `Midday windows (${noon.windowNightCurve}) should stay off/dim`);
  assert.ok(
    dusk.windowNightCurve > 0.35 && night.windowNightCurve > 0.9,
    `Dusk (${dusk.windowNightCurve}) and night (${night.windowNightCurve}) windows must graduate warmly`
  );
});

test('sanitizeBuildingTuning clamps out-of-range inputs and covers all slider definitions', () => {
  const sanitized = sanitizeBuildingTuning({
    maxAlbedoSrgb: 0.98,
    minShadowFloor: -1,
    eaveCornerAo: 4.2,
    windowNightEmission: -0.5,
  });
  assert.equal(sanitized.maxAlbedoSrgb, 0.85);
  assert.equal(sanitized.minShadowFloor, 0.04);
  assert.equal(sanitized.eaveCornerAo, 0.85);
  assert.equal(sanitized.windowNightEmission, 0);

  for (const spec of BUILDING_TUNING_SLIDERS) {
    assert.ok(spec.key in DEFAULT_BUILDING_TUNING, `Slider key ${spec.key} must exist on tuning state`);
    assert.ok(DEFAULT_BUILDING_TUNING[spec.key] >= spec.min && DEFAULT_BUILDING_TUNING[spec.key] <= spec.max);
  }
});
