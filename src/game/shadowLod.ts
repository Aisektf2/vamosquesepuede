export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface FarShadowCacheState {
  lastSnapX: number;
  lastSnapY: number;
  lastSnapZ: number;
  lastSunX: number;
  lastSunY: number;
  lastSunZ: number;
  lastFrustumM: number;
  lastMapSize: number;
  elapsedSinceUpdateSec: number;
}

export function createInitialFarShadowCacheState(): FarShadowCacheState {
  return {
    lastSnapX: Number.NaN,
    lastSnapY: Number.NaN,
    lastSnapZ: Number.NaN,
    lastSunX: Number.NaN,
    lastSunY: Number.NaN,
    lastSunZ: Number.NaN,
    lastFrustumM: 0,
    lastMapSize: 0,
    elapsedSinceUpdateSec: 99,
  };
}

/**
 * Shifts the shadow cascade center ahead of the camera horizontal look vector so ~68%
 * of the frustum covers visible terrain in front rather than behind the camera.
 */
export function computeForwardLeadTargetXZ(
  targetX: number,
  targetZ: number,
  camForwardX: number,
  camForwardZ: number,
  frustumHalfM: number,
  leadFraction = 0.36
): { x: number; z: number } {
  const len = Math.hypot(camForwardX, camForwardZ);
  if (len < 1e-4 || frustumHalfM <= 0 || leadFraction <= 0) {
    return { x: targetX, z: targetZ };
  }
  const leadM = frustumHalfM * leadFraction;
  return {
    x: targetX + (camForwardX / len) * leadM,
    z: targetZ + (camForwardZ / len) * leadM,
  };
}

/**
 * Snaps an orthographic shadow camera target strictly to light-space texel increments
 * perpendicular to `sunDir`. Because the texel grid stays locked in light-view XY even when
 * the sun is angled, moving the camera never introduces sub-texel shadow edge crawl.
 */
export function snapTargetToShadowTexels(
  targetX: number,
  targetY: number,
  targetZ: number,
  sunDirX: number,
  sunDirY: number,
  sunDirZ: number,
  frustumHalfM: number,
  mapSize: number,
  texelMultiple = 1
): Vec3Tuple {
  if (mapSize <= 0 || frustumHalfM <= 0) {
    return { x: targetX, y: targetY, z: targetZ };
  }
  const sunLen = Math.hypot(sunDirX, sunDirY, sunDirZ) || 1;
  const fx = sunDirX / sunLen;
  const fy = sunDirY / sunLen;
  const fz = sunDirZ / sunLen;

  // Orthonormal light basis: cross(upRef, forward) -> lightRight; cross(forward, lightRight) -> lightUp
  const upRefX = 0;
  const upRefY = Math.abs(fy) > 0.98 ? 0 : 1;
  const upRefZ = Math.abs(fy) > 0.98 ? 1 : 0;

  let rx = upRefY * fz - upRefZ * fy;
  let ry = upRefZ * fx - upRefX * fz;
  let rz = upRefX * fy - upRefY * fx;
  const rLen = Math.hypot(rx, ry, rz) || 1;
  rx /= rLen;
  ry /= rLen;
  rz /= rLen;

  const ux = fy * rz - fz * ry;
  const uy = fz * rx - fx * rz;
  const uz = fx * ry - fy * rx;

  const rawTexel = (frustumHalfM * 2) / mapSize;
  const step = Math.max(0.01, rawTexel * Math.max(1, texelMultiple));

  const u = targetX * rx + targetY * ry + targetZ * rz;
  const v = targetX * ux + targetY * uy + targetZ * uz;
  const w = targetX * fx + targetY * fy + targetZ * fz;

  const uSnap = Math.round(u / step) * step;
  const vSnap = Math.round(v / step) * step;

  return {
    x: rx * uSnap + ux * vSnap + fx * w,
    y: ry * uSnap + uy * vSnap + fy * w,
    z: rz * uSnap + uz * vSnap + fz * w,
  };
}

/**
 * Decides whether the static Far Shadow LOD cascade needs re-rendering.
 * Returns true only on initialization/settings changes, meaningful camera travel (>= 16m),
 * noticeable sun angle drift (>= 0.012 rad), or periodic fallback refresh (>= 2.5s),
 * keeping 95%+ of frames free of far shadow rendering overhead.
 */
export function shouldRefreshFarShadowCascade(
  cache: FarShadowCacheState,
  snappedTarget: Vec3Tuple,
  sunDir: Vec3Tuple,
  frustumHalfM: number,
  mapSize: number,
  dtSec: number,
  force = false
): boolean {
  if (mapSize <= 0 || frustumHalfM <= 0) return false;
  if (
    force ||
    Number.isNaN(cache.lastSnapX) ||
    cache.lastFrustumM !== frustumHalfM ||
    cache.lastMapSize !== mapSize
  ) {
    return true;
  }

  const moveDistSq =
    (snappedTarget.x - cache.lastSnapX) ** 2 +
    (snappedTarget.y - cache.lastSnapY) ** 2 +
    (snappedTarget.z - cache.lastSnapZ) ** 2;
  const moveThresholdM = Math.max(12, frustumHalfM * 0.085);
  if (moveDistSq >= moveThresholdM * moveThresholdM) {
    return true;
  }

  const sunDot =
    sunDir.x * cache.lastSunX + sunDir.y * cache.lastSunY + sunDir.z * cache.lastSunZ;
  if (sunDot < 0.999928) {
    // ~0.68 degrees solar drift
    return true;
  }

  if (cache.elapsedSinceUpdateSec + Math.max(0, dtSec) >= 2.5) {
    return true;
  }

  return false;
}

export function commitFarShadowCache(
  cache: FarShadowCacheState,
  snappedTarget: Vec3Tuple,
  sunDir: Vec3Tuple,
  frustumHalfM: number,
  mapSize: number
): void {
  cache.lastSnapX = snappedTarget.x;
  cache.lastSnapY = snappedTarget.y;
  cache.lastSnapZ = snappedTarget.z;
  cache.lastSunX = sunDir.x;
  cache.lastSunY = sunDir.y;
  cache.lastSunZ = sunDir.z;
  cache.lastFrustumM = frustumHalfM;
  cache.lastMapSize = mapSize;
  cache.elapsedSinceUpdateSec = 0;
}
