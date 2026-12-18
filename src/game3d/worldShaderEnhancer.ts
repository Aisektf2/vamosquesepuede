import * as THREE from 'three';
import {
  DEFAULT_BUILDING_TUNING,
  type BuildingArchitecturalTuning,
  type BuildingGlobalIlluminationState,
} from '../game/buildingLighting';

export interface WorldGiUniformBundle {
  wetness: { value: number };
  nightBlend: { value: number };
  twilightBlend: { value: number };
  rainAmount: { value: number };
  windowNightCurve: { value: number };
  skyBounceColor: { value: THREE.Color };
  groundBounceColor: { value: THREE.Color };
  shadowTintColor: { value: THREE.Color };
  atmosHazeColor: { value: THREE.Color };
  sunDirection: { value: THREE.Vector3 };
  maxAlbedoSrgb: { value: number };
  minShadowFloor: { value: number };
  sunDirectScale: { value: number };
  skyBounceStrength: { value: number };
  groundBounceStrength: { value: number };
  baseContactAo: { value: number };
  eaveCornerAo: { value: number };
  windowReflectivity: { value: number };
  windowNightEmission: { value: number };
  windowInteriorDepth: { value: number };
  atmosContrastFade: { value: number };
  atmosDesaturation: { value: number };
}

export function createWorldGiUniformBundle(
  initialTuning: BuildingArchitecturalTuning = DEFAULT_BUILDING_TUNING
): WorldGiUniformBundle {
  return {
    wetness: { value: 0 },
    nightBlend: { value: 0 },
    twilightBlend: { value: 0 },
    rainAmount: { value: 0 },
    windowNightCurve: { value: 0 },
    skyBounceColor: { value: new THREE.Color().setRGB(0.45, 0.65, 0.94, THREE.SRGBColorSpace) },
    groundBounceColor: { value: new THREE.Color().setRGB(0.60, 0.52, 0.42, THREE.SRGBColorSpace) },
    shadowTintColor: { value: new THREE.Color().setRGB(0.28, 0.39, 0.58, THREE.SRGBColorSpace) },
    atmosHazeColor: { value: new THREE.Color().setRGB(0.74, 0.83, 0.90, THREE.SRGBColorSpace) },
    sunDirection: { value: new THREE.Vector3(0.45, 0.82, 0.35).normalize() },
    maxAlbedoSrgb: { value: initialTuning.maxAlbedoSrgb },
    minShadowFloor: { value: initialTuning.minShadowFloor },
    sunDirectScale: { value: initialTuning.sunDirectScale },
    skyBounceStrength: { value: initialTuning.skyBounceStrength },
    groundBounceStrength: { value: initialTuning.groundBounceStrength },
    baseContactAo: { value: initialTuning.baseContactAo },
    eaveCornerAo: { value: initialTuning.eaveCornerAo },
    windowReflectivity: { value: initialTuning.windowReflectivity },
    windowNightEmission: { value: initialTuning.windowNightEmission },
    windowInteriorDepth: { value: initialTuning.windowInteriorDepth },
    atmosContrastFade: { value: initialTuning.atmosContrastFade },
    atmosDesaturation: { value: initialTuning.atmosDesaturation },
  };
}

export function syncWorldGiUniformBundle(
  bundle: WorldGiUniformBundle,
  gi: BuildingGlobalIlluminationState,
  tuning: BuildingArchitecturalTuning
): void {
  bundle.wetness.value = gi.rainAmount;
  bundle.nightBlend.value = gi.nightAmount;
  bundle.twilightBlend.value = gi.twilightAmount;
  bundle.rainAmount.value = gi.rainAmount;
  bundle.windowNightCurve.value = gi.windowNightCurve;

  bundle.skyBounceColor.value.setRGB(
    gi.skyBounceRgb[0],
    gi.skyBounceRgb[1],
    gi.skyBounceRgb[2],
    THREE.SRGBColorSpace
  );
  bundle.groundBounceColor.value.setRGB(
    gi.groundBounceRgb[0],
    gi.groundBounceRgb[1],
    gi.groundBounceRgb[2],
    THREE.SRGBColorSpace
  );
  bundle.shadowTintColor.value.setRGB(
    gi.shadowTintRgb[0],
    gi.shadowTintRgb[1],
    gi.shadowTintRgb[2],
    THREE.SRGBColorSpace
  );
  bundle.atmosHazeColor.value.setRGB(
    gi.atmosHazeRgb[0],
    gi.atmosHazeRgb[1],
    gi.atmosHazeRgb[2],
    THREE.SRGBColorSpace
  );
  bundle.sunDirection.value.set(gi.sunDir.x, gi.sunDir.y, gi.sunDir.z);

  bundle.maxAlbedoSrgb.value = tuning.maxAlbedoSrgb;
  bundle.minShadowFloor.value = tuning.minShadowFloor;
  bundle.sunDirectScale.value = tuning.sunDirectScale;
  bundle.skyBounceStrength.value = tuning.skyBounceStrength;
  bundle.groundBounceStrength.value = tuning.groundBounceStrength;
  bundle.baseContactAo.value = tuning.baseContactAo;
  bundle.eaveCornerAo.value = tuning.eaveCornerAo;
  bundle.windowReflectivity.value = tuning.windowReflectivity;
  bundle.windowNightEmission.value = tuning.windowNightEmission;
  bundle.windowInteriorDepth.value = tuning.windowInteriorDepth;
  bundle.atmosContrastFade.value = tuning.atmosContrastFade;
  bundle.atmosDesaturation.value = tuning.atmosDesaturation;
}

