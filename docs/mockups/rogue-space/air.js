// The air of both places: noise kept in one small volume, a sky drawn once into a cube when its light is set, and what
// every shader reads of the two. Nothing here is worked out again from frame to frame but the stars, the sun and the moon.
import * as THREE from 'three';

const RANGE = 10; // the brightest light the grid holds
const vec = (...a) => ({ value: new THREE.Vector3(...a) }), tone = (...a) => ({ value: new THREE.Color(...a) });
/** What everything drawn here shares: the light, the haze, the grid of lamps. */
export const U = {
  uField: { value: null }, uLow: vec(), uSize: vec(1, 1, 1), uLamps: { value: 1 }, uTime: { value: 0 }, uNoise: { value: noiseVolume() }, uSky: { value: null },
  uSunWay: vec(0, 1, 0), uSunTone: tone(1, 1, 1), uUpper: tone(1, 1, 1), uUnder: tone(1, 1, 1), uHaze: vec(1 / 9000, 0, 0), uAir: tone(1, 1, 1), uShare: { value: 1 }, uStars: { value: 0 },
  uShade: { value: 0 }, uMoon: { value: new THREE.Vector4(0, 1, 0, 0) }, uMoonTone: tone(1, 1, 1), uShallow: tone(0.05, 0.45, 0.45), uDeep: tone(0.01, 0.12, 0.28), uSand: tone(0.7, 0.65, 0.56), uMirror: { value: 0 },
};
/** 64 a side, wrapping: in red plain noise, in green three octaves of it, eight cells to the side; in halves of a float, as bytes show in the clouds as steps. */
function noiseVolume() {
  const n = 64, raw = new Float32Array(n * n * n), data = new Uint16Array(n * n * n * 4), half = THREE.DataUtils.toHalfFloat; let s = 12345;
  for (let i = 0; i < raw.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; raw[i] = s / 4294967296; }
  const at = (x, y, z, m, off) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (v) => v * v * (3 - 2 * v), u = f(x - i), v = f(y - j), w = f(z - k), g = (a, b, c) => raw[(a % m) + off + n * ((b % m) + off + n * ((c % m) + off))], l = (a, b, t) => a + (b - a) * t; return l(l(l(g(i, j, k), g(i + 1, j, k), u), l(g(i, j + 1, k), g(i + 1, j + 1, k), u), v), l(l(g(i, j, k + 1), g(i + 1, j, k + 1), u), l(g(i, j + 1, k + 1), g(i + 1, j + 1, k + 1), u), v), w); };
  for (let z = 0, i = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { data[i * 4] = half(raw[i]); data[i * 4 + 1] = half(0.5 * at(x / 8, y / 8, z / 8, 8, 0) + 0.25 * at(x / 4, y / 4, z / 4, 16, 9) + 0.125 * at(x / 2, y / 2, z / 2, 32, 27)); data[i * 4 + 3] = half(1); }
  const map = new THREE.Data3DTexture(data, n, n, n); map.format = THREE.RGBAFormat; map.type = THREE.HalfFloatType; map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter; map.wrapS = map.wrapT = map.wrapR = THREE.RepeatWrapping; map.generateMipmaps = true; map.needsUpdate = true;
  return map;
}
const NOISE = /* glsl */ `
uniform sampler3D uNoise;
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x) { vec3 i = floor(x), f = fract(x); return texture(uNoise, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 64.0).r; }
float fbm(vec3 p) { return texture(uNoise, p * 0.125 + 0.0078).g + 0.094 * texture(uNoise, p * 0.13 + 0.3).r; }`;
export const AIR = /* glsl */ `
precision highp sampler3D;
uniform sampler3D uField; uniform samplerCube uSky; uniform vec3 uLow, uSize, uSunWay, uSunTone, uUpper, uUnder, uHaze, uAir; uniform float uLamps, uTime, uShare, uShade;
${NOISE}
vec4 gridAt(vec3 p) { vec3 q = (p - uLow) / uSize; vec4 v = texture(uField, q); vec3 e = smoothstep(vec3(0.0), vec3(0.04), q) * smoothstep(vec3(0.0), vec3(0.04), 1.0 - q); float in_ = e.x * e.y * e.z; return vec4(v.rgb * v.rgb * ${RANGE.toFixed(1)} * in_ * uLamps, mix(1.0, v.a, in_)); }
/** The sun let through by the clouds going over, 1 where it is clear. */
float sunny(vec3 p) { if (uShade <= 0.0) return 1.0; vec2 q = (p.xz + uSunWay.xz / max(uSunWay.y, 0.2) * -p.y) / 900.0 + vec2(-0.055, 0.03) * uTime; return 1.0 - uShade * smoothstep(0.44, 0.54, texture(uNoise, vec3(q * 0.125, 0.37)).g); }
/** What the clear air between the eye and \`p\` does to \`c\`: uHaze.x is how thick it is, uHaze.y how much is left of it at most. */
vec3 hazed(vec3 c, vec3 p) { vec3 d = p - cameraPosition; float l = length(d); vec3 w = d / max(l, 1e-3); return mix(c, uHaze.y > 0.0 ? uAir * (1.0 + 0.25 * pow(max(dot(w, uSunWay), 0.0), 3.0)) : textureLod(uSky, w, 6.0).rgb, 1.0 - exp(-l * uHaze.x)); }`;

