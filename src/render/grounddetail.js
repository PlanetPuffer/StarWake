// The ground's detail, drawn per pixel over its per-vertex biome colours: grain, colour patches, rock strata on
// steep faces, sand ripples across the wind, snow on high level ground, a wet shore with shallows and foam at the sea,
// glowing cracks near lava (and an alien world's faint veins, running in stretches through its ground), a city's
// streets, and an overgrowth region's green (moss on the level, vines up the faces).
// One shader for every biome: a biome's look is its uniforms, and a part with no strength draws nothing.
import * as THREE from 'three';
import { AVENUE, CITY_BLOCK } from '../gen/city.js';
import { MAX_CITY_RELAYS, MAX_DISTRICTS } from '../gen/districts.js';
import { GROWTH } from '../gen/overlays.js';
import { landings } from '../sim/landingforce.js';
import { RELIEF, RELIEF_LOOK, RELIEF_PARS, reliefUniforms } from './relief.js';
import { STREET_WEAR, streetUniforms } from './streetwear.js';

/**
 * Per biome: grain (± brightness) and the scale of its colour patches in units (a wild ground takes both from relief.js's
 * pictures instead), the shade the patches turn toward as a multiplier of the ground's colour and how far, and the parts its ground has, each null where it has none: strata (band spacing,
 * contrast) on steep faces, ripples (spacing, strength) on level ground, snow (its line above the mean ground,
 * strength), shore (band over the liquid, darkening), sea (the seabed's colour just under the water and deep under
 * it, that depth, the foam's strength at the waterline), crust (crack scale, width, glow, its light's colour, how far over
 * the liquid it lasts (null: everywhere), how much it pulses, and optionally its gaps: the level of a broad noise
 * below which the cracks thin out to nothing, so they run in stretches rather than netting all the ground), streets
 * (the block they run round and their width: asphalt centred on every multiple of the block, a dashed line down the
 * middle), growth (the green an overgrowth region turns the ground and the props on it, and how far).
 */
export const GROUND_DETAIL = Object.freeze({
  rocky: {
    patch: { shade: [0.75, 0.68, 0.6], strength: 0.8 },
    strata: null, ripples: null, snow: { above: 200, strength: 0.85 }, shore: null, sea: null, crust: null, streets: null,
    growth: { color: [0.3, 0.42, 0.16], strength: 0.8 },
  },
  ice: {
    patch: { shade: [0.9, 0.95, 1.08], strength: 0.8 },
    strata: null, ripples: null, snow: { above: 20, strength: 0.6 }, shore: null, sea: null, crust: null, streets: null,
    growth: null,
  },
  desert: {
    patch: { shade: [1.06, 0.9, 0.8], strength: 0.8 },
    strata: null, ripples: { spacing: 3.5, strength: 0.25 }, snow: null, shore: null, sea: null, crust: null, streets: null,
    growth: null,
  },
  forest: {
    patch: { shade: [0.8, 0.86, 0.7], strength: 0.8 },
    strata: null, ripples: null, snow: null, shore: null, sea: null, crust: null, streets: null,
    growth: null,
  },
  lava: {
    patch: { shade: [0.8, 0.75, 0.75], strength: 0.8 },
    strata: null, ripples: null, snow: null, shore: null, sea: null, crust: { scale: 18, width: 0.042, glow: 1.1, color: [1, 0.42, 0.12], reach: 40, pulse: 0 }, streets: null,
    growth: null,
  },
  ocean: {
    patch: { shade: [0.85, 0.95, 0.8], strength: 0.8 },
    strata: null, ripples: null, snow: null, shore: { band: 6, darken: 0.35 },
    sea: { shallow: [0.25, 0.75, 0.72], deep: [0.05, 0.22, 0.38], depth: 18, foam: 0.8 }, crust: null, streets: null,
    growth: { color: [0.24, 0.46, 0.18], strength: 0.8 },
  },
  // The land round your own base (gen/baseplan.js): bedded cliffs over a clear river.
  base: {
    grain: 0.2, patch: { scale: 130, shade: [0.78, 0.9, 0.7], strength: 0.75 },
    strata: { spacing: 24, contrast: 0.12 }, ripples: null, snow: null, shore: { band: 6, darken: 0.35 },
    sea: { shallow: [0.5, 0.78, 0.74], deep: [0.1, 0.24, 0.42], depth: 22, foam: 0.8 }, crust: null, streets: null,
    growth: null,
  },
  city: {
    grain: 0.15, patch: { scale: 200, shade: [0.92, 0.92, 0.96], strength: 0.5 },
    strata: null, ripples: null, snow: null, shore: null, sea: null, crust: null, streets: { block: CITY_BLOCK, width: AVENUE },
    growth: null,
  },
  // Living ground: soft folds on its faces, and faint aqua veins running through it in stretches, the growths on it
  // among them: thin lines that breathe slowly, an accent on the violet and green, never bright enough to bloom.
  alien: {
    patch: { shade: [1.12, 0.85, 1.1], strength: 0.8 },
    strata: null, ripples: null, snow: null, shore: null, sea: null,
    crust: { scale: 56, width: 0.015, glow: 0.35, color: [0.22, 1, 0.82], reach: null, pulse: 0.35, gaps: 0.5 }, streets: null,
    growth: null,
  },
});