export interface WorldMaterialEnhancerOptions {
  /** Strength of sky-hemisphere indirect cavity AO on vertical/recessed faces (0..0.55) */
  cavityAo?: number;
  /** How strongly vertex color darkness attenuates indirect bounce vs direct sunlight (0..0.75) */
  vertexAoIndirectBoost?: number;
  /** Adds subtle grazing sky Fresnel reflection on roads/asphalt (modulated by rain wetness) */
  asphaltWetFresnel?: boolean;
  /** Enables per-vertex `attribute vec2 aArchAo` (base height above ground + overhang distance) */
  useArchAo?: boolean;
  /** Enables strict architectural PBR albedo clamping & enhanced GI shadow/bounce coupling */
  isArchitecture?: boolean;
  /** Enables atmospheric distance contrast/saturation fade coupled to global fog */
  atmosphericDepth?: boolean;
  /** Shared rain wetness uniform (0..1) */
  wetnessUniform?: { value: number };
  /** Shared night blend uniform (0..1) */
  nightBlendUniform?: { value: number };
  /** Full shared GI & real-time tuning uniform bundle */
  giUniforms?: WorldGiUniformBundle;
}

const ATMOS_DISTANCE_PARS = `
  uniform float uAtmosContrastFade;
  uniform float uAtmosDesaturation;
`;

const ATMOS_DISTANCE_FOG_HOOK = `
  #ifdef USE_FOG
    {
      float caldasFogExp = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth * 1.25);
      float caldasDistT = clamp(max(caldasFogExp * 1.35, smoothstep(70.0, 580.0, vFogDepth) * 0.72), 0.0, 1.0);
      float caldasLuma = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
      vec3 caldasDesat = mix(gl_FragColor.rgb, vec3(caldasLuma), caldasDistT * uAtmosDesaturation);
      gl_FragColor.rgb = mix(caldasDesat, fogColor, caldasDistT * uAtmosContrastFade * 0.56);
    }
  #endif
  #include <fog_fragment>
`;

/**
 * Shared shader enhancement for MeshStandardMaterial via `onBeforeCompile` with stable `customProgramCacheKey`:
 * 1. Enforces coherent PBR albedo ceiling (<= uMaxAlbedoSrgb) and preserves dark crevice detail.
 * 2. Applies base-contact, re-entrant corner, eave (`alero`), and under-balcony occlusion (`aArchAo`).
 * 3. Tints indirect GI bounce & shadows continuously with live sky, ground bounce, and sun angle.
 * 4. Couples distant contrast and saturation cleanly to atmospheric fog (`vFogDepth`).
 */