// ---- the sky, once ----
const S = { uHigh: tone(), uMid: tone(), uEdge: tone(), uGlow: tone(), uLit: tone(), uDark: tone(), uCloud: { value: new THREE.Vector4() }, uKind: { value: 0 }, uGain: { value: 1 } };
const PAINT = /* glsl */ `
precision highp sampler3D;
varying vec3 vD; uniform vec3 uHigh, uMid, uEdge, uGlow, uLit, uDark, uSunWay; uniform vec4 uCloud; uniform float uKind, uGain;
${NOISE}
float solid = 0.0; // 1 where no star shows through
float many(vec3 p) { return fbm(p) * 0.8 + 0.2 * fbm(p * 5.3 + 3.0); }
/** uCloud: how much of the sky they cover, their foot, how tall they stand, how wide they are. */
float cloudAt(vec3 p) {
  float h = (p.y - uCloud.y) / uCloud.z; if (h < 0.0 || h > 1.0) return 0.0;
  float big = fbm(vec3(p.xz / uCloud.w, 1.7)), tall = smoothstep(1.0 - uCloud.x, 1.25 - uCloud.x, big * 1.14), d = tall - h * h * 0.9 - 0.5 * smoothstep(0.12, 0.0, h);
  return clamp((d - 0.75 * (1.0 - (fbm(p / (uCloud.w * 0.27)) * 0.8 + 0.2 * fbm(p / (uCloud.w * 0.11) + 3.0)) * 1.35)) * 3.2, 0.0, 1.0);
}
vec3 day(vec3 d) {
  float up = max(d.y, 0.0), sun = max(dot(d, uSunWay), 0.0);
  vec3 c = mix(uEdge, uMid, 1.0 - exp(-up * 7.0)); c = mix(c, uHigh, 1.0 - exp(-up * 1.9)); c += uGlow * (0.22 * pow(sun, 6.0) + 0.5 * pow(sun, 60.0));
  if (d.y > 0.012 && uCloud.x > 0.0) {
    float bend = d.y + 0.03, a = uCloud.y / bend, b = min((uCloud.y + uCloud.z) / bend, a + 14000.0), s = (b - a) / 180.0, left = 1.0, jog = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); vec3 got = vec3(0.0);
    for (int i = 0; i < 180 && left > 0.02; i++) {
      float t = a + (float(i) + jog) * s; vec3 p = d * t; p.y = t * bend; float n = cloudAt(p); if (n <= 0.0) continue;
      float thick = 0.0; for (int j = 1; j < 5; j++) thick += cloudAt(p + uSunWay * uCloud.z * 0.07 * float(j * j) * 0.6) ;
      float h = (p.y - uCloud.y) / uCloud.z, k = 1.0 - exp(-n * s * 0.012), sunlit = exp(-thick * 0.75); vec3 tone = mix(uDark * (0.75 + 0.45 * h), uLit, sunlit);
      tone = mix(tone, uEdge, 1.0 - exp(-t / 26000.0)); got += left * k * tone; left *= 1.0 - k;
    }
    c = c * left + got;
  }
  return c;
}
/** The deep: a sky full of blue, clouds of gas in \`uMid\` with \`uEdge\` where they are thickest; uKind 2, the planet below too. */
vec3 deep(vec3 d) {
  vec3 q = d * 2.2 + 5.0; float f = many(q), g = many(q * 2.1 + f * 2.6), gas = smoothstep(0.34, 0.66, f * 0.55 + g * 0.5), dark = smoothstep(0.45, 0.6, many(q * 1.5 + 21.0 + g * 1.6)), fine = many(q * 7.0 + g * 3.0);
  vec3 c = uHigh * (0.75 + 0.6 * f) + uMid * gas * (0.35 + 0.9 * fine) * (1.0 - 0.7 * dark) + uEdge * pow(gas, 4.0) * smoothstep(0.42, 0.62, fine) * (1.0 - dark) + uGlow * (0.05 * pow(max(dot(d, uSunWay), 0.0), 4.0) + 0.35 * pow(max(dot(d, uSunWay), 0.0), 90.0));
  if (uKind > 1.5) {
    vec3 o = normalize(vec3(-0.16, -0.955, -0.33)); float R = 0.925, along = dot(d, o), off = sqrt(max(0.0, 1.0 - along * along)), day_ = 0.0;
    vec3 near = normalize(d - o * along + 1e-5); float edge = (off - R) * step(0.0, along) + 9.0 * step(along, 0.0); vec3 rim = normalize(near * R + o * -sqrt(1.0 - R * R));
    float lit = smoothstep(-0.25, 0.5, dot(rim, uSunWay));
    if (edge <= 0.0) solid = 1.0; if (edge > 0.0) c = c + vec3(0.16, 0.5, 1.0) * lit * (0.9 * exp(-edge * 150.0) + 0.35 * exp(-edge * 34.0));
    else {
      float t = along - sqrt(R * R - off * off); vec3 n = normalize(d * t - o), p = n * 9.0; float sun = max(dot(n, uSunWay), 0.0), face = max(dot(-d, n), 0.0);
      float land = smoothstep(0.47, 0.53, many(p * 0.9 + 2.0)), shelf = smoothstep(0.38, 0.5, many(p * 0.9 + 2.0)), w = many(p * 1.3 + 11.0), white = smoothstep(0.5, 0.74, many(vec3(p.x * 1.6, p.y * 1.6, p.z * 2.6) + w * 3.2) * 0.75 + 0.3 * many(p * 7.0 + w * 5.0));
      vec3 g_ = mix(mix(vec3(0.012, 0.09, 0.26), vec3(0.05, 0.42, 0.5), shelf * 0.8), mix(vec3(0.34, 0.38, 0.33), vec3(0.09, 0.24, 0.13), smoothstep(0.4, 0.6, many(p * 3.0))), land);
      vec3 s = mix(g_, vec3(0.93, 0.96, 1.0), white * 0.92) * (0.05 + 1.1 * sun); float glint = pow(max(dot(reflect(d, n), uSunWay), 0.0), 30.0) * (1.0 - land) * (1.0 - white);
      c = mix(s + glint * 0.6, vec3(0.3, 0.6, 1.0) * lit * 1.05, 0.10 + 0.9 * pow(1.0 - face, 3.5));
    }
  }
  return c;
}
void main() { vec3 d = normalize(vD); gl_FragColor = vec4((uKind > 0.5 ? deep(d) : day(d)) * uGain, solid); }`;
let target = null, stage = null;
/** The sky painted for `light` (lights.js) into the cube every shader reads. */
export function paintSky(renderer, light) {
  if (target) target.dispose();
  target = new THREE.WebGLCubeRenderTarget(light.deep ? 1280 : 1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  stage ??= (() => { const scene = new THREE.Scene(), m = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ uniforms: { ...S, uNoise: U.uNoise, uSunWay: U.uSunWay }, side: THREE.BackSide, depthTest: false, depthWrite: false, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: PAINT })); m.frustumCulled = false; scene.add(m); return scene; })();
  for (const [k, v] of Object.entries({ uHigh: light.high, uMid: light.mid, uEdge: light.edge, uGlow: light.glow, uLit: light.lit ?? [1, 1, 1], uDark: light.dark ?? [0.5, 0.5, 0.5] })) S[k].value.setRGB(...v);
  S.uCloud.value.set(...(light.cloud ?? [0, 1000, 1000, 1000])); S.uKind.value = light.deep ?? 0; S.uGain.value = light.gain; U.uSky.value = null;
  new THREE.CubeCamera(1, 100, target).update(renderer, stage); renderer.setRenderTarget(null); U.uSky.value = target.texture;
}