const CRUST_EVERYWHERE = 1e6; // a crack light with no reach fades out this far over the liquid's level (or 0): never

/**
 * How many plots the streets shader reads: the most districts a city has, two pads each (dome and generator), a shield
 * network's rooftop relays' pads, and its landmark.
 */
export const PLOTS = 2 * MAX_DISTRICTS + MAX_CITY_RELAYS + 1;

/**
 * The detail shader's uniforms for `terrain`, three-style ({ value }); a part the biome lacks has no strength. A
 * city's streets stop short of its plots (`uPlots`, PLOTS of [x, z, r], unused ones r 0): each of its levelled pads
 * (out halfway across its rim) and the foot of its `landmark` (out to its reach), so no asphalt runs under them.
 */
export function detailUniforms(terrain, landmark) {
  const { plan } = terrain;
  const d = GROUND_DETAIL[plan.biome];
  const { strata, ripples, snow, crust, streets } = d;
  const growth = d.growth && plan.overlay?.kind === 'overgrowth' ? plan.overlay : null;
  const shore = plan.liquid && d.shore, sea = plan.liquid && d.sea;
  const plots = streets ? [...terrain.pads.map((p) => [p.x, p.z, p.radius + p.rim / 2]), ...(landmark ? [[landmark.x, landmark.z, landmark.reach]] : [])] : [];
  if (plots.length > PLOTS) throw new Error(`${plots.length} plots for the streets to stop at, past PLOTS`);
  return {
    uFine: { value: 1 },
    uGrain: { value: d.grain ?? 0 },
    uPatch: { value: new THREE.Vector3(d.patch.scale ?? 1, d.patch.strength, 0) },
    uPatchShade: { value: new THREE.Color(...d.patch.shade) },
    uStrata: { value: new THREE.Vector2(strata?.spacing ?? 1, strata?.contrast ?? 0) },
    uRipple: { value: new THREE.Vector4(Math.cos(plan.wind), Math.sin(plan.wind), ripples?.spacing ?? 1, ripples?.strength ?? 0) },
    uSnow: { value: new THREE.Vector2(terrain.mean + (snow?.above ?? 0), snow?.strength ?? 0) },
    uShore: { value: new THREE.Vector3(plan.liquid?.level ?? 0, shore ? shore.band : 1, shore ? shore.darken : 0) },
    uCrust: { value: new THREE.Vector4(crust?.scale ?? 1, crust?.width ?? 0, crust?.glow ?? 0, plan.liquid?.level ?? 0) },
    // The cracks' light: its colour, and how far over the liquid it fades out by (a reach of null lasts everywhere).
    uCrustLight: { value: new THREE.Vector4(...(crust?.color ?? [0, 0, 0]), crust ? crust.reach ?? CRUST_EVERYWHERE : 0) },
    uCrustPulse: { value: crust?.pulse ?? 0 },
    uCrustGaps: { value: crust?.gaps ?? 0 },
    uSea: { value: new THREE.Vector4(plan.liquid?.level ?? 0, sea ? sea.depth : 1, sea ? sea.foam : 0, 0) },
    uStreet: { value: new THREE.Vector3(streets?.block ?? 1, streets?.width ?? 0, streets ? 1 : 0) },
    uPlots: { value: Array.from({ length: PLOTS }, (_, k) => new THREE.Vector3(...(plots[k] ?? [0, 0, 0]))) },
    uSeaShallow: { value: new THREE.Color(...(d.sea?.shallow ?? [0, 0, 0])) },
    uSeaDeep: { value: new THREE.Color(...(d.sea?.deep ?? [0, 0, 0])) },
    // An overgrowth region (see overlays.js growthAt): its centre, radius and strength, its lobes' amplitudes and phases.
    uGrowth: { value: new THREE.Vector4(growth?.x ?? 0, growth?.z ?? 0, growth?.radius ?? 1, growth ? d.growth.strength : 0) },
    uGrowthLobes: { value: new THREE.Vector3(...(growth ? growth.lobes.map(([, amp]) => amp) : [0, 0, 0])) },
    uGrowthPhases: { value: new THREE.Vector3(...(growth ? growth.lobes.map(([, , phase]) => phase) : [0, 0, 0])) },
    uGrowthColor: { value: new THREE.Color(...(d.growth?.color ?? [0, 0, 0])) },
    uGrowthFloor: { value: plan.liquid?.level ?? -1e6 }, // nothing grows under the liquid
    uDusk: { value: 0 }, // how far a city's street lamps are lit…
    uLampEvery: { value: 40 }, // …and how far apart they stand (low quality keeps every other one: see citylayout.js)
    uTime: { value: 0 },
  };
}