export function enhanceWorldStandardMaterial(
  mat: THREE.MeshStandardMaterial,
  opts: WorldMaterialEnhancerOptions
): THREE.MeshStandardMaterial {
  const cavityAo = opts.cavityAo ?? 0.28;
  const vertexAoBoost = opts.vertexAoIndirectBoost ?? 0.35;
  const asphaltWet = opts.asphaltWetFresnel ?? false;
  const useArchAo = opts.useArchAo ?? false;
  const isArch = opts.isArchitecture ?? useArchAo;
  const atmosDepth = opts.atmosphericDepth ?? isArch;
  const gi = opts.giUniforms;

  const wetnessUniform = gi?.wetness ?? opts.wetnessUniform ?? { value: 0 };
  const nightBlendUniform = gi?.nightBlend ?? opts.nightBlendUniform ?? { value: 0 };
  const skyBounceColor = gi?.skyBounceColor ?? { value: new THREE.Color(0x6b9de8) };
  const groundBounceColor = gi?.groundBounceColor ?? { value: new THREE.Color(0x968268) };
  const shadowTintColor = gi?.shadowTintColor ?? { value: new THREE.Color(0x476394) };
  const sunDirection = gi?.sunDirection ?? { value: new THREE.Vector3(0.45, 0.82, 0.35) };
  const maxAlbedoSrgb = gi?.maxAlbedoSrgb ?? { value: DEFAULT_BUILDING_TUNING.maxAlbedoSrgb };
  const minShadowFloor = gi?.minShadowFloor ?? { value: DEFAULT_BUILDING_TUNING.minShadowFloor };
  const sunDirectScale = gi?.sunDirectScale ?? { value: DEFAULT_BUILDING_TUNING.sunDirectScale };
  const skyBounceStrength = gi?.skyBounceStrength ?? { value: DEFAULT_BUILDING_TUNING.skyBounceStrength };
  const groundBounceStrength = gi?.groundBounceStrength ?? { value: DEFAULT_BUILDING_TUNING.groundBounceStrength };
  const baseContactAo = gi?.baseContactAo ?? { value: DEFAULT_BUILDING_TUNING.baseContactAo };
  const eaveCornerAo = gi?.eaveCornerAo ?? { value: DEFAULT_BUILDING_TUNING.eaveCornerAo };
  const atmosContrastFade = gi?.atmosContrastFade ?? { value: DEFAULT_BUILDING_TUNING.atmosContrastFade };
  const atmosDesaturation = gi?.atmosDesaturation ?? { value: DEFAULT_BUILDING_TUNING.atmosDesaturation };

  const cacheKey = `caldas-world-gi-v4:${cavityAo.toFixed(2)}:${vertexAoBoost.toFixed(2)}:${asphaltWet ? 1 : 0}:${useArchAo ? 1 : 0}:${isArch ? 1 : 0}:${atmosDepth ? 1 : 0}`;
  mat.customProgramCacheKey = () => cacheKey;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCavityAo = { value: cavityAo };
    shader.uniforms.uVertexAoBoost = { value: vertexAoBoost };
    shader.uniforms.uWetness = wetnessUniform;
    shader.uniforms.uNightBlend = nightBlendUniform;
    shader.uniforms.uSkyBounceColor = skyBounceColor;
    shader.uniforms.uGroundBounceColor = groundBounceColor;
    shader.uniforms.uShadowTintColor = shadowTintColor;
    shader.uniforms.uSunDirection = sunDirection;
    shader.uniforms.uMaxAlbedoSrgb = maxAlbedoSrgb;
    shader.uniforms.uMinShadowFloor = minShadowFloor;
    shader.uniforms.uSunDirectScale = sunDirectScale;
    shader.uniforms.uSkyBounceStrength = skyBounceStrength;
    shader.uniforms.uGroundBounceStrength = groundBounceStrength;
    shader.uniforms.uBaseContactAo = baseContactAo;
    shader.uniforms.uEaveCornerAo = eaveCornerAo;
    shader.uniforms.uAtmosContrastFade = atmosContrastFade;
    shader.uniforms.uAtmosDesaturation = atmosDesaturation;

    const vertHeader =
      'uniform vec3 uSunDirection;\n' +
      'varying vec3 vCaldasSkyUpView;\n' +
      'varying vec3 vCaldasSunDirView;\n' +
      (useArchAo ? 'attribute vec2 aArchAo;\nvarying vec2 vCaldasArchAo;\n' : '');

    shader.vertexShader =
      vertHeader +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vCaldasSkyUpView = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        vCaldasSunDirView = normalize((viewMatrix * vec4(uSunDirection, 0.0)).xyz);
        ${useArchAo ? 'vCaldasArchAo = aArchAo;' : ''}`
      );

    const fragUniforms =
      'varying vec3 vCaldasSkyUpView;\n' +
      'varying vec3 vCaldasSunDirView;\n' +
      (useArchAo ? 'varying vec2 vCaldasArchAo;\n' : '') +
      'uniform float uCavityAo;\n' +
      'uniform float uVertexAoBoost;\n' +
      'uniform float uWetness;\n' +
      'uniform float uNightBlend;\n' +
      'uniform vec3 uSkyBounceColor;\n' +
      'uniform vec3 uGroundBounceColor;\n' +
      'uniform vec3 uShadowTintColor;\n' +
      'uniform float uMaxAlbedoSrgb;\n' +
      'uniform float uMinShadowFloor;\n' +
      'uniform float uSunDirectScale;\n' +
      'uniform float uSkyBounceStrength;\n' +
      'uniform float uGroundBounceStrength;\n' +
      'uniform float uBaseContactAo;\n' +
      'uniform float uEaveCornerAo;\n' +
      ATMOS_DISTANCE_PARS;

    let frag = fragUniforms + shader.fragmentShader;

    if (isArch) {
      frag = frag.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          // Enforce strict PBR albedo cap (<= uMaxAlbedoSrgb in sRGB) to eliminate blown-out whites
          float caldasMaxLin = pow(clamp(uMaxAlbedoSrgb, 0.50, 0.85), 2.2);
          float caldasPeakLin = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
          if (caldasPeakLin > caldasMaxLin && caldasPeakLin > 0.0001) {
            diffuseColor.rgb *= caldasMaxLin / caldasPeakLin;
          }
        }`
      );
    }

    const fragHook = `
      #include <lights_fragment_end>
      {
        float caldasNightRelax = clamp(uNightBlend, 0.0, 1.0);
        float caldasEffCavity = uCavityAo * (1.0 - caldasNightRelax * 0.62);
        float caldasEffVertBoost = uVertexAoBoost * (1.0 - caldasNightRelax * 0.55);
        vec3 caldasSkyUpVec = normalize(vCaldasSkyUpView);
        float caldasSkyUp = clamp(dot(normal, caldasSkyUpVec) * 0.5 + 0.5, 0.0, 1.0);
        float caldasSkyAo = mix(1.0 - caldasEffCavity, 1.04, smoothstep(0.18, 0.94, caldasSkyUp));

        #ifdef USE_COLOR
          float caldasVertLum = clamp(dot(vColor.rgb, vec3(0.299, 0.587, 0.114)), 0.15, 1.05);
          caldasSkyAo *= mix(1.0, clamp(caldasVertLum, 0.42, 1.04), caldasEffVertBoost);
        #endif

        ${
          useArchAo
            ? `
          float caldasBaseContact = 1.0 - uBaseContactAo * (1.0 - caldasNightRelax * 0.50) * (1.0 - smoothstep(0.0, 1.75, vCaldasArchAo.x));
          float caldasEaveOverhang = 1.0 - uEaveCornerAo * (1.0 - caldasNightRelax * 0.48) * (1.0 - smoothstep(0.0, 1.55, vCaldasArchAo.y));
          caldasSkyAo *= clamp(caldasBaseContact * caldasEaveOverhang, 0.28, 1.04);
        `
            : ''
        }

        // Direct sunlight incidence response (prevents clipping on grazed/unlit surfaces, sharpens sun-facing planes)
        float caldasSunNdotL = clamp(dot(normal, normalize(vCaldasSunDirView)), 0.0, 1.0);
        float caldasIncidenceGain = mix(1.0, 0.94 + 0.14 * pow(caldasSunNdotL, 0.85), ${isArch ? '1.0' : '0.45'});
        reflectedLight.directDiffuse *= (${isArch ? 'uSunDirectScale' : '1.08'}) * caldasIncidenceGain;

        // Global Illumination shadow-vs-sun tinting: sky bounce & warm ground bounce tint shaded faces
        float caldasDirectLum = dot(reflectedLight.directDiffuse, vec3(0.2126, 0.7152, 0.0722));
        float caldasShadowMask = 1.0 - smoothstep(0.02, 0.34, caldasDirectLum);

        reflectedLight.indirectDiffuse *= caldasSkyAo;

        ${
          isArch
            ? `
          vec3 caldasSkyIndirectTint = mix(vec3(1.0), uSkyBounceColor * 1.45 + vec3(0.30), uSkyBounceStrength * (0.40 + 0.60 * caldasSkyUp) * (0.35 + 0.65 * caldasShadowMask));
          reflectedLight.indirectDiffuse *= caldasSkyIndirectTint;

          // Subtle warm ground bounce reflected upward onto undersides & lower facades
          float caldasGroundWeight = pow(1.0 - caldasSkyUp, 1.15) * (0.35 + 0.65 * caldasShadowMask);
          ${
            useArchAo
              ? 'caldasGroundWeight *= (0.45 + 0.55 * (1.0 - smoothstep(0.0, 8.5, vCaldasArchAo.x)));'
              : ''
          }
          reflectedLight.indirectDiffuse += diffuseColor.rgb * uGroundBounceColor * (uGroundBounceStrength * 0.24 * caldasGroundWeight * caldasSkyAo);

          // Chromatic non-crushed shadow floor so crevices & shadowed walls always read cleanly
          vec3 caldasShadowFloor = diffuseColor.rgb * uShadowTintColor * (uMinShadowFloor * (0.72 + 0.38 * caldasSkyAo));
          reflectedLight.indirectDiffuse = max(reflectedLight.indirectDiffuse, caldasShadowFloor);
        `
            : ''
        }

        reflectedLight.indirectDiffuse += diffuseColor.rgb * uShadowTintColor * (0.095 * caldasNightRelax);
        reflectedLight.indirectSpecular *= mix(0.68 + caldasNightRelax * 0.20, 1.06, caldasSkyUp) * mix(0.45, 1.0, caldasSkyAo);

        ${
          asphaltWet
            ? `
          float caldasNdotV = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
          float caldasFresnel = pow(1.0 - caldasNdotV, 4.0);
          vec3 caldasSkyGlint = mix(uSkyBounceColor * 0.58, vec3(0.62, 0.76, 0.88), uWetness);
          reflectedLight.indirectSpecular += caldasSkyGlint * caldasFresnel * (0.045 + uWetness * 0.24);
        `
            : ''
        }
      }
    `;

    frag = frag.replace('#include <lights_fragment_end>', fragHook);
    if (atmosDepth) {
      frag = frag.replace('#include <fog_fragment>', ATMOS_DISTANCE_FOG_HOOK);
    }

    shader.fragmentShader = frag;
  };

  return mat;
}