/** The sky round the eye: the cube, and over it what is too fine for one: the sun's disc, the stars, the moon. Drawn after everything solid. */
export function sky() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 100.0, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform float uStars; uniform vec4 uMoon; uniform vec3 uMoonTone; ${AIR}
      vec3 stars(vec3 d, float scale, float keep, float sharp) { vec3 p = d * scale, i = floor(p); float h = h3(i); if (h < keep) return vec3(0.0); vec3 j = vec3(h3(i + 3.1), h3(i + 7.7), h3(i + 13.3)) - 0.5; float b = pow(max(0.0, 1.0 - length(fract(p) - 0.5 - j * 0.6) * sharp), 5.0) * (h - keep) / (1.0 - keep); return mix(vec3(0.62, 0.8, 1.0), vec3(1.0, 0.9, 0.82), h3(i + 21.0)) * b; }
      void main() { vec3 d = normalize(vD); vec4 k = textureCube(uSky, d); vec3 c = k.rgb; float free = 1.0 - k.a;
        if (uMoon.w > 0.0) { vec3 o = uMoon.xyz; float r = length(d - o) / uMoon.w; if (r < 1.0) { vec3 e = (d - o) / uMoon.w, n = normalize(e - o * sqrt(1.0 - r * r)); float sun = smoothstep(-0.1, 0.7, dot(n, normalize(uSunWay + vec3(0.0, 0.25, 0.5)))), a = smoothstep(1.0, 0.985, r); vec3 g = uMoonTone * (0.62 + 0.5 * fbm(n * 3.0 + 4.0) - 0.25 * smoothstep(0.42, 0.6, fbm(n * 1.6 + 9.0))); c += g * sun * a; free *= 1.0 - a; } }
        if (uStars > 0.0) c += free * uStars * smoothstep(0.0, 0.18, d.y + uHaze.y * -0.02 + (uHaze.y > 0.0 ? 0.0 : 1.0)) * (stars(d, 150.0, 0.93, 2.2) * 2.4 + stars(d, 330.0, 0.95, 2.4) * 1.3 + stars(d, 62.0, 0.985, 2.3) * 6.0) * smoothstep(0.32, 0.1, dot(c, vec3(0.33)));
        c += uSunTone * 30.0 * smoothstep(0.99985, 0.99992, dot(d, uSunWay)) * step(0.001, uSunTone.r);
        gl_FragColor = vec4(c, 1.0); }`,
  }));
  m.frustumCulled = false; m.renderOrder = 50;
  return m;
}