const SCORCHES = landings(Infinity); // the most burners' fires a Bloom pilot's own ground can hold (see sim/landingforce.js)
// Burnt ground: black inside each fire's ragged edge, which glows and flickers while its burner stands. Compiled into
// a ground that can burn alone, so every other surface keeps its program.
const SCORCH_FRAGMENT_PARS = /* glsl */ `
uniform vec4 uScorch[${SCORCHES}]; // each fire's middle, how far it has burnt, and how hot its edge is
vec3 scorched(vec3 col, vec3 p) {
  float burnt = 0.0, ember = 0.0, ragged = 16.0 * (dnoise(p * 0.11) - 0.5) + 5.0 * (dnoise(p * 0.45) - 0.5);
  for (int k = 0; k < ${SCORCHES}; k++) {
    if (uScorch[k].z <= 0.0) continue;
    float inside = uScorch[k].z - length(p.xz - uScorch[k].xy) + ragged * min(1.0, uScorch[k].z / 40.0);
    burnt = max(burnt, smoothstep(-2.0, 5.0, inside));
    ember = max(ember, uScorch[k].w * smoothstep(-3.0, 0.0, inside) * (1.0 - smoothstep(0.0, 16.0, inside)));
  }
  if (burnt <= 0.0) return col;
  float coals = smoothstep(0.62, 0.8, dnoise(p * 0.35 + vec3(0.0, uTime * 0.25, 0.0)));
  float flicker = 0.7 + 0.3 * sin(uTime * 7.0 + dnoise(p * 0.2) * 12.566);
  crackGlow *= 1.0 - burnt;
  crackGlow += vec3(1.7, 0.42, 0.05) * ember * flicker * (0.35 + 0.65 * coals);
  return mix(col, vec3(0.028, 0.022, 0.024) * (0.6 + 0.8 * dnoise(p * 0.3)), 0.92 * burnt);
}
`;

