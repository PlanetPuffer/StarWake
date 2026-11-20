// The ground's detail, drawn per pixel over its per-vertex biome colours: grain, colour patches, rock strata on
// steep faces, sand ripples across the wind, snow on high level ground, a wet shore and glowing cracks near lava.
// One shader for every biome: a biome's look is its uniforms, and a part with no strength draws nothing.
import * as THREE from 'three';

/**
 * Per biome: grain (± brightness), colour patches (scale in units, the shade they turn toward as a multiplier of
 * the ground's colour, how far), and the parts its ground has, each null where it has none: strata (band spacing,
 * contrast) on steep faces, ripples (spacing, strength) on level ground, snow (its line above the mean ground,
 * strength), shore (band over the liquid, darkening), crust (crack scale, width, glow).
 */
export const GROUND_DETAIL = Object.freeze({
  rocky: {
    grain: 0.08, patch: { scale: 150, shade: [0.85, 0.8, 0.75], strength: 0.5 },
    strata: { spacing: 9, contrast: 0.18 }, ripples: null, snow: { above: 200, strength: 0.85 }, shore: null, crust: null,
  },
  ice: {
    grain: 0.06, patch: { scale: 180, shade: [0.9, 0.95, 1.08], strength: 0.4 },
    strata: null, ripples: null, snow: { above: 20, strength: 0.6 }, shore: null, crust: null,
  },
  desert: {
    grain: 0.07, patch: { scale: 160, shade: [1.06, 0.9, 0.8], strength: 0.5 },
    strata: { spacing: 6, contrast: 0.15 }, ripples: { spacing: 3.5, strength: 0.12 }, snow: null, shore: null, crust: null,
  },
  lava: {
    grain: 0.1, patch: { scale: 120, shade: [0.8, 0.75, 0.75], strength: 0.5 },
    strata: null, ripples: null, snow: null, shore: null, crust: { scale: 18, width: 0.06, glow: 1.4 },
  },
  ocean: {
    grain: 0.07, patch: { scale: 150, shade: [0.85, 0.95, 0.8], strength: 0.4 },
    strata: null, ripples: null, snow: null, shore: { band: 4, darken: 0.35 }, crust: null,
  },
});

/** The detail shader's uniforms for `terrain`, three-style ({ value }); a part the biome lacks has no strength. */
export function detailUniforms(terrain) {
  const { plan } = terrain;
  const d = GROUND_DETAIL[plan.biome];
  const { strata, ripples, snow, crust } = d;
  const shore = plan.liquid && d.shore;
  return {
    uFine: { value: 1 },
    uGrain: { value: d.grain },
    uPatch: { value: new THREE.Vector3(d.patch.scale, d.patch.strength, 0) },
    uPatchShade: { value: new THREE.Color(...d.patch.shade) },
    uStrata: { value: new THREE.Vector2(strata?.spacing ?? 1, strata?.contrast ?? 0) },
    uRipple: { value: new THREE.Vector4(Math.cos(plan.wind), Math.sin(plan.wind), ripples?.spacing ?? 1, ripples?.strength ?? 0) },
    uSnow: { value: new THREE.Vector2(terrain.mean + (snow?.above ?? 0), snow?.strength ?? 0) },
    uShore: { value: new THREE.Vector3(plan.liquid?.level ?? 0, shore ? shore.band : 1, shore ? shore.darken : 0) },
    uCrust: { value: new THREE.Vector3(crust?.scale ?? 1, crust?.width ?? 0, crust?.glow ?? 0) },
  };
}
