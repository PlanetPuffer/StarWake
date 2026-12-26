// The ground close by: how its surface rises and falls between the terrain's own points, out of two pictures worked out
// once (soft ground: earth, sand, snow; and broken rock), each a look-up that gives the slope as well as the height, so
// the sun catches every stone and bed of it. Mipmapped, so what is finer than a pixel is level. Worn by grounddetail.js.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';

const N = 512;

/** A tiling field of slopes over an n by n lattice, eased between them (gradient noise: no squares show), about 0.5. */
function lattice(r, n) {
  const g = Float32Array.from({ length: n * n }, () => r.range(0, 2 * Math.PI));
  return (u, v) => {
    const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), e = (t) => t * t * t * (t * (t * 6 - 15) + 10), fx = e(x - i), fy = e(y - j);
    const at = (a, b) => { const q = g[(((b % n) + n) % n) * n + (((a % n) + n) % n)]; return Math.cos(q) * (x - a) + Math.sin(q) * (y - b); };
    return 0.5 + 0.7 * ((at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy);
  };
}
/** A tiling field of n by n broken stones: each a face of its own tilt and height, cracked apart from the next. */
function stones(r, n) {
  const c = Array.from({ length: n * n }, () => [r.range(0.1, 0.9), r.range(0.1, 0.9), r.range(0, 1), r.range(-1, 1), r.range(-1, 1)]);
  return (u, v) => {
    const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y);
    let a = 9, b = 9, h = 0;
    for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
      const s = c[(((j + q) % n + n) % n) * n + (((i + p) % n + n) % n)], dx = i + p + s[0] - x, dy = j + q + s[1] - y, d = Math.hypot(dx, dy);
      if (d < a) { b = a; a = d; h = 0.45 * s[2] + 0.35 * (dx * s[3] + dy * s[4]) + 0.3; } else if (d < b) b = d;
    }
    return h - 0.4 * (1 - Math.min(1, (b - a) / 0.14));
  };
}

/** `height(u, v)` as a picture: red and green its slope each way, blue the height, alpha `broad`. */
function picture(height, broad, steep) {
  const h = new Float32Array(N * N), data = new Uint8Array(N * N * 4), byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  let lo = Infinity, hi = -Infinity;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const v = height(i / N, j / N); h[j * N + i] = v; lo = Math.min(lo, v); hi = Math.max(hi, v); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const at = (a, b) => h[((j + b + N) % N) * N + ((i + a + N) % N)], k = steep / (hi - lo);
    data.set([byte(0.5 + (at(1, 0) - at(-1, 0)) * k), byte(0.5 + (at(0, 1) - at(0, -1)) * k), byte((at(0, 0) - lo) / (hi - lo)), byte(broad(i / N, j / N))], (j * N + i) * 4);
  }
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

let made = null;
/** The two pictures, made once: `soft` and `rock`. */
export function reliefMaps() {
  if (made) return made;
  const r = createRng(0x9e11).fork('relief'), oct = [5, 11, 23, 47, 97].map((n) => lattice(r, n)), big = stones(r, 7), small = stones(r, 19), chips = stones(r, 43);
  const fbm = (u, v) => oct.reduce((s, f, k) => s + f(u, v) * 0.5 ** k, 0);
  made = {
    soft: picture(fbm, oct[0], 3.2),
    rock: picture((u, v) => { const w = 0.03 * oct[1](u, v); return big(u + w, v - w) + 0.45 * small(u - w, v + w) + 0.2 * chips(u, v) + 0.35 * fbm(u, v); }, oct[1], 1.6),
  };
  return made;
}

/**
 * Per biome: `soft` how rough its level ground is; `rock` how rough its faces; `line` the steepness at which the ground gives
 * way to rock, crisply; `tint` what its rock's colour is times; `cover` a second ground lying in patches on the level (its
 * colour, how much of the ground, how solid), `fill` what the sky and the ground throw back into the shade; `beds` how far
 * apart its rock's beds are and how strong.
 */