const DETAIL_VERTEX_PARS = /* glsl */ `
varying vec3 vDetailPos;
varying vec3 vDetailNormal;
`;
const DETAIL_VERTEX = /* glsl */ `
vDetailPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vDetailNormal = mat3(modelMatrix) * objectNormal;
`;

const DETAIL_FRAGMENT_PARS = /* glsl */ `
varying vec3 vDetailPos;
varying vec3 vDetailNormal;
uniform float uFine;
uniform float uGrain;
uniform vec3 uPatch;
uniform vec3 uPatchShade;
uniform vec2 uStrata;
uniform vec4 uRipple;
uniform vec2 uSnow;
uniform vec3 uShore;
uniform vec4 uCrust;
uniform vec4 uCrustLight;
uniform float uCrustPulse;
uniform float uCrustGaps;
uniform vec4 uSea;
uniform vec3 uSeaShallow;
uniform vec3 uSeaDeep;
uniform vec3 uStreet;
uniform vec3 uPlots[${PLOTS}];
uniform float uTime;
uniform vec4 uGrowth;
uniform vec3 uGrowthLobes;
uniform vec3 uGrowthPhases;
uniform vec3 uGrowthColor;
uniform float uGrowthFloor;
uniform float uDusk;
uniform float uLampEvery;

// Cheap 3D value noise in [0, 1]: eight hashed corners, smoothly blended.
float dhash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float dnoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(dhash(i), dhash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(dhash(i + vec3(0.0, 1.0, 0.0)), dhash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(dhash(i + vec3(0.0, 0.0, 1.0)), dhash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(dhash(i + vec3(0.0, 1.0, 1.0)), dhash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
    f.z);
}

float inShade = 0.0;         // how deep in a shadow this is: groundshade.js's to say; and how much more of the sky's light
float shadeLean = 0.0;       // falls here than on level ground, as a share, for it to read
vec3 crackGlow = vec3(0.0); // set by groundDetail, added to the emissive light
float footprint;           // the ground one pixel covers here, in units, set by groundDetail

// 1 for a feature repeating every period units while a pixel covers well under half of it, falling to 0 by half:
// finer than that, it would only crawl and sparkle as the view moves.
float fade(float period) {
  return 1.0 - smoothstep(0.25, 0.5, footprint / period);
}

float torn = 0.0; // how much of the ground here a battle has dug up (surface.js tear): no sand lies on that, and the wind has cut no ridges in it
#ifdef WORN
${RELIEF_LOOK}
#endif
#ifdef WILD
${RELIEF_PARS}
#endif
#ifdef STREETS
${STREET_WEAR}
#endif

// How overgrown the point p is, as growthAt (overlays.js) has it: full inside the core of the region's lobed edge,
// fading out to it.
float growthMask(vec2 p) {
  vec2 d = p - uGrowth.xy;
  float a = atan(d.y, d.x);
  float edge = 1.0 + uGrowthLobes.x * sin(${GROWTH.lobes[0]}.0 * a + uGrowthPhases.x) + uGrowthLobes.y * sin(${GROWTH.lobes[1]}.0 * a + uGrowthPhases.y)
    + uGrowthLobes.z * sin(${GROWTH.lobes[2]}.0 * a + uGrowthPhases.z);
  return 1.0 - smoothstep(${GROWTH.core.toFixed(3)}, 1.0, length(d) / (uGrowth.z * edge));
}

// The ground inside a city's block, col at p, q from the block's middle: a kerbed walk round it, and inside that one of
// four pavings, by the block's place: a plaza's squares, parcels with lanes between, a yard with painted bays, or great
// plates. All in shades of the ground's own colour, so what stands on it shows as it did.
vec3 cityLot(vec3 col, vec2 id, vec2 q) {
  float half_ = 0.5 * (uStreet.x - uStreet.y), edge = max(footprint, 0.4);
  float far_ = max(abs(q.x), abs(q.y));
  float kerb = smoothstep(half_ - 9.0 - edge, half_ - 9.0 + edge, far_) * (1.0 - smoothstep(half_ - edge, half_ + edge, far_));
  float kind = floor(dhash(vec3(id, 3.0)) * 4.0);
  float shade = 1.0;
  if (kind < 0.5) {
    shade = 1.0 + (step(0.5, fract(far_ / 17.0)) - 0.5) * 0.14 * fade(17.0);
  } else if (kind < 1.5) {
    vec2 s = step(vec2(0.0), q);
    shade = 0.82 + 0.32 * dhash(vec3(id * 2.0 + s, 5.0));
    shade = mix(shade, 1.16, 1.0 - smoothstep(3.0 - edge, 3.0 + edge, min(abs(q.x), abs(q.y))));
  } else if (kind < 2.5) {
    float bay = step(abs(fract(q.x / 9.0) - 0.5), 0.06) * step(14.0, abs(q.y)) * step(abs(q.y), 38.0);
    shade = 0.78 + 0.45 * bay * fade(9.0);
  } else {
    vec2 j = abs(fract(q / 24.0) - 0.5);
    shade = 1.04 - 0.22 * step(0.47, max(j.x, j.y)) * fade(12.0);
  }
  float inside = 1.0 - smoothstep(half_ - 9.0 - edge, half_ - 9.0 + edge, far_);
  return col * mix(1.0, shade, inside) * (1.0 + 0.12 * kerb);
}

// The ground's colour base at world point p with normal n, with its detail.
vec3 groundDetail(vec3 base, vec3 p, vec3 n) {
  footprint = length(fwidth(p)); // taken before any branch: derivatives inside one are undefined
#ifdef USE_COLOR_ALPHA
  torn = 1.0 - vColor.a;
#endif
#ifdef WORN
  alongX = dFdx(p); alongY = dFdy(p);
#endif
#ifdef WILD
  if (uSea.z > 0.0 && p.y < uSea.x - uSea.y) return uSeaDeep; // the bed of the deep is one colour, whatever lies there
  vec3 col = relief(base, p, n);
#else
  vec3 col = mix(base, base * uPatchShade, uPatch.y * smoothstep(0.35, 0.65, dnoise(p / uPatch.x)));
#endif
#ifndef WILD
  float steep = smoothstep(0.3, 0.5, 1.0 - n.y);
  if (uStrata.y > 0.0 && steep > 0.0) {
    float band = sin(p.y * 6.2832 / uStrata.x + dnoise(p * 0.02) * 6.0);
    col *= 1.0 + uStrata.y * band * steep * fade(uStrata.x);
  }
#endif
  // (Below, what is worked out from noise is asked for only where it can show.)
  if (uRipple.w > 0.0 && uFine > 0.5 && n.y > 0.88 && footprint < 0.5 * uRipple.z) {
    float ripple = sin(fract(dot(p.xz, uRipple.xy) / uRipple.z) * 6.2832 + dnoise(p * 0.15) * 3.0);
    col *= 1.0 + uRipple.w * ripple * (1.0 - torn) * smoothstep(0.88, 0.96, n.y) * smoothstep(0.3, 0.7, dnoise(p * 0.04)) * fade(uRipple.z);
  }
  if (uSnow.y > 0.0 && p.y > uSnow.x - 15.0 && n.y > 0.7) {
    float line = uSnow.x + (dnoise(p * 0.03) - 0.5) * 30.0;
    col = mix(col, vec3(0.94, 0.96, 1.0), (1.0 - 0.85 * torn) * uSnow.y * smoothstep(line, line + 8.0, p.y) * smoothstep(0.7, 0.85, n.y));
  }
  if (uShore.z > 0.0) col *= 1.0 - uShore.z * (1.0 - smoothstep(uShore.x, uShore.x + uShore.y, p.y));
  if (uSea.z > 0.0) {
    // Under the water the seabed turns to the shallows' colour, then to the deep's by uSea.y down; at the waterline
    // a band of foam breathes.
    float under = uSea.x - p.y;
    col = mix(col, uSeaShallow, 0.75 * smoothstep(0.0, 1.5, under));
    col = mix(col, uSeaDeep, smoothstep(1.5, uSea.y, under));
#ifdef WILD
    bump *= 1.0 - smoothstep(0.4 * uSea.y, uSea.y, under); // smooth by where its colour is one, and no more of it is worked out
#endif
    float swell = sin(uTime * 1.3 + dnoise(p * 0.15) * 6.2832);
    float band = 1.0 - smoothstep(0.0, 0.8, abs(p.y - uSea.x - 0.25 * swell));
    col = mix(col, vec3(0.92, 0.96, 0.98), uSea.z * band * (0.55 + 0.45 * swell) * smoothstep(0.3, 0.7, dnoise(p * 0.3)) * fade(4.0));
  }
  if (uCrust.z > 0.0) {
    // A crack is a thin band of the noise; where a pixel would cover more than the band, the band widens to the
    // pixel and dims to match, so far cracks blur into a soft glow instead of flickering dots.
    float width = max(uCrust.y, footprint / uCrust.x);
    float crack = (1.0 - smoothstep(0.0, width, abs(dnoise(p / uCrust.x) - 0.5))) * uCrust.y / width;
    crack *= 1.0 - torn; // a crust shelled to ash has none, but where a pit goes through it
    if (crack > 0.0) {
      // Where the ground has gaps, the cracks thin out to nothing over the low stretches of a broad noise (five cracks'
      // scales across), so they run as lines through the ground (only there is that noise worked out: lava's do not).
      if (uCrustGaps > 0.0) crack *= smoothstep(uCrustGaps - 0.1, uCrustGaps + 0.1, dnoise(p / (uCrust.x * 5.0) + 7.3));
      col = mix(col, col * 0.4, crack);
      // Lit near the liquid out to its reach, and breathing in slow waves through the ground where it pulses (only
      // there is the breath's noise worked out: lava's cracks do not pulse).
#ifdef WILD
      // Where the cracks net the ground a crust breaks up on them, close by.
      if (uCrustGaps == 0.0 && uFine > 0.5 && footprint < 1.5) crack *= mix(0.25 + 1.5 * smoothstep(0.35, 0.62, LOOK(uRockMap, p, xz, 7.0).b), 1.0, smoothstep(0.3, 1.5, footprint));
#endif
      float breath = 1.0;
      if (uCrustPulse > 0.0) breath += uCrustPulse * sin(uTime * 1.7 + dnoise(p * 0.02) * 6.2832);
      crackGlow = uCrustLight.rgb * uCrust.z * crack * breath * (1.0 - smoothstep(uCrust.w, uCrust.w + uCrustLight.w, p.y));
    }
  }
#ifndef WILD
  if (uStreet.z > 0.0) {
    // Asphalt within half an avenue of every block line, its edges softened to the pixel, and a dashed centre line.
    vec2 off = abs(p.xz - uStreet.x * floor(p.xz / uStreet.x + 0.5));
    float edge = max(footprint, 0.5);
    vec2 road = 1.0 - smoothstep(uStreet.y * 0.5 - edge, uStreet.y * 0.5 + edge, off);
    float open = 0.0; // inside a plot (a pad, the landmark's foot), no street: it ends at the plot's edge
    for (int k = 0; k < ${PLOTS}; k++) open = max(open, 1.0 - smoothstep(uPlots[k].z - 2.0 - edge, uPlots[k].z, length(p.xz - uPlots[k].xy)));
    road *= 1.0 - open;
    float asphalt = max(road.x, road.y);
    vec2 id = floor(p.xz / uStreet.x);
    col = mix(cityLot(col, id, p.xz - (id + 0.5) * uStreet.x), col, max(open, asphalt));
    col = mix(col, vec3(0.2, 0.2, 0.22) * (0.9 + 0.2 * dnoise(p * 0.3)), asphalt);
    vec2 dash = step(0.5, fract(p.zx / 12.0)) * (1.0 - smoothstep(0.35, 0.35 + edge, off)) * (1.0 - vec2(road.y, road.x)) * (1.0 - open);
    col = mix(col, vec3(0.85, 0.8, 0.55), max(dash.x, dash.y) * fade(6.0));
    // Crossings: stripes over each avenue just short of where it meets another.
    vec2 near = step(vec2(uStreet.y * 0.5 + 2.0), off) * step(off, vec2(uStreet.y * 0.5 + 9.0));
    float zebra = max(near.y * road.x * step(0.5, fract(p.x / 5.0)), near.x * road.y * step(0.5, fract(p.z / 5.0)));
    col = mix(col, vec3(0.55, 0.55, 0.56), zebra * (1.0 - open) * fade(5.0));
#ifdef STREETS
    if (uFine > 0.5) col = streetWear(col, p, off, road, open);
#endif
    if (uDusk > 0.0) {
      // A warm pool under each lamp: both edges of every avenue, along it where the city's lights stand them.
      vec2 edgeOff = off - (uStreet.y * 0.5 - 2.0), alongOff = mod(p.zx - 20.0 + 0.5 * uLampEvery, uLampEvery) - 0.5 * uLampEvery;
      vec2 pool = 1.0 - smoothstep(vec2(0.0), vec2(15.0), sqrt(edgeOff * edgeOff + alongOff * alongOff));
      float lit = max(pool.x, pool.y);
      crackGlow += vec3(0.085, 0.058, 0.028) * uDusk * lit * lit * (1.0 - open) * fade(30.0) * step(max(abs(p.x), abs(p.z)), 1780.0);
#ifdef STREETS
      crackGlow *= 1.0 + 1.6 * wet; // the lamps in the standing rain
#endif
    }
  }
#endif
  if (uGrowth.w > 0.0) {
    // Over the region the ground greens in patches of moss on the level, and in vines streaking down the steep faces
    // (a formation's among them, drawn with the ground's material), never under the liquid.
    float grown = growthMask(p.xz) * (1.0 - torn); // (nothing is left of it where a battle has torn the ground)
    if (grown > 0.0) {
      float level = smoothstep(0.7, 0.9, n.y);
      float moss = level * mix(0.55, 1.0, smoothstep(0.3, 0.6, dnoise(p * 0.06)));
      float vines = 0.8 * (1.0 - level) * smoothstep(0.62, 0.78, dnoise(vec3(p.x * 0.9, p.y * 0.035, p.z * 0.9))); // thin, long, hanging
      float dry = smoothstep(uGrowthFloor, uGrowthFloor + 1.5, p.y);
      vec3 green = uGrowthColor * (0.8 + 0.4 * dnoise(p * 0.4));
      col = mix(col, green, uGrowth.w * grown * max(moss, vines) * dry);
    }
  }
#ifndef WILD
  float grain = (dnoise(p / 12.0) - 0.5) * fade(12.0);
  if (uFine > 0.5) grain += (dnoise(p / 2.0) - 0.5) * fade(2.0);
  col *= 1.0 + uGrain * grain;
#endif
  return col;
}
`;

