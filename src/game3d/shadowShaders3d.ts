import * as THREE from 'three';

let shadowChunksPatched = false;

/**
 * Patches Three.js global shadow shader chunks once at startup:
 * 1. Upgrades PCF shadow filtering from 5 to 8 rotated Vogel disk hardware PCF taps
 *    with interleaved gradient noise, eliminating jagged sawtooth shadow edges ("borde de sierra")
 *    at minimal GPU cost.
 * 2. Adds seamless 2-cascade Shadow LOD blending between `directionalLights[0]` (Near Crisp)
 *    and `directionalLights[1]` (Far Static/Throttled LOD, intensity = 0) with soft outer fadeout
 *    and zero duplicate directional BRDF work.
 */
export function installShadowLodShaderChunks(): void {
  if (shadowChunksPatched) return;

  // 1. Upgrade 5-tap PCF Vogel disk to 8-tap rotated Vogel disk in shadowmap_pars_fragment
  const old5Tap = `shadow = (
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
\t\t\t\t) * 0.2;`;

  const new8Tap = `shadow = (
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 8, phi ) * radius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 8, phi ) * radius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 8, phi ) * radius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 8, phi ) * radius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 8, phi ) * radius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 5, 8, phi ) * radius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 6, 8, phi ) * radius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 7, 8, phi ) * radius, shadowCoord.z ) )
\t\t\t\t) * 0.125;`;

  if (THREE.ShaderChunk.shadowmap_pars_fragment.includes(old5Tap)) {
    THREE.ShaderChunk.shadowmap_pars_fragment =
      THREE.ShaderChunk.shadowmap_pars_fragment.replace(old5Tap, new8Tap);
  }

  // 2. Patch directional light shadow loop in lights_fragment_begin for seamless 2-cascade Shadow LOD
  const oldDirLoop = `#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
\tDirectionalLight directionalLight;
\t#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
\tDirectionalLightShadow directionalLightShadow;
\t#endif
\t#pragma unroll_loop_start
\tfor ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
\t\tdirectionalLight = directionalLights[ i ];
\t\tgetDirectionalLightInfo( directionalLight, directLight );
\t\t#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
\t\tdirectionalLightShadow = directionalLightShadows[ i ];
\t\tdirectLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
\t\t#endif
\t\tRE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
\t}
\t#pragma unroll_loop_end
#endif`;

  const newDirLoop = `#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
\tDirectionalLight directionalLight;
\t#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
\tDirectionalLightShadow directionalLightShadow;
\t#endif
\t#pragma unroll_loop_start
\tfor ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
\t\tdirectionalLight = directionalLights[ i ];
\t\tgetDirectionalLightInfo( directionalLight, directLight );
\t\tif ( dot( directLight.color, vec3( 1.0 ) ) > 0.0001 ) {
\t\t\t#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
\t\t\t\tdirectionalLightShadow = directionalLightShadows[ i ];
\t\t\t\t#if ( UNROLLED_LOOP_INDEX == 0 ) && ( NUM_DIR_LIGHT_SHADOWS >= 2 )
\t\t\t\t\tif ( directLight.visible && receiveShadow ) {
\t\t\t\t\t\tfloat caldasNearSh = getShadow( directionalShadowMap[ 0 ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ 0 ] );
\t\t\t\t\t\tvec3 caldasSc0 = vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w;
\t\t\t\t\t\tfloat caldasNearEdge = max( abs( caldasSc0.x - 0.5 ), abs( caldasSc0.y - 0.5 ) ) * 2.0;
\t\t\t\t\t\tfloat caldasFarMix = ( caldasSc0.x < 0.0 || caldasSc0.x > 1.0 || caldasSc0.y < 0.0 || caldasSc0.y > 1.0 || caldasSc0.z > 1.0 || caldasSc0.z < 0.0 )
\t\t\t\t\t\t\t? 1.0
\t\t\t\t\t\t\t: smoothstep( 0.72, 0.96, caldasNearEdge );
\t\t\t\t\t\tif ( caldasFarMix > 0.001 ) {
\t\t\t\t\t\t\tDirectionalLightShadow caldasFarLS = directionalLightShadows[ 1 ];
\t\t\t\t\t\t\tfloat caldasFarSh = getShadow( directionalShadowMap[ 1 ], caldasFarLS.shadowMapSize, caldasFarLS.shadowIntensity, caldasFarLS.shadowBias, caldasFarLS.shadowRadius, vDirectionalShadowCoord[ 1 ] );
\t\t\t\t\t\t\tvec3 caldasSc1 = vDirectionalShadowCoord[ 1 ].xyz / vDirectionalShadowCoord[ 1 ].w;
\t\t\t\t\t\t\tfloat caldasFarEdge = max( abs( caldasSc1.x - 0.5 ), abs( caldasSc1.y - 0.5 ) ) * 2.0;
\t\t\t\t\t\t\tfloat caldasFarFade = ( caldasSc1.x < 0.0 || caldasSc1.x > 1.0 || caldasSc1.y < 0.0 || caldasSc1.y > 1.0 || caldasSc1.z > 1.0 )
\t\t\t\t\t\t\t\t? 1.0
\t\t\t\t\t\t\t\t: smoothstep( 0.82, 1.0, caldasFarEdge );
\t\t\t\t\t\t\tcaldasFarSh = mix( caldasFarSh, 1.0, caldasFarFade );
\t\t\t\t\t\t\tcaldasNearSh = mix( caldasNearSh, caldasFarSh, caldasFarMix );
\t\t\t\t\t\t}
\t\t\t\t\t\tdirectLight.color *= caldasNearSh;
\t\t\t\t\t}
\t\t\t\t#else
\t\t\t\t\tif ( directLight.visible && receiveShadow ) {
\t\t\t\t\t\tfloat caldasSingleSh = getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] );
\t\t\t\t\t\tvec3 caldasScS = vDirectionalShadowCoord[ i ].xyz / vDirectionalShadowCoord[ i ].w;
\t\t\t\t\t\tfloat caldasEdgeS = max( abs( caldasScS.x - 0.5 ), abs( caldasScS.y - 0.5 ) ) * 2.0;
\t\t\t\t\t\tcaldasSingleSh = mix( caldasSingleSh, 1.0, smoothstep( 0.84, 1.0, caldasEdgeS ) );
\t\t\t\t\t\tdirectLight.color *= caldasSingleSh;
\t\t\t\t\t}
\t\t\t\t#endif
\t\t\t#endif
\t\t\tRE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
\t\t}
\t}
\t#pragma unroll_loop_end
#endif`;

  if (THREE.ShaderChunk.lights_fragment_begin.includes(oldDirLoop)) {
    THREE.ShaderChunk.lights_fragment_begin =
      THREE.ShaderChunk.lights_fragment_begin.replace(oldDirLoop, newDirLoop);
  }

  shadowChunksPatched = true;
}