export const RELIEF = Object.freeze({
  rocky: { soft: 0.9, rock: 1.5, line: 0.26, tint: [2.5, 2.25, 2.0], cover: { color: [0.13, 0.155, 0.05], share: 0.55, strength: 0.85 }, fill: 0.34, beds: [21, 0.34] },
  ice: { drift: [2.4, 26], gloss: [0.8, 0.85, 0.35], level: 0.92, soft: 0.85, rock: 1.1, line: 0.13, tint: [0.9, 1.25, 1.45], cover: { color: [0.13, 0.36, 0.55], share: 0.36, strength: 0.8 }, fill: 0.1, beds: [9, 0.3] },
  desert: { drift: [1.1, 30], soft: 0.5, rock: 1.5, line: 0.3, tint: [1.35, 1.2, 1.1], cover: { color: [0.62, 0.4, 0.22], share: 0.3, strength: 0.5 }, fill: 0.22, beds: [15, 0.4] },
  lava: { gloss: [0.5, 0.7, 0.5], soft: 1.1, rock: 1.6, line: 0.2, tint: [2.4, 2.1, 2.0], cover: { color: [0.075, 0.066, 0.068], share: 0.4, strength: 0.8 }, fill: 0.3, beds: [0, 0] },
  ocean: { soft: 0.8, rock: 1.5, line: 0.2, tint: [1.7, 1.6, 1.45], cover: { color: [0.09, 0.17, 0.035], share: 0.5, strength: 0.75 }, fill: 0.26, beds: [12, 0.35] },
  alien: { gloss: [0.42, 0.55, 0.2], soft: 1.1, rock: 1.2, line: 0.3, tint: [2.2, 1.7, 2.3], cover: { color: [0.12, 0.05, 0.13], share: 0.4, strength: 0.7 }, fill: 0.45, beds: [0, 0] },
  city: null, base: null,
});

export function reliefUniforms({ plan }) {
  const d = RELIEF[plan.biome], sky = new THREE.Color(plan.sky.horizon).lerp(new THREE.Color(plan.sky.zenith), 0.35).lerp(new THREE.Color(0xffffff), 0.25), maps = reliefMaps();
  return {
    uSoftMap: { value: maps.soft }, uRockMap: { value: maps.rock },
    uRough: { value: new THREE.Vector4(d.soft, d.rock, d.line, d.level ?? 1) }, uRockTint: { value: new THREE.Color(...d.tint) },
    uCover: { value: new THREE.Vector4(...d.cover.color, d.cover.strength) }, uCoverShare: { value: d.cover.share },
    uFill: { value: sky.multiplyScalar(d.fill) }, uBeds: { value: new THREE.Vector2(...d.beds) },
    uDrift: { value: new THREE.Vector4(Math.cos(plan.wind), Math.sin(plan.wind), ...(d.drift ?? [0, 1])) }, uGloss: { value: new THREE.Vector4(...(d.gloss ?? [0, 0, 0]), 0) },
    uShip: { value: new THREE.Vector4() }, uShipTurn: { value: new THREE.Vector2(1, 0) },
    uToSun: { value: new THREE.Vector3().setFromSphericalCoords(1, Math.PI / 2 - plan.sunElevation, plan.sunAzimuth) }, uSkyTone: { value: new THREE.Color(plan.sky.horizon) },
  };
}