/**
 * Enhances LOD1 & LOD2 MeshLambertMaterial buildings so GI indirect bounce, contact AO,
 * sky-tinted shadow floors, and atmospheric distance fade match LOD0 cleanly without popping.
 */
export function enhanceWorldLambertMaterial(
  mat: THREE.MeshLambertMaterial,
  giUniforms: WorldGiUniformBundle,
  opts?: { isLod2?: boolean; cavityAo?: number }
): THREE.MeshLambertMaterial {
  const isLod2 = opts?.isLod2 ?? false;
  const cavityAo = opts?.cavityAo ?? (isLod2 ? 0.22 : 0.30);
  const cacheKey = `caldas-lambert-gi-v2:${isLod2 ? 1 : 0}:${cavityAo.toFixed(2)}`;
  mat.customProgramCacheKey = () => cacheKey;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCavityAo = { value: cavityAo };
    shader.uniforms.uNightBlend = giUniforms.nightBlend;
    shader.uniforms.uSkyBounceColor = giUniforms.skyBounceColor;
    shader.uniforms.uGroundBounceColor = giUniforms.groundBounceColor;
    shader.uniforms.uShadowTintColor = giUniforms.shadowTintColor;
    shader.uniforms.uMaxAlbedoSrgb = giUniforms.maxAlbedoSrgb;
    shader.uniforms.uMinShadowFloor = giUniforms.minShadowFloor;
    shader.uniforms.uSunDirectScale = giUniforms.sunDirectScale;
    shader.uniforms.uSkyBounceStrength = giUniforms.skyBounceStrength;
    shader.uniforms.uGroundBounceStrength = giUniforms.groundBounceStrength;
    shader.uniforms.uAtmosContrastFade = giUniforms.atmosContrastFade;
    shader.uniforms.uAtmosDesaturation = giUniforms.atmosDesaturation;

    shader.vertexShader =
      'varying vec3 vCaldasSkyUpView;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vCaldasSkyUpView = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);`
      );

    const fragHeader =
      'varying vec3 vCaldasSkyUpView;\n' +
      'uniform float uCavityAo;\n' +
      'uniform float uNightBlend;\n' +
      'uniform vec3 uSkyBounceColor;\n' +
      'uniform vec3 uGroundBounceColor;\n' +
      'uniform vec3 uShadowTintColor;\n' +
      'uniform float uMaxAlbedoSrgb;\n' +
      'uniform float uMinShadowFloor;\n' +
      'uniform float uSunDirectScale;\n' +
      'uniform float uSkyBounceStrength;\n' +
      'uniform float uGroundBounceStrength;\n' +
      ATMOS_DISTANCE_PARS;

    let frag = fragHeader + shader.fragmentShader;

    frag = frag.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        float caldasMaxLin = pow(clamp(uMaxAlbedoSrgb, 0.50, 0.85), 2.2);
        float caldasPeakLin = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
        if (caldasPeakLin > caldasMaxLin && caldasPeakLin > 0.0001) {
          diffuseColor.rgb *= caldasMaxLin / caldasPeakLin;
        }
      }`
    );

    frag = frag.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      {
        float caldasNightRelax = clamp(uNightBlend, 0.0, 1.0);
        float caldasSkyUp = clamp(dot(normal, normalize(vCaldasSkyUpView)) * 0.5 + 0.5, 0.0, 1.0);
        float caldasSkyAo = mix(1.0 - uCavityAo * (1.0 - caldasNightRelax * 0.58), 1.03, smoothstep(0.18, 0.94, caldasSkyUp));
        float caldasDirectLum = dot(reflectedLight.directDiffuse, vec3(0.2126, 0.7152, 0.0722));
        float caldasShadowMask = 1.0 - smoothstep(0.02, 0.34, caldasDirectLum);

        reflectedLight.directDiffuse *= uSunDirectScale;
        reflectedLight.indirectDiffuse *= caldasSkyAo;
        reflectedLight.indirectDiffuse *= mix(vec3(1.0), uSkyBounceColor * 1.40 + vec3(0.30), uSkyBounceStrength * (0.40 + 0.60 * caldasSkyUp) * (0.35 + 0.65 * caldasShadowMask));
        reflectedLight.indirectDiffuse += diffuseColor.rgb * uGroundBounceColor * (uGroundBounceStrength * 0.16 * pow(1.0 - caldasSkyUp, 1.15) * caldasShadowMask);
        vec3 caldasShadowFloor = diffuseColor.rgb * uShadowTintColor * (uMinShadowFloor * 0.95);
        reflectedLight.indirectDiffuse = max(reflectedLight.indirectDiffuse, caldasShadowFloor);
      }`
    );

    frag = frag.replace('#include <fog_fragment>', ATMOS_DISTANCE_FOG_HOOK);
    shader.fragmentShader = frag;
  };

  return mat;
}

