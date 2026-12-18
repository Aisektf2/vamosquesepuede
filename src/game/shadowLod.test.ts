import test from 'node:test';
import assert from 'node:assert/strict';
import { computeEffectiveBudgets, getPresetSettings } from './graphicsSettings';
import {
  commitFarShadowCache,
  computeForwardLeadTargetXZ,
  createInitialFarShadowCacheState,
  shouldRefreshFarShadowCascade,
  snapTargetToShadowTexels,
} from './shadowLod';

test('shadowLod: light-space texel snapping locks static shadow grid across sub-texel camera motion', () => {
  const sunDir = { x: 0.45, y: 0.82, z: 0.35 };
  const frustumHalf = 32;
  const mapSize = 1024;
  const texelM = (frustumHalf * 2) / mapSize; // 0.0625m

  const a = snapTargetToShadowTexels(10.005, 1.2, -20.004, sunDir.x, sunDir.y, sunDir.z, frustumHalf, mapSize);
  const b = snapTargetToShadowTexels(10.012, 1.2, -19.998, sunDir.x, sunDir.y, sunDir.z, frustumHalf, mapSize);
  assert.ok(
    Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1e-6,
    'Sub-texel camera motion must snap to the exact same light-space texel center'
  );

  // Moving by >= 2 texels advances smoothly by quantized texel steps perpendicular to sunDir
  const c = snapTargetToShadowTexels(10.005 + texelM * 4, 1.2, -20.004, sunDir.x, sunDir.y, sunDir.z, frustumHalf, mapSize);
  const delta = Math.hypot(c.x - a.x, c.y - a.y, c.z - a.z);
  assert.ok(delta > texelM * 2, `Expected texel-grid step across larger offset, got ${delta}`);
});

test('shadowLod: forward lead shifts shadow coverage ahead along horizontal view direction', () => {
  const lead = computeForwardLeadTargetXZ(0, 0, 0, -1, 40, 0.36);
  assert.equal(lead.x, 0);
  assert.ok(Math.abs(lead.z - -14.4) < 1e-6, `Expected forward lead along -Z, got ${lead.z}`);

  // Handles zero-length direction gracefully
  const zeroLead = computeForwardLeadTargetXZ(5, -8, 0, 0, 40, 0.36);
  assert.deepEqual(zeroLead, { x: 5, z: -8 });
});

test('shadowLod: far cascade throttles updates on micro-motion and triggers on travel or sun shift', () => {
  const cache = createInitialFarShadowCacheState();
  const sunA = { x: 0.45, y: 0.82, z: 0.35 };
  const sunLen = Math.hypot(sunA.x, sunA.y, sunA.z);
  const normSunA = { x: sunA.x / sunLen, y: sunA.y / sunLen, z: sunA.z / sunLen };
  const posA = { x: 0, y: 0, z: 0 };

  // Initial state always refreshes
  assert.equal(shouldRefreshFarShadowCascade(cache, posA, normSunA, 210, 1024, 0.016), true);
  commitFarShadowCache(cache, posA, normSunA, 210, 1024);

  // Small 3m camera step with stable sun skips far shadow re-render
  assert.equal(
    shouldRefreshFarShadowCascade(cache, { x: 2.5, y: 0, z: -1.5 }, normSunA, 210, 1024, 0.016),
    false
  );

  // >= 18m travel triggers refresh so distant shadows follow player cleanly
  assert.equal(
    shouldRefreshFarShadowCascade(cache, { x: 20, y: 0, z: 0 }, normSunA, 210, 1024, 0.016),
    true
  );

  // Sun angle drift >= 0.7 degrees triggers immediate refresh
  const sunB = { x: 0.52, y: 0.78, z: 0.35 };
  const lenB = Math.hypot(sunB.x, sunB.y, sunB.z);
  assert.equal(
    shouldRefreshFarShadowCascade(
      cache,
      posA,
      { x: sunB.x / lenB, y: sunB.y / lenB, z: sunB.z / lenB },
      210,
      1024,
      0.016
    ),
    true
  );
});

test('shadowLod: graphics budgets provide tightened near cascade and wide far shadow LOD range', () => {
  const med = computeEffectiveBudgets(getPresetSettings('medium'));
  const high = computeEffectiveBudgets(getPresetSettings('high'));
  const ultra = computeEffectiveBudgets(getPresetSettings('ultra'));
  const low = computeEffectiveBudgets(getPresetSettings('low'));

  assert.equal(low.farShadowMapSize, 0);
  assert.ok(med.shadowFrustumM <= 30 && med.farShadowFrustumM >= 150);
  assert.ok(high.shadowFrustumM <= 36 && high.farShadowFrustumM >= 200);
  assert.ok(ultra.shadowFrustumM <= 44 && ultra.farShadowFrustumM >= 230);
  assert.ok(high.nearShadowCastChunkDistM < high.shadowCastChunkDistM);
});