export const RELIEF_PARS = /* glsl */ `
uniform sampler2D uSoftMap; uniform sampler2D uRockMap;
uniform vec4 uRough; uniform vec3 uRockTint; uniform vec4 uCover; uniform float uCoverShare; uniform vec3 uFill; uniform vec2 uBeds; uniform vec4 uDrift; uniform vec4 uGloss; uniform vec3 uToSun; uniform vec3 uSkyTone; uniform vec4 uShip; uniform vec2 uShipTurn;
float gloss = 0.0;
vec3 bump = vec3(0.0); // how far the ground's normal leans here, in the world
vec3 relief(vec3 col, vec3 p, vec3 n) {
  float steep = 1.0 - n.y;
  vec4 wide = texture2D(uSoftMap, p.xz / 330.0), soft = texture2D(uSoftMap, mat2(0.8, 0.6, -0.6, 0.8) * p.xz / 61.0 + 0.37), fine = texture2D(uSoftMap, p.zx / 8.5);
  float edge = 0.5 * (wide.b - 0.5) + 0.5 * (soft.b - 0.5) + 0.18 * (fine.b - 0.5);
  float rocky = smoothstep(uRough.z - 0.035, uRough.z + 0.035, steep + 0.35 * edge);
  if (rocky < 1.0) {
    vec2 lean = (soft.rg - 0.5) * mat2(0.8, 0.6, -0.6, 0.8) * 1.3 + (fine.gr - 0.5) + (wide.rg - 0.5);
    if (uDrift.z > 0.0) { // ridges the wind has cut, long down it and steep across
      vec2 along = vec2(dot(p.xz, uDrift.xy), dot(p.xz, vec2(-uDrift.y, uDrift.x)));
      vec4 cut = texture2D(uSoftMap, along / vec2(uDrift.w * 7.0, uDrift.w));
      float g = (cut.g - 0.5) * uDrift.z;
      lean += vec2(-uDrift.y, uDrift.x) * g; soft.b = mix(soft.b, cut.b, 0.5);
    }
    float cover = smoothstep(-0.04, 0.05, wide.b - 1.0 + uCoverShare + 0.45 * (soft.b - 0.5) + 0.22 * (fine.b - 0.5));
    vec3 level = mix(col, uCover.rgb, cover * uCover.a) * (0.72 + 0.36 * soft.b + 0.22 * fine.b) * uRough.w;
    bump = vec3(lean.x, 0.0, lean.y) * uRough.x * (1.0 - rocky);
    gloss = uGloss.x * (1.0 - rocky) * mix(1.0 - uGloss.y, 1.0, cover) * (0.4 + 0.9 * fine.b);
    if (rocky > 0.0) level *= 1.0 - 0.35 * rocky; // dark where it meets the rock's foot
    col = mix(level, col, rocky);
  }
  if (rocky > 0.0) {
    vec3 w = abs(n); w *= w; w *= w; w /= w.x + w.y + w.z;
    vec4 r = vec4(0.0); vec3 lean = vec3(0.0);
    if (w.x > 0.05) { vec4 a = texture2D(uRockMap, p.zy / vec2(71.0, 55.0)), b = texture2D(uRockMap, p.zy / 12.0 + 0.4); r += w.x * (0.65 * a + 0.35 * b); vec2 g = a.rg + 0.6 * b.rg - 0.8; lean += w.x * vec3(0.0, g.y, g.x); }
    if (w.y > 0.05) { vec4 a = texture2D(uRockMap, p.xz / 71.0), b = texture2D(uRockMap, p.xz / 12.0 + 0.4); r += w.y * (0.65 * a + 0.35 * b); vec2 g = a.rg + 0.6 * b.rg - 0.8; lean += w.y * vec3(g.x, 0.0, g.y); }
    if (w.z > 0.05) { vec4 a = texture2D(uRockMap, p.xy / vec2(71.0, 55.0)), b = texture2D(uRockMap, p.xy / 12.0 + 0.4); r += w.z * (0.65 * a + 0.35 * b); vec2 g = a.rg + 0.6 * b.rg - 0.8; lean += w.z * vec3(g.x, g.y, 0.0); }
    vec3 rock = col * uRockTint * (0.5 + 0.95 * r.b);
    if (uBeds.x > 0.0) {
      float y = (p.y + 9.0 * (wide.b - 0.5) + 3.0 * (soft.b - 0.5)) / uBeds.x, bed = fract(y), tone = dhash(vec3(floor(y), 3.0, 7.0));
      float seen = fade(uBeds.x * 0.5) * (1.0 - w.y);
      rock *= 1.0 + uBeds.y * seen * (tone - 0.5) - uBeds.y * 0.8 * seen * (1.0 - smoothstep(0.0, 0.14, bed));
    }
    col = mix(col, rock, rocky);
    bump += lean * uRough.y * rocky;
    gloss += uGloss.z * rocky * r.b;
  }
  if (uShip.w > 0.0) { // your ship's shadow: its hull, and its wings across it
    vec2 d = p.xz - uShip.xy, q = vec2(dot(d, uShipTurn), dot(d, vec2(-uShipTurn.y, uShipTurn.x)));
    float body = length(q / vec2(5.0, 1.7)), wing = length((q + vec2(1.4, 0.0)) / vec2(1.7, 5.6)), e = uShip.z;
    col *= 1.0 - uShip.w * (1.0 - smoothstep(1.0 - 0.5 * min(e, 1.8), 1.0 + e, min(body, wing)));
  }
  return col;
}
// What the wet or the ice of it throws back of the sun and the sky; n the leant normal, in the world.
vec3 shine(vec3 p, vec3 n) {
  vec3 v = normalize(cameraPosition - p);
  float s = max(dot(reflect(-v, n), uToSun), 0.0), f = pow(1.0 - max(dot(n, v), 0.0), 4.0);
  return gloss * (vec3(1.0, 0.95, 0.85) * (0.9 * pow(s, 60.0) + 0.22 * pow(s, 9.0)) + uSkyTone * 0.6 * f);
}
`;