/**
 * Architectural Window & Interior Glazing Shader (`MeshStandardMaterial`):
 * - Separates matte dielectric wood/stone mullions & frames (`roughness 0.78, metalness 0, emissive 0`)
 *   from crisp specular glass panes (`roughness 0.05..0.11`).
 * - Uses per-bay `attribute vec4 aWinMeta` (glassStyle, roomSeed, floorNorm, occupancyBias) and
 *   view-space tangent parallax to simulate interior curtains/blinds/depth behind the glass.
 * - Varies between high-reflectivity sky/environment architectural glazing and warm multi-temperature
 *   interior rooms that stay dim/off by day and graduate smoothly through dusk and night.
 */
export function enhanceWindowGlassMaterial(
  mat: THREE.MeshStandardMaterial,
  giUniforms: WorldGiUniformBundle
): THREE.MeshStandardMaterial {
  mat.customProgramCacheKey = () => 'caldas-arch-window-v2';

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNightBlend = giUniforms.nightBlend;
    shader.uniforms.uTwilightBlend = giUniforms.twilightBlend;
    shader.uniforms.uWindowNightCurve = giUniforms.windowNightCurve;
    shader.uniforms.uSkyBounceColor = giUniforms.skyBounceColor;
    shader.uniforms.uShadowTintColor = giUniforms.shadowTintColor;
    shader.uniforms.uWindowReflectivity = giUniforms.windowReflectivity;
    shader.uniforms.uWindowNightEmission = giUniforms.windowNightEmission;
    shader.uniforms.uWindowInteriorDepth = giUniforms.windowInteriorDepth;
    shader.uniforms.uAtmosContrastFade = giUniforms.atmosContrastFade;
    shader.uniforms.uAtmosDesaturation = giUniforms.atmosDesaturation;

    shader.vertexShader =
      'attribute vec4 aWinMeta;\n' +
      'attribute vec2 aArchAo;\n' +
      'varying vec4 vCaldasWinMeta;\n' +
      'varying vec2 vCaldasArchAo;\n' +
      'varying vec3 vCaldasSkyUpView;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vCaldasWinMeta = aWinMeta;
        vCaldasArchAo = aArchAo;
        vCaldasSkyUpView = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);`
      );

    const fragHeader =
      'varying vec4 vCaldasWinMeta;\n' +
      'varying vec2 vCaldasArchAo;\n' +
      'varying vec3 vCaldasSkyUpView;\n' +
      'uniform float uNightBlend;\n' +
      'uniform float uTwilightBlend;\n' +
      'uniform float uWindowNightCurve;\n' +
      'uniform vec3 uSkyBounceColor;\n' +
      'uniform vec3 uShadowTintColor;\n' +
      'uniform float uWindowReflectivity;\n' +
      'uniform float uWindowNightEmission;\n' +
      'uniform float uWindowInteriorDepth;\n' +
      ATMOS_DISTANCE_PARS;

    let frag = fragHeader + shader.fragmentShader;

    frag = frag.replace(
      '#include <metalnessmap_fragment>',
      `#include <metalnessmap_fragment>
      float caldasGlassMask = 0.0;
      float caldasGlassStyle = clamp(vCaldasWinMeta.x, 0.0, 1.0);
      // Quantize interpolated per-quad attributes so every pixel in a window bay shares an identical seed (zero float-jitter noise)
      float caldasBayIdx = floor(vMapUv.x * 2.0 + 0.002);
      float caldasQRoom = floor(vCaldasWinMeta.y * 100.0 + 0.5);
      float caldasQFloor = floor(vCaldasWinMeta.z * 16.0 + 0.5);
      float caldasBayHash = fract(sin(dot(vec2(caldasQRoom * 1.37 + caldasBayIdx * 19.13, caldasQFloor * 7.73 + caldasBayIdx * 3.11), vec2(12.9898, 78.233))) * 437.5453);
      float caldasRoomSeed = fract(vCaldasWinMeta.y * 0.55 + caldasBayHash * 0.45);
      float caldasFloorNorm = caldasGlassStyle >= 0.0 ? clamp(vCaldasWinMeta.z, 0.0, 1.0) : 0.0;
      float caldasOccBias = clamp(vCaldasWinMeta.w * 0.55 + caldasBayHash * 0.45, 0.0, 1.0);
      vec2 caldasPaneUv = vec2(0.5);
      #ifdef USE_MAP
        {
          // Matches 256x128 two-bay window atlas layout cleanly
          float bayU = fract(vMapUv.x * 2.0);
          float bayV = fract(vMapUv.y);
          float inOuterBox = step(0.145, bayU) * step(bayU, 0.855) * step(0.115, bayV) * step(bayV, 0.885);
          // Matte architectural mullions: vertical center bar + two horizontal transoms
          float mVert = 1.0 - step(0.478, bayU) * step(bayU, 0.522);
          float mTop = 1.0 - step(0.588, bayV) * step(bayV, 0.628);
          float mBot = 1.0 - step(0.268, bayV) * step(bayV, 0.302);
          caldasGlassMask = inOuterBox * mVert * mTop * mBot;
          caldasPaneUv = vec2((bayU - 0.145) / 0.710, (bayV - 0.115) / 0.770);
        }
      #endif
      // Frame & sill = crisp matte dielectric; glass = low-roughness reflector
      roughnessFactor = mix(0.78, mix(0.11, 0.05, caldasGlassStyle), caldasGlassMask);
      metalnessFactor = mix(0.0, mix(0.08, 0.24, caldasGlassStyle), caldasGlassMask);
      // Darken glass diffuse substrate so sky reflections + recessed interior depth read cleanly
      diffuseColor.rgb = mix(
        diffuseColor.rgb * 0.88,
        mix(vec3(0.022, 0.036, 0.058), vec3(0.038, 0.068, 0.108), caldasGlassStyle),
        caldasGlassMask
      );`
    );

    frag = frag.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      {
        float caldasEaveAo = 1.0 - 0.34 * (1.0 - smoothstep(0.0, 1.35, vCaldasArchAo.y));
        reflectedLight.indirectDiffuse *= caldasEaveAo;
        reflectedLight.indirectDiffuse = max(
          reflectedLight.indirectDiffuse,
          diffuseColor.rgb * uShadowTintColor * 0.12
        );

        if (caldasGlassMask > 0.5) {
          vec3 caldasViewDir = normalize(vViewPosition);
          float caldasNdotV = clamp(dot(normal, caldasViewDir), 0.0, 1.0);
          float caldasFresnel = pow(1.0 - caldasNdotV, 3.2);

          // Parallax-shifted interior depth (curtains, blinds, ceiling falloff)
          vec3 caldasUpV = normalize(vCaldasSkyUpView);
          vec3 caldasTanU = normalize(cross(caldasUpV, normal) + vec3(1e-4, 0.0, 0.0));
          vec2 caldasPar = vec2(dot(-caldasViewDir, caldasTanU), dot(-caldasViewDir, caldasUpV));
          vec2 caldasRoomUv = clamp(caldasPaneUv + caldasPar * (0.13 * uWindowInteriorDepth), 0.0, 1.0);

          float caldasBlindPhase = fract(caldasRoomSeed * 13.7 + caldasFloorNorm * 5.3);
          float caldasShutterH = smoothstep(0.16, 0.68, 1.0 - abs(caldasRoomUv.y - 0.5) * 1.55);
          float caldasBlindSlats = 0.84 + 0.16 * sin(caldasRoomUv.y * 22.0 + caldasBlindPhase * 6.28);
          float caldasDrapes = smoothstep(0.08, 0.45, abs(caldasRoomUv.x - 0.5) * 2.0);
          float caldasRoomMask = mix(1.0, caldasShutterH * caldasBlindSlats * (1.0 - caldasDrapes * 0.36), uWindowInteriorDepth);

          // Environment / sky reflection captured strongly at grazing angles and on modern glazing
          float caldasReflMix = uWindowReflectivity * (0.38 + 0.78 * caldasFresnel) * mix(0.78, 1.48, caldasGlassStyle);
          reflectedLight.indirectSpecular *= caldasReflMix;
          vec3 caldasSkyReflTint = mix(uSkyBounceColor * 0.42, vec3(0.11, 0.18, 0.28), uNightBlend);
          float caldasSkyGrad = smoothstep(0.10, 0.95, caldasPaneUv.y);
          reflectedLight.indirectSpecular += caldasSkyReflTint * (0.20 + 0.78 * caldasFresnel) * (0.72 + 0.38 * caldasSkyGrad) * caldasReflMix * caldasEaveAo;

          // Subtle daytime recessed room readability vs graduated dusk/night interior glow
          float caldasDaySilhouette = (1.0 - uWindowNightCurve) * 0.032 * uWindowInteriorDepth * caldasRoomMask * (1.0 - caldasGlassStyle * 0.65);
          float caldasThreshold = mix(0.56, 0.26, uWindowNightCurve);
          // Ground floors (low floorNorm) and warm residential buildings tend to stay active into evening
          float caldasLitProb = clamp(caldasOccBias + (1.0 - caldasFloorNorm) * 0.18 - caldasGlassStyle * 0.20, 0.0, 1.0);
          float caldasRoomActive = smoothstep(caldasThreshold - 0.06, caldasThreshold + 0.08, caldasLitProb);

          // Multi-temperature realistic indoor lighting palette
          vec3 caldasWarmLamp = vec3(1.0, 0.68, 0.34);
          vec3 caldasSoftRoom = vec3(0.98, 0.84, 0.60);
          vec3 caldasAmberDusk = vec3(0.96, 0.56, 0.24);
          vec3 caldasCoolScreen = vec3(0.62, 0.78, 0.96);
          vec3 caldasRoomCol = caldasRoomSeed < 0.42
            ? caldasWarmLamp
            : (caldasRoomSeed < 0.76 ? caldasSoftRoom : (caldasRoomSeed < 0.90 ? caldasAmberDusk : caldasCoolScreen));

          float caldasNightStrength = uWindowNightCurve * uWindowNightEmission * caldasRoomActive;
          float caldasVerticalGrad = mix(0.72, 1.14, caldasRoomUv.y);
          totalEmissiveRadiance = caldasRoomCol * (caldasDaySilhouette + caldasNightStrength * 0.74 * caldasRoomMask * caldasVerticalGrad);
        } else {
          // Architectural frames never glow emissively
          totalEmissiveRadiance = vec3(0.0);
        }
      }`
    );

    frag = frag.replace('#include <fog_fragment>', ATMOS_DISTANCE_FOG_HOOK);
    shader.fragmentShader = frag;
  };

  return mat;
}

/**
 * Enhances the distant horizon skyline billboard-cross material (`MeshBasicMaterial`)
 * so contrast & saturation fade seamlessly with global atmospheric fog depth.
 */
export function enhanceSkylineAtmosphericMaterial(
  mat: THREE.MeshBasicMaterial,
  giUniforms: WorldGiUniformBundle
): THREE.MeshBasicMaterial {
  mat.customProgramCacheKey = () => 'caldas-skyline-atmos-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uAtmosContrastFade = giUniforms.atmosContrastFade;
    shader.uniforms.uAtmosDesaturation = giUniforms.atmosDesaturation;
    shader.fragmentShader =
      ATMOS_DISTANCE_PARS +
      shader.fragmentShader.replace('#include <fog_fragment>', ATMOS_DISTANCE_FOG_HOOK);
  };
  return mat;
}