/** `source` with `anchor` replaced by `text`; throws when the anchor is missing, so a three upgrade fails loudly. */
function patch(source, anchor, text) {
  if (!source.includes(anchor)) throw new Error(`missing shader anchor ${anchor}`);
  return source.replace(anchor, text);
}

/**
 * `material` (a MeshLambertMaterial) with the ground's detail for `terrain` (and its `landmark`, see detailUniforms),
 * after any patch it already has (the radial fog's); `setQuality` turns the fine parts (the fine grain, the
 * ripples, a wild ground's roughness and shine, a street's wear) off at 'low' by uniform, with no recompile, `setTime` moves the foam and the veins' pulse, and `setDusk` lights a
 * city's street lamps. `fires`, on a Bloom pilot's own ground alone, are the burners' (see sim/landingforce.js):
 * `burn()` draws them as they stand.
 */
export function groundDetail(material, terrain, landmark, fires = null) {
  const { plan } = terrain, uniforms = detailUniforms(terrain, landmark), worn = RELIEF[plan.biome] ? 'WILD' : GROUND_DETAIL[plan.biome].streets ? 'STREETS' : null;
  if (worn) {
    Object.assign(uniforms, worn === 'WILD' ? reliefUniforms(plan) : streetUniforms());
    material.defines = { ...material.defines, WORN: '', [worn]: '', ...(RELIEF[plan.biome]?.shade && { SHADED: '' }) };
  }
  if (fires) uniforms.uScorch = { value: Array.from({ length: SCORCHES }, () => new THREE.Vector4()) };
  const before = material.onBeforeCompile;
  // three keys a program on onBeforeCompile's source, and this wrapper's source is the same whatever it wraps: key on
  // the wrapped patch's own key too, so two materials wrapping different patches never share a program.
  const beforeKey = material.customProgramCacheKey();
  material.customProgramCacheKey = () => `${beforeKey}
groundDetail${fires ? ' that burns' : ''}`;
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    let v = patch(shader.vertexShader, 'void main() {', `${DETAIL_VERTEX_PARS}\nvoid main() {`);
    v = patch(v, '#include <project_vertex>', `#include <project_vertex>\n${DETAIL_VERTEX}`);
    shader.vertexShader = v;
    let f = patch(shader.fragmentShader, 'void main() {', `${DETAIL_FRAGMENT_PARS}${fires ? SCORCH_FRAGMENT_PARS : ''}\nvoid main() {`);
    f = patch(f, '#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor.rgb = groundDetail(diffuseColor.rgb, vDetailPos, normalize(vDetailNormal));'
      + (fires ? '\n\tdiffuseColor.rgb = scorched(diffuseColor.rgb, vDetailPos);' : ''));
    f = patch(f, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += crackGlow;');
    if (worn) {
      f = patch(f, '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n\tif (uFine > 0.5) normal = normalize(normal - mat3(viewMatrix) * bump);\n#ifdef SHADED\n\tif (uFine > 0.5) leanInShade();\n#endif');
      // Most on the faces, which are what stands in the shade: the level nearly always has the sun, and targets stand out from it.
      f = patch(f, '#include <lights_fragment_end>', `#include <lights_fragment_end>
	float fill = uFill * (1.1 - 0.35 * vDetailNormal.y);
#ifdef SHADED
	if (uFine > 0.5) totalEmissiveRadiance += thrownBack(diffuseColor.rgb, normal, fill, inShade);
	else
#endif
	totalEmissiveRadiance += skyFill(diffuseColor.rgb, fill);
	if (uFine > 0.5 && gloss > 0.0) totalEmissiveRadiance += shine(normal, normalize(vViewPosition), inShade);`);
    }
    shader.fragmentShader = f;
  };
  return {
    material,
    setQuality(quality) {
      uniforms.uFine.value = quality === 'low' ? 0 : 1;
      uniforms.uLampEvery.value = quality === 'low' ? 80 : 40;
    },
    setTime(seconds) { uniforms.uTime.value = seconds; },
    setDusk(dusk) { uniforms.uDusk.value = dusk; },
    burn() {
      if (fires) for (let k = 0; k < fires.length; k++) uniforms.uScorch.value[k].set(fires[k].x, fires[k].z, fires[k].r, fires[k].heat);
    },
  };
}
